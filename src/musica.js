// Pedidos de música (apagado hasta que lo prendas en el panel).
//  • En el chat: !sr <canción, link de Spotify o de YouTube> · !cancion · !cola · !quitar · !skip (mods o quien la pidió)
//  • Pedidos pagados: "!sr canción" en el mensaje de los bits o de una donación (desde el monto que elijas) entra
//    con PRIORIDAD: después de la que está sonando y de los otros pagados, antes que los gratis.
//  • Lista de fondo (opcional): si no hay pedidos suena una lista tuya en orden aleatorio; un pedido la corta.
//  • La música suena en la ventana "Reproductor" del reloj (Chrome o Edge). Si está cerrada, la cola espera.
// De dónde sale la música (Spotify, YouTube): src/musica-fuentes.js. Ajustes y cola en data/musica.json.
const crypto = require('crypto');
const { cargar, crearGuardado } = require('./guardado');
const { insignias, esDueno, esMod, esSub } = require('./insignias');
const { crearFila } = require('./fila');
const { paginaVuelta } = require('./http');
const { separarPedido, alcanza, aplicarUmbrales } = require('./montos');
const { crearFuentes, leerLista } = require('./musica-fuentes');

const DEFAULTS = {
  config: {
    on: false,
    quien: 'todos',          // todos | subs | subs23 | nadie (solo desde el panel) — para los !sr gratis
    porPersona: 1,           // pedidos gratis esperando por persona (mods y tú sin límite)
    maxMin: 7,               // duración máxima de un pedido gratis (0 = sin límite)
    maxCola: 30,             // largo máximo de la cola para los gratis (los pagados entran igual)
    primero: 'spotify',      // dónde busca primero un nombre: spotify | youtube
    volumen: 60,
    bloqueados: [],          // palabras que no pueden estar en el título o el artista
    avisos: true,            // respuestas en el chat
    pagos: { bits: { on: true, min: 500 }, ars: { on: true, min: 2000 }, usd: { on: true, min: 3 } },
    fondo: { on: false, link: '' }, // playlist de Spotify (o álbum) o de YouTube
  },
  actual: null,              // el pedido que suena (o que espera al reproductor / a Spotify)
  cola: [],
  historial: [],
  pausado: false,
  fallidos: [],              // pedidos pagados que no se pudieron agregar (para que los veas en el panel)
};
const ESPERA_PEDIDO_MS = 15000;  // un !sr gratis por persona cada 15 s
const MARGEN_FIN_MS = 8000;      // si el reproductor no avisa que terminó, pasa a la siguiente igual
const MARGEN_INICIO_MS = 45000;  // …con más margen si todavía no avisó que empezó (anuncios, carga lenta)
const REINTENTO_MS = 15000;      // Spotify caído: vuelve a probar cada 15 s…
const REINTENTOS = 8;            // …hasta 2 minutos; después esa canción se salta
const GUARDA_SKIP_MS = 8000;     // un !skip que llega con el retraso del chat no salta la canción nueva
const fmtDur = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const fmtMonto = (n, cur) => (cur === 'ARS' ? `$${Math.round(n)}` : cur === 'USD' ? `US$${Number(n).toFixed(2).replace(/\.00$/, '')}` : `${n} ${cur}`);
const ESPERAS = {
  reproductor: 'el reproductor (ábrelo y toca Activar música)',
  dispositivo: 'que Spotify vuelva a conectarse en el reproductor',
  reintentar: 'a Spotify (no responde; se reintenta solo)',
  permiso: 'que reconectes Spotify en el panel (sin permiso o sin Premium)',
};

function crearMusica({ store, twitch, broadcast, puerto, censurar = (t) => t, toUsd = () => null, fuentes }) {
  fuentes ||= crearFuentes({ store, puerto });
  const st = cargar('musica.json', DEFAULTS);
  for (const k of ['pagos', 'fondo']) st.config[k] = { ...DEFAULTS.config[k], ...(st.config[k] || {}) };
  for (const k of ['bits', 'ars', 'usd']) st.config.pagos[k] = { ...DEFAULTS.config.pagos[k], ...(st.config.pagos[k] || {}) };
  const { saveNow } = crearGuardado('musica.json', () => st);
  const enFila = crearFila(); // todo lo que cambia lo que suena pasa de a uno

  // Estado que no se guarda
  const rep = { abierto: false, dispositivo: null, visto: 0 }; // la ventana Reproductor
  const repVivo = () => rep.abierto && Date.now() - rep.visto < 75000;
  let modo = 'nada';        // nada | cola | fondo
  let esperando = null;     // null | clave de ESPERAS (la canción actual espera, no se pierde)
  let fondoPista = null;    // lo que suena de la lista de fondo (lo avisa el reproductor)
  let version = Date.now();  // cada aviso lleva un número que siempre crece (también después de reiniciar el reloj): el reproductor ignora un estado viejo
  let timerFin = null, timerReintento = null, reintentos = 0, cambioAt = 0, buscando = 0, perdioSpotify = false;
  const ultimoPedido = new Map(), ultimoError = new Map();

  // El bot nunca repite en el chat una grosería que eligió alguien (usa el diccionario de moderación)
  const limpio = (t) => censurar(String(t || '').slice(0, 100));
  const chat = (t, responderA) => { if (st.config.avisos && twitch.chatOk) Promise.resolve(twitch.sendChat(t, responderA)).catch(() => {}); };
  // Lo que se muestra de un pedido (el overlay es público: sin datos internos)
  const vista = (x) => x && ({ id: x.id, fuente: x.fuente, ref: x.ref, titulo: x.titulo, artista: x.artista, portada: x.portada, duracionMs: x.duracionMs, pidio: x.pidio, pago: !!x.pago, dueno: !!x.dueno, inicio: x.inicio, pausadoEn: x.pausadoEn });
  // Lo que suena de verdad ahora (un solo lugar donde se decide: overlay, panel y chat leen esto)
  const sonandoAhora = () => (modo === 'cola' && st.actual && !esperando ? { tipo: 'pedido', ...vista(st.actual) } : modo === 'fondo' && fondoPista ? { tipo: 'fondo', ...fondoPista } : null);
  const publico = () => ({
    on: st.config.on, version, modo, sonando: sonandoAhora(), pausado: st.pausado, volumen: st.config.volumen,
    actual: vista(st.actual), esperando, esperandoTexto: esperando ? ESPERAS[esperando] : '',
    cola: st.cola.map(vista), ahora: Date.now(),
  });
  const avisar = (orden) => { version++; broadcast('musica', { ...publico(), orden: orden || null }); };

  // ---------- Cola ----------
  function archivar(a, motivo) {
    if (!a) return;
    st.historial.unshift({ ...vista(a), fin: Date.now(), motivo });
    st.historial.length = Math.min(st.historial.length, 30);
  }
  // Los pagados van después de los otros pagados y antes que todos los gratis
  function insertar(item) {
    const i = item.pago ? st.cola.findIndex((x) => !x.pago) : -1;
    if (i < 0) st.cola.push(item); else st.cola.splice(i, 0, item);
  }

  // ---------- Reproducir ----------
  function programarFin() {
    clearTimeout(timerFin); timerFin = null;
    const a = st.actual;
    if (!a || st.pausado || esperando || modo !== 'cola') return;
    const id = a.id;
    let ms;
    if (!a.empezo) ms = Math.max(0, a.inicio + (a.duracionMs || 0) - Date.now()) + MARGEN_INICIO_MS; // si nunca empieza, se salta
    else if (a.duracionMs) ms = Math.max(0, a.inicio + a.duracionMs - Date.now()) + MARGEN_FIN_MS;
    else if (st.config.maxMin && !a.pago && !a.dueno) ms = Math.max(0, a.inicio + st.config.maxMin * 60000 - Date.now()); // duración desconocida: corta en el máximo
    if (ms == null) return;
    timerFin = setTimeout(() => enFila(() => (st.actual?.id === id && !st.pausado ? siguiente(a.empezo ? 'tiempo' : 'no empezó') : null)), ms);
    timerFin.unref?.();
  }
  function programarReintento() {
    clearTimeout(timerReintento);
    timerReintento = setTimeout(() => enFila(async () => {
      if (!st.actual || esperando !== 'reintentar') return;
      if (++reintentos >= REINTENTOS) { chat(`🎵 Spotify no responde: salteo "${limpio(st.actual.titulo)}"`); return siguiente('Spotify no respondió'); }
      await reanudar(st.actual);
    }), REINTENTO_MS);
    timerReintento.unref?.();
  }
  // Empieza un pedido (o lo retoma en posicionMs). Respeta la pausa. Devuelve 'sonando' · 'esperando' (no se pierde) · 'error'
  async function iniciar(a, posicionMs = 0) {
    clearTimeout(timerFin); clearTimeout(timerReintento);
    modo = 'cola'; fondoPista = null;
    a.inicio = Date.now() - posicionMs; a.empezo = false; a.pausadoEn = null;
    if (!repVivo()) { esperando = 'reproductor'; saveNow(); avisar({ accion: 'esperando' }); return 'esperando'; }
    if (a.fuente === 'spotify' && !rep.dispositivo) { esperando = 'dispositivo'; saveNow(); avisar({ accion: 'esperando' }); return 'esperando'; }
    esperando = null; cambioAt = Date.now(); saveNow();
    // primero se avisa al reproductor qué viene (si Spotify le avisa antes, no la confunde con otra y no la pausa)
    avisar({ accion: 'reproducir', item: vista(a), posicionMs });
    if (a.fuente === 'spotify') {
      try { await fuentes.tocar(rep.dispositivo, { uri: a.ref, posicionMs }); }
      catch (err) {
        if (err.tipo === 'cancion') { console.error('[Música] Spotify no pudo reproducir:', err.message); return 'error'; }
        console.warn('[Música] Spotify no pudo reproducir, la canción espera:', err.message);
        if (err.tipo === 'sinDispositivo') rep.dispositivo = null;
        esperando = err.tipo === 'sinDispositivo' ? 'dispositivo' : err.tipo; // 'reintentar' | 'permiso'
        avisar({ accion: 'esperando' });
        if (esperando === 'reintentar') programarReintento();
        return 'esperando';
      }
      if (st.actual?.id !== a.id) return 'sonando'; // mientras tanto pasó otra cosa
    }
    reintentos = 0;
    if (st.pausado) { a.pausadoEn = Date.now(); avisar({ accion: 'pausa' }); } else programarFin();
    return 'sonando';
  }
  // Retoma un pedido donde iba (reproductor reabierto, Spotify reconectado, reintento). Si no se puede, sigue con la próxima.
  async function reanudar(a) {
    const pos = a.empezo && !esperando ? (a.pausadoEn || Date.now()) - a.inicio : 0;
    const r = await iniciar(a, Math.max(0, pos));
    if (r === 'error') return siguiente('error');
    if (r === 'esperando') return adelantarYoutube();
  }
  // Una canción de Spotify espera (Spotify caído, sin permiso…): si hay algo de YouTube en la cola, suena eso mientras tanto
  async function adelantarYoutube() {
    const a = st.actual;
    if (!a || a.fuente !== 'spotify' || !esperando || esperando === 'reproductor') return;
    const y = st.cola.findIndex((x) => x.fuente === 'youtube');
    if (y < 0) return;
    const [yt] = st.cola.splice(y, 1);
    st.cola.unshift(a); st.actual = yt; esperando = null; // la de Spotify vuelve a ser la primera de la cola
    const r = await iniciar(yt);
    if (r === 'error') return siguiente('error');
  }
  async function siguiente(motivo) {
    clearTimeout(timerFin); clearTimeout(timerReintento); reintentos = 0;
    archivar(st.actual, motivo || 'terminó');
    st.actual = null; esperando = null;
    const sinSpotify = repVivo() && !rep.dispositivo;
    for (;;) {
      // sin Spotify en el reproductor: si hay algo de YouTube en la cola, va primero (lo de Spotify espera)
      let i = 0;
      if (sinSpotify && st.cola[0]?.fuente === 'spotify') { const y = st.cola.findIndex((x) => x.fuente === 'youtube'); if (y > 0) i = y; }
      const a = st.cola.splice(i, 1)[0];
      if (!a) { saveNow(); return iniciarFondo(); }
      st.actual = a;
      const r = await iniciar(a);
      if (r === 'error') { chat(`🎵 No se pudo reproducir "${limpio(a.titulo)}", sigo con la próxima`); archivar(a, 'error'); st.actual = null; continue; }
      if (r === 'esperando') return adelantarYoutube();
      if (!a.dueno && !st.pausado) chat(`🎵 Sonando: ${limpio(a.titulo)} — ${limpio(a.artista)} (pedida por @${a.pidio}${a.pago ? ' 💎' : ''})`);
      return;
    }
  }
  // Sin pedidos: la lista de fondo en orden aleatorio (si está prendida y el reproductor está abierto)
  async function iniciarFondo() {
    clearTimeout(timerFin);
    const lista = leerLista(st.config.fondo.link);
    if (!st.config.fondo.on || !lista || !repVivo() || (lista.fuente === 'spotify' && !rep.dispositivo)) { modo = 'nada'; fondoPista = null; st.pausado = false; avisar({ accion: 'parar' }); return; } // sin nada que suene no hay pausa
    modo = 'fondo'; fondoPista = null;
    // primero la orden al reproductor (así no confunde el primer tema de la lista con otra cosa y lo pausa)
    avisar({ accion: 'fondo', fuente: lista.fuente, lista: lista.ref });
    if (lista.fuente === 'spotify') {
      try { await fuentes.tocar(rep.dispositivo, { lista: lista.ref }); }
      catch (err) { console.warn('[Música] No se pudo poner la lista de fondo:', err.message); modo = 'nada'; avisar({ accion: 'parar' }); return; }
    }
    if (st.pausado) avisar({ accion: 'pausa' });
  }

  // ---------- Lo que avisa la ventana Reproductor ----------
  async function delReproductor({ evento, id, deviceId, error, posicionMs, duracionMs, enVivo, titulo, artista, portada }) {
    if (evento === 'listo' || evento === 'reconectado') {
      rep.abierto = true; rep.dispositivo = deviceId || null;
      const a = st.actual;
      if (evento === 'listo') console.log(`[Música] Reproductor listo${rep.dispositivo ? ' (Spotify conectado)' : ''}`);
      const perdio = perdioSpotify; perdioSpotify = false;
      // sigue donde iba: el reproductor se (re)abrió, o Spotify volvió después de un corte (si no, esa canción quedaba muda)
      if (a && (evento === 'listo' || (a.fuente === 'spotify' && (esperando || perdio)))) return reanudar(a);
      if (evento === 'reconectado') { if (modo === 'fondo' && leerLista(st.config.fondo.link)?.fuente === 'spotify') await iniciarFondo(); return; }
      if (st.cola.length) return siguiente();
      return iniciarFondo();
    }
    if (evento === 'sinSpotify') { rep.dispositivo = null; perdioSpotify = true; return; }
    if (evento === 'fondoPista') { if (modo === 'fondo') { fondoPista = { titulo: String(titulo || '').slice(0, 150), artista: String(artista || '').slice(0, 150), portada: String(portada || '').slice(0, 500) }; avisar(); } return; }
    const a = st.actual;
    if (!a || id !== a.id || modo !== 'cola') return; // aviso de una canción que ya no suena
    if (evento === 'empezo') {
      a.inicio = Date.now() - (Number(posicionMs) || 0); a.empezo = true;
      if (esperando) { esperando = null; reintentos = 0; clearTimeout(timerReintento); } // Spotify tardó pero empezó: ya no espera
      const d = Number(duracionMs) || 0;
      if (enVivo) { chat(`🎵 "${limpio(a.titulo)}" es una transmisión en vivo, sigo con la próxima`); return siguiente('en vivo'); }
      if (!a.duracionMs && d) a.duracionMs = d; // links de YouTube sin clave: recién acá se sabe cuánto dura
      if (st.config.maxMin && a.duracionMs > st.config.maxMin * 60000 && !a.dueno && !a.pago) {
        chat(`🎵 "${limpio(a.titulo)}" dura ${fmtDur(a.duracionMs)} (máximo ${st.config.maxMin} min), sigo con la próxima`);
        return siguiente('muy larga');
      }
      saveNow(); avisar(); programarFin();
    }
    if (evento === 'termino') return siguiente('terminó');
    if (evento === 'error') { chat(`🎵 "${limpio(a.titulo)}" no se puede reproducir${error ? ' (' + String(error).slice(0, 60) + ')' : ''}, sigo con la próxima`); return siguiente('error'); }
  }

  // ---------- Controles (siempre en fila) ----------
  const pausa = (pausar) => enFila(async () => {
    if (!!pausar === st.pausado) return publico(); // pausar dos veces no corre el tiempo
    if (pausar && !st.actual && modo !== 'fondo') return publico(); // no hay nada que pausar
    st.pausado = !!pausar;
    const a = st.actual;
    if (a && modo === 'cola') {
      if (pausar) { a.pausadoEn = Date.now(); clearTimeout(timerFin); }
      else { a.inicio += Date.now() - (a.pausadoEn || Date.now()); a.pausadoEn = null; programarFin(); }
    }
    saveNow();
    if (!pausar && !a && st.cola.length) { await siguiente(); return publico(); } // estaba la lista de fondo y llegaron pedidos
    avisar({ accion: pausar ? 'pausa' : 'seguir' });
    return publico();
  });
  // Saltar solo la canción indicada (con el retraso del chat, un !skip tardío no salta la próxima)
  const saltar = (id, quien) => enFila(async () => {
    if (modo === 'fondo' || (!st.actual && modo === 'nada')) {
      if (st.cola.length) { st.pausado = false; await siguiente(); return publico(); } // en la lista de fondo con pedidos esperando: va el pedido
      if (modo === 'fondo') avisar({ accion: 'fondoSiguiente' });
      return publico();
    }
    const a = st.actual;
    if (!a || (id && a.id !== id) || (quien && Date.now() - cambioAt < GUARDA_SKIP_MS)) return publico();
    if (quien) chat(`⏭️ Salteada: ${limpio(a.titulo)}`);
    await siguiente('salteada');
    return publico();
  });
  const cambiarCola = (fn) => enFila(() => { fn(); saveNow(); avisar(); return publico(); });

  // ---------- Pedidos ----------
  // Reglas de los gratis (los pagados y los tuyos/de mods pasan por menos: ver "libre" y "pago")
  function revisarAntes(login, { libre, pago }) {
    const c = st.config;
    if (!pago && st.cola.length >= c.maxCola) throw new Error('la cola está llena');
    if (!libre && !pago && c.porPersona && st.cola.filter((x) => x.login === login && !x.pago).length >= c.porPersona) throw new Error(`ya tienes ${c.porPersona === 1 ? 'una canción' : c.porPersona + ' canciones'} esperando`);
  }
  function revisar(cancion, login, opciones) {
    const c = st.config;
    if (!opciones.pago && !opciones.dueno && c.maxMin && cancion.duracionMs > c.maxMin * 60000) throw new Error(`dura ${fmtDur(cancion.duracionMs)} y el máximo es ${c.maxMin} min`);
    const texto = `${cancion.titulo} ${cancion.artista}`.toLowerCase();
    if (c.bloqueados.some((p) => p && texto.includes(p.toLowerCase()))) throw new Error('esa canción está bloqueada');
    revisarAntes(login, opciones);
  }
  // Pedido nuevo. opciones: { login, pidio, libre (sin límite por persona), pago (prioridad), dueno (lo agregaste tú) }
  async function agregar(texto, opciones) {
    const { login, pidio, pago = false, dueno = false } = opciones;
    revisarAntes(login, opciones);
    const cancion = await fuentes.buscar(texto, { primero: st.config.primero, login, libre: opciones.libre || pago }).catch((err) => {
      if (!err.noEsta) throw err; // no se agrega nada parecido: solo lo que pidieron
      const motivo = err.fallas?.length ? `; ${err.fallas.join('; ')}` : ' (prueba con "artista - canción" o pega el link)';
      throw new Error(`no encontré "${limpio(texto)}" en ${err.noEsta.join(' ni en ')}${motivo}`);
    });
    revisar(cancion, login, opciones);
    return enFila(async () => {
      // se vuelve a mirar acá adentro: dos pedidos que llegan juntos no pueden meter la misma canción dos veces
      revisar(cancion, login, opciones);
      if (st.actual?.ref === cancion.ref) {
        if (!pago) throw new Error('ya está sonando');
        return { item: vista(st.actual), puesto: 0, esperando: !!esperando };
      }
      const igual = st.cola.find((x) => x.ref === cancion.ref);
      let item;
      if (igual) {
        if (!pago || igual.pago) throw new Error('ya está en la cola');
        st.cola = st.cola.filter((x) => x !== igual); // ya estaba como gratis: pasa a prioridad con quien pagó
        item = Object.assign(igual, { pago: true, pidio, login, dueno: false });
      } else item = { id: crypto.randomBytes(4).toString('hex'), ...cancion, pidio, login, pago, dueno, at: Date.now() };
      insertar(item); saveNow();
      console.log(`[Música] ➕ ${item.pago ? '💎 ' : ''}${item.titulo} — ${item.artista} (${pidio}, ${item.fuente})`);
      // nada sonando, o la lista de fondo (aunque esté en pausa): el pedido la corta y suena
      if (!st.actual) { st.pausado = false; await siguiente(); }
      else if (esperando && esperando !== 'reproductor' && item.fuente === 'youtube') await adelantarYoutube(); // Spotify trabado: suena esta mientras tanto
      else avisar();
      const suena = st.actual?.id === item.id && modo === 'cola' && !esperando;
      return { item: vista(item), puesto: suena ? 0 : st.cola.indexOf(item) + 1, esperando: st.actual?.id === item.id && !!esperando };
    });
  }
  const respuesta = ({ item, puesto, esperando: espera }) => `${espera ? `en espera (esperando ${ESPERAS[esperando] || 'el reproductor'})` : puesto ? `en el puesto #${puesto}` : 'sonando ahora'}: ${limpio(item.titulo)} — ${limpio(item.artista)}${item.duracionMs ? ` (${fmtDur(item.duracionMs)})` : ''}`;

  // Bits y donaciones con "!sr canción" en el mensaje → pedido con prioridad
  function alAporte(entry, ev) {
    if (!st.config.on || !entry || entry.duplicate) return;
    const esBits = entry.source === 'bits';
    const { pedido } = separarPedido(ev.message, esBits);
    if (!pedido || (!esBits && entry.source !== 'mercadopago' && entry.source !== 'paypal')) return;
    const quien = String(entry.user || ev.user || 'Alguien').slice(0, 40);
    const cur = String(entry.currency || '').toUpperCase();
    const monto = esBits ? `${entry.amount} bits` : fmtMonto(entry.amount, cur);
    const avisarChat = (t) => { if (!entry.test) chat(t); }; // las pruebas del panel no escriben en el chat
    if (!alcanza(entry, st.config.pagos, toUsd)) {
      const p = st.config.pagos, minimo = esBits ? (p.bits.on ? `${p.bits.min} bits` : '') : cur === 'ARS' ? (p.ars.on ? fmtMonto(p.ars.min, 'ARS') : '') : (p.usd.on ? fmtMonto(p.usd.min, 'USD') : '');
      avisarChat(`🎵 @${quien} ${minimo ? `los pedidos con prioridad son desde ${minimo}` : 'los pedidos pagados están apagados'}; tu !sr no entró${st.config.quien === 'todos' ? ' (puedes pedir gratis con !sr en el chat)' : ''}`);
      return;
    }
    const login = esBits && ev.login ? String(ev.login).toLowerCase() : (esBits ? '' : 'don:') + quien.toLowerCase();
    agregar(pedido, { login, pidio: quien, libre: true, pago: true })
      .then((r) => avisarChat(`💎 @${quien} pedido prioritario (${monto}) ${respuesta(r)}`))
      .catch((err) => {
        st.fallidos.unshift({ at: Date.now(), quien, monto, pedido: pedido.slice(0, 120), motivo: err.message }); st.fallidos.length = Math.min(st.fallidos.length, 20); saveNow();
        avisarChat(`💎 @${quien} no pude agregar tu pedido (${monto}): ${err.message}. El streamer lo ve en el panel.`);
        console.warn(`[Música] Pedido pagado de ${quien} (${monto}) sin agregar: ${err.message}`);
      });
  }

  // ---------- Chat ----------
  async function puedePedir(e) {
    const b = insignias(e), q = st.config.quien;
    if (esDueno(e) || esMod(b) || q === 'todos') return true;
    if (q === 'subs') return esSub(b);
    if (q === 'subs23') return esSub(b) && (await twitch.nivelSub(e.chatter_user_id)) >= 2; // el nivel se le pregunta a Twitch
    return false;
  }
  function responderError(login, t, responderA) { // como mucho un aviso de error cada 30 s por persona
    const ahora = Date.now();
    if (ahora - (ultimoError.get(login) || 0) < 30000) return;
    ultimoError.set(login, ahora); chat(t, responderA);
    for (const [k, v] of ultimoError) if (ahora - v > 60000) ultimoError.delete(k);
  }
  async function alChat(e) {
    if (!st.config.on || !e || e.cheer) return; // un mensaje con bits lo maneja alAporte (pedido pagado o aviso del mínimo)
    const texto = String(e.message?.text || '').trim().slice(0, 300), quien = e.chatter_user_name || e.chatter_user_login, login = String(e.chatter_user_login || '').toLowerCase();
    const cmd = texto.split(/\s+/)[0].toLowerCase(), resto = texto.slice(cmd.length).trim();
    const jefe = esDueno(e) || esMod(insignias(e));
    if (cmd === '!sr' || cmd === '!pedir') {
      if (!(await puedePedir(e))) return responderError(login, `@${quien} los pedidos gratis son ${({ subs: 'para subs', subs23: 'para subs de nivel 2 y 3', nadie: 'solo del streamer' })[st.config.quien] || 'cerrados'}; con bits o donación igual puedes pedir 🎵`, e.message_id);
      if (!resto) return responderError(login, `@${quien} usa: !sr nombre de la canción (o un link de Spotify o YouTube)`, e.message_id);
      const ahora = Date.now();
      if (!jefe && ahora - (ultimoPedido.get(login) || 0) < ESPERA_PEDIDO_MS) return; // espera entre pedidos (sin responder)
      if (buscando >= 3) return responderError(login, `@${quien} hay muchos pedidos juntos, prueba en unos segundos 🎵`, e.message_id);
      ultimoPedido.set(login, ahora);
      for (const [k, t] of ultimoPedido) if (ahora - t > 60000) ultimoPedido.delete(k);
      buscando++;
      try { chat(`🎵 @${quien} ${respuesta(await agregar(resto, { login, pidio: quien, libre: jefe, dueno: esDueno(e) }))}`, e.message_id); }
      catch (err) { responderError(login, `🎵 @${quien} ${err.message}`, e.message_id); }
      finally { buscando--; }
    } else if (cmd === '!cancion' || cmd === '!song') {
      const s = sonandoAhora();
      if (s?.tipo === 'pedido') chat(`🎵 Sonando: ${limpio(s.titulo)} — ${limpio(s.artista)}${s.dueno ? '' : ` (pedida por @${s.pidio})`}${s.fuente === 'spotify' ? ' · https://open.spotify.com/track/' + s.ref.split(':').pop() : ' · https://youtu.be/' + s.ref}`, e.message_id);
      else if (s?.tipo === 'fondo') chat(`🎲 Sonando (lista): ${limpio(s.titulo)} — ${limpio(s.artista)} · pide la tuya con !sr`, e.message_id);
      else chat('🎵 No está sonando nada: pide con !sr', e.message_id);
    } else if (cmd === '!cola') {
      const p = st.cola.slice(0, 3).map((x, i) => `${i + 1}. ${x.pago ? '💎' : ''}${limpio(x.titulo)} (@${x.pidio})`).join(' · ');
      chat(st.cola.length ? `🎵 En cola (${st.cola.length}): ${p}${st.cola.length > 3 ? ' …' : ''}` : '🎵 La cola está vacía: pide con !sr', e.message_id);
    } else if (cmd === '!quitar' && !resto) { // con número es el !quitar del reloj (quita tiempo)
      let x = null; // se busca adentro de la fila: si justo alguien la pagó, ya no es suya y no se saca
      await cambiarCola(() => { x = [...st.cola].reverse().find((y) => y.login === login) || null; if (x) st.cola = st.cola.filter((y) => y !== x); });
      if (!x) return responderError(login, `@${quien} no tienes canciones esperando`, e.message_id);
      chat(`🎵 @${quien} saqué "${limpio(x.titulo)}" de la cola`, e.message_id);
    } else if (cmd === '!skip') {
      const a = st.actual;
      if (modo === 'fondo') { if (jefe) await saltar(null, null); return; }
      if (!a || (!jefe && a.login !== login)) return; // solo mods, tú o quien la pidió
      await saltar(a.id, quien);
    }
  }

  // ---------- Panel ----------
  function setConfig(b = {}) {
    const c = st.config;
    let cambioFondo = false;
    if (b.fondo) {
      if (typeof b.fondo.link === 'string') {
        const l = b.fondo.link.trim();
        if (l && !leerLista(l)) throw new Error('Pega el link de una playlist (o álbum) de Spotify, o de una playlist de YouTube');
        c.fondo.link = l; cambioFondo = true;
      }
      if ('on' in b.fondo) { c.fondo.on = !!b.fondo.on; cambioFondo = true; }
    }
    if ('on' in b) c.on = !!b.on;
    if (['todos', 'subs', 'subs23', 'nadie'].includes(b.quien)) c.quien = b.quien;
    if (b.primero === 'spotify' || b.primero === 'youtube') c.primero = b.primero;
    for (const [k, min, max] of [['porPersona', 0, 20], ['maxMin', 0, 60], ['maxCola', 1, 200]]) if (k in b) c[k] = Math.max(min, Math.min(max, Math.round(Number(b[k])) || 0));
    if ('volumen' in b) { const v = Math.round(Number(b.volumen)); c.volumen = Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 60; avisar({ accion: 'volumen' }); }
    if ('avisos' in b) c.avisos = !!b.avisos;
    if (Array.isArray(b.bloqueados)) c.bloqueados = [...new Set(b.bloqueados.map((x) => String(x).trim()).filter(Boolean))].slice(0, 200);
    if (b.pagos) aplicarUmbrales(c.pagos, b.pagos);
    if (typeof b.youtubeKey === 'string') fuentes.setClaveYoutube(b.youtubeKey);
    saveNow();
    if (cambioFondo) enFila(() => (!st.actual ? iniciarFondo() : null)); // prender/cambiar/apagar la lista se nota enseguida
    return getConfig();
  }
  const getConfig = () => ({
    config: st.config, ...publico(), historial: st.historial.slice(0, 15), fallidos: st.fallidos,
    ...fuentes.estado(), reproductor: repVivo(), reproductorSpotify: repVivo() && !!rep.dispositivo,
  });

  function rutas(app, ruta) {
    app.get('/api/musica', (req, res) => res.json(getConfig()));
    app.get('/api/musica/actual', (req, res) => res.json(publico())); // overlay (sin login)
    app.post('/api/musica/config', ruta((req) => setConfig(req.body)));
    app.post('/api/musica/pedir', ruta((req) => agregar(req.body.texto, { login: 'tu', pidio: 'Tú', libre: true, dueno: true })));
    app.post('/api/musica/saltar', ruta((req) => saltar(req.body.id || null, null)));
    app.post('/api/musica/pausa', ruta((req) => pausa(req.body.pausar)));
    app.post('/api/musica/quitar', ruta((req) => cambiarCola(() => { st.cola = st.cola.filter((x) => x.id !== req.body.id); })));
    app.post('/api/musica/subir', ruta((req) => cambiarCola(() => { const i = st.cola.findIndex((x) => x.id === req.body.id); if (i > 0) st.cola.unshift(...st.cola.splice(i, 1)); })));
    app.post('/api/musica/vaciar', ruta(() => cambiarCola(() => { st.cola = []; })));
    app.post('/api/musica/fallidos/borrar', ruta(() => { st.fallidos = []; saveNow(); return getConfig(); }));
    // La ventana Reproductor. Las señales de vida no esperan la fila: si algo tarda, no la dan por cerrada.
    app.post('/api/musica/reproductor', ruta((req) => {
      const d = req.body || {};
      rep.visto = Date.now();
      if (d.evento === 'latido') {
        // Un latido con el reproductor dado por cerrado (el programa se reinició, o estuvo un rato sin señal y la
        // canción quedó esperándolo) cuenta como "listo": si no, la cola queda trabada con la ventana abierta.
        if (!rep.abierto || (st.actual && esperando === 'reproductor')) return enFila(() => delReproductor({ evento: 'listo', deviceId: d.deviceId || rep.dispositivo })).then(publico);
        rep.abierto = true;
        // Spotify había dicho "no encuentro el reproductor" pero el reproductor sigue conectado: se retoma
        if (d.deviceId && !rep.dispositivo) { rep.dispositivo = d.deviceId; enFila(() => (st.actual?.fuente === 'spotify' && esperando === 'dispositivo' ? reanudar(st.actual) : null)); }
        return publico();
      }
      if (d.evento === 'cerrado') { rep.abierto = false; rep.dispositivo = null; return publico(); }
      return enFila(() => delReproductor(d)).then(publico);
    }));
    app.get('/api/musica/token', ruta(() => fuentes.tokenSpotify())); // para el reproductor (solo tú: no es una ruta abierta)
    app.post('/api/musica/spotify/conectar', ruta((req) => fuentes.urlConectar(req.body.clientId)));
    app.post('/api/musica/spotify/desconectar', ruta(() => { fuentes.desconectar(); rep.dispositivo = null; return getConfig(); }));
    app.get('/auth/spotify/callback', async (req, res) => {
      try {
        paginaVuelta(res, `✅ Spotify conectado: ${await fuentes.alVolver(req.query)}`, '/musica-panel');
        enFila(() => (st.actual && esperando ? reanudar(st.actual) : null)); // si una canción esperaba el permiso, sigue
      }
      catch (err) { paginaVuelta(res, '❌ Spotify: ' + err.message, '/musica-panel'); }
    });
  }

  return { nombre: 'Música', alChat, alAporte, saveNow, rutas, publico };
}

module.exports = { crearMusica };
