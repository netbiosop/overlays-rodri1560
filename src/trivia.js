// Trivia en el chat. Sale en el overlay /trivia (pantalla completa) y se juega escribiendo la respuesta en el chat.
// La respuesta tiene que ser la correcta, palabra por palabra: solo da igual si usas mayúsculas o tildes.
// El primero que acierta se lleva los puntos (1 a 3 según la dificultad). Cada persona tiene 3 intentos por pregunta.
// Dos modos, que solo cambian el título del overlay: "Empezando" (con cuenta regresiva) y "Vuelvo enseguida".
// Se prende desde el panel, sola al empezar el stream, o sola cuando OBS muestra la escena que tiene el overlay.
// Lo tuyo (ajustes, ranking, reportes) en data/trivia.json; las preguntas en trivia/*.json (ver trivia-preguntas.js)
const crypto = require('crypto');
const { cargar, crearGuardado } = require('./guardado');
const { BANCOS, coincide, pista, cargarBancos } = require('./trivia-preguntas');

const MODOS = { empezando: 'Empezando', brb: 'Vuelvo enseguida' };
const INTENTOS = 3;           // por persona y pregunta (así no gana quien manda 1, 2, 3, 4…)
const SEG_INTRO = 4, SEG_FINAL = 12, SEG_REINTENTO = 5, SEG_GRACIA = 4;
const PISTAS = [0.4, 0.7];    // a qué parte del tiempo sale cada pista
const MEDALLAS = ['🥇', '🥈', '🥉'];
const RANGOS = { segPregunta: [10, 120], segRespuesta: [3, 30], porRonda: [3, 50], segEntreRondas: [5, 120], segPremio: [1, 600], topePremioMin: [1, 240], minutosEmpezando: [0, 60] };
const DEFAULTS = {
  config: {
    bancos: Object.keys(BANCOS),
    apagadas: [],          // categorías que no salen
    dificultades: [1, 2, 3],
    segPregunta: 30, segRespuesta: 7, porRonda: 10, segEntreRondas: 15,
    pistas: true,
    anunciar: true,        // avisa en el chat quién acertó y el podio al final
    premioTiempo: false, segPremio: 30, topePremioMin: 10, // tiempo al reloj por acierto, con tope por partida
    alIniciarStream: false, minutosEmpezando: 5,
    seguirEscena: true,    // se prende y apaga sola con la escena de OBS
  },
  ranking: {},             // login → { nombre, puntos, aciertos }
  usadas: [],              // ids que ya salieron (no se repiten hasta agotar el banco)
  reportadas: {},          // id → { veces, por: [login], at }
  desactivadas: [],
};

function crearTrivia({ twitch, broadcast, engine, carpetaBancos }) {
  const st = cargar('trivia.json', DEFAULTS);
  const { save, saveNow } = crearGuardado('trivia.json', () => st, { demoraMs: 3000 });
  const { bancos, porId, categorias } = cargarBancos(carpetaBancos);
  let juego = null, final = null, timer = null, timerPistas = [], timerFinal = null, timerGracia = null, ultimoTop = 0;
  const fuentes = new Map(); // overlays al aire en OBS: id → { modo, at }

  const chat = (t, siempre = false) => { if ((siempre || st.config.anunciar) && twitch?.chatOk) Promise.resolve(twitch.sendChat(t)).catch(() => {}); };
  const limpiarTimers = () => { clearTimeout(timer); timerPistas.forEach(clearTimeout); timerPistas = []; };
  const top = (tabla, n) => Object.entries(tabla).map(([login, r]) => ({ login, ...r }))
    .sort((a, b) => b.puntos - a.puntos || b.aciertos - a.aciertos || a.nombre.localeCompare(b.nombre)).slice(0, n);
  const podio = (t) => t.map((r, i) => `${MEDALLAS[i]} ${r.nombre} (${r.puntos})`).join(' · ');

  // Lo que ve el overlay. Mientras se puede responder, la respuesta NO va (la ruta es pública)
  function publico() {
    const base = { ahora: Date.now(), modos: MODOS, seguirEscena: st.config.seguirEscena };
    if (!juego) return { ...base, activo: false, final: final && Date.now() < final.hasta ? final : null };
    const p = juego.pregunta, revelada = juego.fase !== 'pregunta';
    return {
      ...base, activo: true, modo: juego.modo, hasta: juego.hasta, porEscena: juego.apagaEscena,
      fase: juego.fase, ronda: juego.ronda, numero: juego.numero, porRonda: st.config.porRonda,
      pregunta: p && { texto: p.pregunta, categoria: p.categoria, dificultad: p.dificultad,
        pista: !revelada && juego.pista ? pista(p.respuesta, juego.pista) : null, respuesta: revelada ? p.respuesta : null },
      inicio: juego.inicio, fin: juego.fin, ganador: juego.ganador, partida: top(juego.partida, 5),
    };
  }
  const avisar = () => broadcast('trivia', publico());

  // Cambia de fase: tiempos, aviso al overlay y qué viene después, siempre juntos
  function pasar(fase, seg, luego, extra = {}) {
    limpiarTimers();
    Object.assign(juego, { fase, inicio: Date.now(), fin: Date.now() + seg * 1000, ...extra });
    avisar();
    if (luego) timer = setTimeout(luego, seg * 1000);
  }

  // ---------- Preguntas ----------
  function pool() {
    const c = st.config, fuera = new Set(st.desactivadas);
    return c.bancos.flatMap((b) => bancos[b] || [])
      .filter((p) => !fuera.has(p.id) && !c.apagadas.includes(p.categoria) && c.dificultades.includes(p.dificultad));
  }
  function elegir() {
    const todas = pool();
    if (!todas.length) return null;
    let libres = todas.filter((p) => !st.usadas.includes(p.id));
    if (!libres.length) { // se agotó: vuelve a empezar, sin repetir las últimas que salieron (si hay de dónde elegir)
      const guardar = Math.min(20, Math.floor(todas.length / 2));
      st.usadas = guardar ? st.usadas.slice(-guardar) : [];
      libres = todas.filter((p) => !st.usadas.includes(p.id));
    }
    const p = libres[crypto.randomInt(libres.length)];
    st.usadas.push(p.id); if (st.usadas.length > 2000) st.usadas = st.usadas.slice(-2000);
    return p;
  }

  function siguiente() {
    if (!juego) return;
    const c = st.config;
    if (juego.numero >= c.porRonda) return pasar('entreRondas', c.segEntreRondas, siguiente, { pregunta: null, numero: 0, ronda: juego.ronda + 1 });
    const p = elegir();
    if (!p) return pasar('sinPreguntas', SEG_REINTENTO, siguiente, { pregunta: null }); // vuelve a probar sola (por si cambias los filtros)
    pasar('pregunta', c.segPregunta, () => revelar(null), { pregunta: p, numero: juego.numero + 1, pista: 0, ganador: null, intentos: {}, ultimaId: p.id });
    if (c.pistas) timerPistas = PISTAS.map((f, i) => setTimeout(() => { juego.pista = i + 1; avisar(); }, c.segPregunta * 1000 * f));
    save();
  }
  function revelar(ganador) {
    if (juego?.fase !== 'pregunta') return;
    pasar('respuesta', st.config.segRespuesta, siguiente, { ganador });
  }

  // ---------- Chat ----------
  function alChat(e) {
    const texto = String(e?.message?.text || '').trim();
    const login = String(e?.chatter_user_login || '').toLowerCase(), nombre = e?.chatter_user_name || login;
    if (!texto || !login) return;
    if (texto.startsWith('!')) { // los comandos nunca cuentan como respuesta
      const cmd = texto.toLowerCase().split(/\s+/)[0];
      if (cmd === '!reportar') reportar(login);
      else if (cmd === '!trivia') mostrarTop();
      return;
    }
    if (juego?.fase !== 'pregunta') return;
    if (e.chatter_user_id && e.chatter_user_id === e.broadcaster_user_id) return; // el streamer (y el bot con su cuenta) ve la respuesta en el panel
    if (e.source_broadcaster_user_id && e.source_broadcaster_user_id !== e.broadcaster_user_id) return; // chat compartido de otro canal
    const n = juego.intentos[login] = (juego.intentos[login] || 0) + 1;
    if (n > INTENTOS || !coincide(texto, juego.pregunta)) return;
    ganar(login, nombre);
  }
  function ganar(login, nombre) {
    const p = juego.pregunta, puntos = p.dificultad;
    for (const tabla of [juego.partida, st.ranking]) {
      if (!Object.hasOwn(tabla, login)) tabla[login] = { nombre, puntos: 0, aciertos: 0 }; // hasOwn: logins como "constructor"
      const r = tabla[login];
      r.nombre = nombre; r.puntos += puntos; r.aciertos++;
    }
    const seg = premio(p, nombre);
    chat(`✅ @${nombre} acertó: ${p.respuesta} (+${puntos} ${puntos === 1 ? 'punto' : 'puntos'}${seg > 0 ? ` y +${seg} s al reloj` : ''})`);
    save();
    revelar({ nombre, puntos, segundos: seg });
  }
  // Tiempo al reloj: solo si está prendido, si el reloj acepta tiempo ahora, no por respuestas de 1-2 letras
  // (se adivinan probando) y sin pasar el tope de la partida
  function premio(p, nombre) {
    const c = st.config;
    if (!c.premioTiempo || !engine || String(p.respuesta).replace(/\W/g, '').length <= 2 || engine.porQueNoSuma?.()) return 0;
    const seg = Math.min(c.segPremio, c.topePremioMin * 60 - juego.premiado);
    if (seg <= 0) return 0;
    const sumado = engine.manualAdjust(seg, `🧠 Trivia: acertó ${nombre}`)?.seconds || 0;
    juego.premiado += sumado;
    return sumado;
  }
  function reportar(login) {
    const id = juego?.pregunta?.id || juego?.ultimaId; // solo durante una partida
    if (!id) return;
    const r = st.reportadas[id] ||= { veces: 0, por: [], at: 0 };
    if (r.por.includes(login) || r.por.length >= 50) return;
    r.por.push(login); r.veces++; r.at = Date.now();
    save();
  }
  function mostrarTop() {
    if (!juego || Date.now() - ultimoTop < 20000) return;
    ultimoTop = Date.now();
    const t = top(juego.partida, 3);
    chat(t.length ? `🧠 Trivia: ${podio(t)}` : '🧠 Trivia: todavía nadie acertó. ¡Escribe la respuesta en el chat!', true);
  }

  // ---------- Prender y apagar ----------
  // apagaEscena: si salir de la escena de OBS la apaga. Sí cuando la prendió la escena o el inicio del stream; no si la prendiste a mano.
  function iniciar(modo, origen = 'panel') {
    if (!Object.hasOwn(MODOS, modo)) throw new Error('Modo desconocido: ' + modo);
    const hasta = modo === 'empezando' && st.config.minutosEmpezando > 0 ? Date.now() + st.config.minutosEmpezando * 60000 : null;
    if (juego) { // ya está andando: solo cambia el título (y la cuenta regresiva)
      if (juego.modo !== modo) Object.assign(juego, { modo, hasta });
      if (origen === 'panel') juego.apagaEscena = false;
      avisar(); return publico();
    }
    final = null; clearTimeout(timerFinal);
    juego = { modo, hasta, apagaEscena: origen !== 'panel', ronda: 1, numero: 0, partida: {}, intentos: {}, premiado: 0, pregunta: null };
    console.log(`[Trivia] 🧠 Prendida (${MODOS[modo]}, desde ${origen})`);
    pasar('intro', SEG_INTRO, siguiente);
    return publico();
  }
  function detener(motivo = 'panel') {
    if (!juego) return publico();
    limpiarTimers();
    const t = top(juego.partida, 3);
    if (t.length) chat(`🏁 Fin de la trivia. ${podio(t)}`);
    final = { tabla: t, modo: juego.modo, hasta: Date.now() + SEG_FINAL * 1000 }; // el overlay muestra el podio un rato
    juego = null;
    clearTimeout(timerFinal); timerFinal = setTimeout(() => { final = null; avisar(); }, SEG_FINAL * 1000);
    console.log(`[Trivia] ⏹️ Apagada (${motivo})`);
    avisar(); saveNow();
    return publico();
  }
  function saltar() { if (juego?.fase === 'pregunta') revelar(null); else if (juego) siguiente(); return publico(); }

  // OBS: cada overlay /trivia avisa cuando su escena sale al aire y cuando deja de estarlo (y cada 15 s mientras sigue).
  // Solo desde esta PC (la ruta no es pública): desde afuera hace falta iniciar sesión.
  function escena({ id, modo, activa } = {}) {
    id = String(id || '').slice(0, 40);
    if (!id || !Object.hasOwn(MODOS, modo)) throw new Error('Datos inválidos');
    if (activa) {
      const nueva = fuentes.get(id)?.modo !== modo;
      fuentes.set(id, { modo, at: Date.now() });
      clearTimeout(timerGracia);
      if (st.config.seguirEscena && nueva) iniciar(modo, 'escena');
    } else {
      fuentes.delete(id);
      // un momento de gracia: al pasar a otra escena con trivia, o si OBS recarga la fuente, no se corta
      clearTimeout(timerGracia);
      timerGracia = setTimeout(() => revisarFuentes('salió la escena de OBS'), SEG_GRACIA * 1000);
    }
    return { ok: true };
  }
  function revisarFuentes(motivo) { if (!fuentes.size && juego?.apagaEscena && st.config.seguirEscena) detener(motivo); }
  const vigia = setInterval(() => { // si OBS se cerró sin avisar
    let borro = false;
    for (const [id, f] of fuentes) if (Date.now() - f.at > 45000) { fuentes.delete(id); borro = true; }
    if (borro) revisarFuentes('OBS dejó de avisar');
  }, 15000);
  vigia.unref?.();

  function alStream(enVivo, inicial) {
    if (enVivo && !inicial && st.config.alIniciarStream) iniciar('empezando', 'stream');
    if (!enVivo && juego) detener('terminó el stream');
  }

  // ---------- Panel ----------
  const resumen = (id) => ({ id, pregunta: porId.get(id)?.pregunta, respuesta: porId.get(id)?.respuesta });
  function panel() {
    return {
      estado: publico(),
      respuestaActual: juego?.pregunta ? [juego.pregunta.respuesta, ...juego.pregunta.tambien_vale].join(' · ') : null,
      config: st.config,
      rangos: RANGOS,
      bancos: BANCOS,
      modos: MODOS,
      categorias,
      disponibles: pool().length,
      ranking: top(st.ranking, 20),
      reportadas: Object.entries(st.reportadas).map(([id, r]) => ({ ...resumen(id), veces: r.veces, at: r.at, desactivada: st.desactivadas.includes(id) }))
        .sort((a, b) => b.at - a.at),
      desactivadas: st.desactivadas.map(resumen),
    };
  }
  function setConfig(b = {}) {
    const c = { ...st.config }, num = (v, min, max) => Math.max(min, Math.min(max, Math.round(Number(v)) || min));
    if (Array.isArray(b.bancos)) { const v = b.bancos.filter((x) => Object.hasOwn(BANCOS, x)); if (!v.length) throw new Error('Elige al menos un banco'); c.bancos = v; }
    if (Array.isArray(b.apagadas)) c.apagadas = b.apagadas.filter((x) => typeof x === 'string' && Object.hasOwn(categorias, x));
    if (Array.isArray(b.dificultades)) { const v = [1, 2, 3].filter((d) => b.dificultades.includes(d)); if (!v.length) throw new Error('Elige al menos una dificultad'); c.dificultades = v; }
    for (const [k, [min, max]] of Object.entries(RANGOS)) if (k in b) c[k] = num(b[k], min, max);
    for (const k of ['pistas', 'anunciar', 'premioTiempo', 'alIniciarStream', 'seguirEscena']) if (k in b) c[k] = !!b[k];
    st.config = c; save();
    return panel();
  }
  function desactivar(id, si) {
    if (!porId.has(id)) throw new Error('Pregunta desconocida');
    st.desactivadas = st.desactivadas.filter((x) => x !== id);
    if (si) st.desactivadas.push(id);
    if (si && juego?.pregunta?.id === id) revelar(null);
    save(); return panel();
  }
  function descartarReporte(id) { delete st.reportadas[id]; save(); return panel(); }
  function reiniciarRanking() { st.ranking = {}; save(); return panel(); }

  function rutas(app, ruta) {
    app.get('/api/trivia', (req, res) => res.json(publico()));
    app.post('/api/trivia/escena', ruta((req) => escena(req.body)));
    app.get('/api/trivia/panel', (req, res) => res.json(panel()));
    app.post('/api/trivia/iniciar', ruta((req) => iniciar(String(req.body.modo || ''), 'panel')));
    app.post('/api/trivia/detener', ruta(() => detener('panel')));
    app.post('/api/trivia/saltar', ruta(() => saltar()));
    app.post('/api/trivia/config', ruta((req) => setConfig(req.body)));
    app.post('/api/trivia/desactivar', ruta((req) => desactivar(String(req.body.id || ''), req.body.si !== false)));
    app.post('/api/trivia/descartar', ruta((req) => descartarReporte(String(req.body.id || ''))));
    app.post('/api/trivia/reiniciar-ranking', ruta(() => reiniciarRanking()));
  }
  function alCerrar() { clearInterval(vigia); limpiarTimers(); clearTimeout(timerFinal); clearTimeout(timerGracia); saveNow(); }

  return { nombre: 'Trivia', alChat, alStream, saveNow: alCerrar, rutas, publico, iniciar, detener, escena };
}

module.exports = { crearTrivia, MODOS };
