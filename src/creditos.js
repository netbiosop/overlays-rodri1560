// Créditos del final del stream (apagados hasta que los prendas en el panel).
// Se arman solos con lo que pasó en el stream de hoy: subs, regalos, bits, donaciones, seguidores, raids,
// quiénes hablaron en el chat, mods y VIPs. Tú pones el título, el mensaje final, tus redes y los
// agradecimientos especiales. Se lanzan desde el panel (o con !creditos si lo escribes tú) y corren en
// el overlay /creditos. La sesión empieza sola cuando arranca el stream. Se guarda en data/creditos.json
// Canción opcional: un archivo de la carpeta "sonidos" que suena en el overlay (queda en el VOD) y baja al final.
const sonidos = require('./sonidos');
const { cargar, crearGuardado } = require('./guardado');
const { insignias, esDueno, esMod } = require('./insignias');

// Secciones automáticas, en orden, con su título por defecto e ícono para el panel
const SECCIONES = [
  ['subs', 'Nuevos subs', '⭐'], ['regalos', 'Regalaron subs', '🎁'], ['bits', 'Bits', '💎'], ['donaciones', 'Donaciones', '💰'],
  ['seguidores', 'Nuevos seguidores', '💜'], ['raids', 'Raids', '🚀'], ['chat', 'Chat', '💬'], ['mods', 'Moderadores', '🛡️'], ['vips', 'VIPs', '💎'],
];
const CLAVES = SECCIONES.map(([k]) => k);
const nuevaSesion = () => ({ desde: Date.now(), actividad: Date.now(), ultimo: null, ...Object.fromEntries(CLAVES.map((k) => [k, {}])) });
const DEFAULTS = {
  config: {
    on: false,
    titulo: '¡Gracias por acompañarme!',
    subtitulo: '',
    mensajeFinal: '¡Nos vemos en el próximo stream! 💜',
    redes: [],                // [{ nombre: 'Instagram', valor: '@usuario' }]
    especiales: [],           // [{ titulo: 'Moderadores', nombres: 'a, b, c' }]
    secciones: Object.fromEntries(CLAVES.map((k) => [k, true])),
    titulos: Object.fromEntries(SECCIONES.map(([k, t]) => [k, t])),
    montos: false,            // mostrar cantidades ($, bits) junto a los nombres
    duracionSeg: 60,          // cuánto tarda en pasar todo
    maxChat: 80,              // nombres del chat (los que más escribieron primero)
    comando: true,            // !creditos (solo tú) los lanza
    cancion: '',              // archivo de la carpeta "sonidos" que suena con los créditos ('' = sin canción)
    volumen: 70,              // 0-100
  },
  sesion: nuevaSesion(),
};

function crearCreditos({ broadcast, toUsd }) {
  const st = cargar('creditos.json', DEFAULTS);
  for (const k of ['secciones', 'titulos']) st.config[k] = { ...DEFAULTS.config[k], ...(st.config[k] || {}) };
  st.sesion = { ...nuevaSesion(), ...st.sesion };
  // Con el chat activo se junta todo y se escribe como mucho cada 10 s (y siempre al cerrar el reloj)
  const { save, saveNow } = crearGuardado('creditos.json', () => st, { demoraMs: 3000, maxEsperaMs: 10000 });

  const sumar = (sec, nombre, n = 1) => {
    if (!nombre) return;
    const k = String(nombre).toLowerCase(), s = st.sesion[sec];
    s[k] = { nombre, n: (s[k]?.n || 0) + n };
    st.sesion.actividad = Date.now();
    save();
  };

  function alAporte(entry, ev) {
    if (!entry || entry.duplicate || entry.test) return;
    const u = entry.user;
    if (entry.source === 'subs') {
      if (ev.kind === 'gift') sumar('regalos', u, entry.count || ev.count || 1);
      else if (u && u !== 'Anónimo') sumar('subs', u, 1);
    } else if (entry.source === 'bits') sumar('bits', u, entry.amount || 0);
    else if (entry.source === 'mercadopago' || entry.source === 'paypal') {
      let usd = null;
      try { usd = toUsd(entry.amount, entry.currency); } catch {}
      sumar('donaciones', u, Math.round((usd ?? 0) * 100) / 100);
    }
  }
  function alChat(e) {
    if (!e) return;
    alComando(e);
    if (esDueno(e)) return; // tú no sales en los créditos de tu propio chat
    const nombre = e.chatter_user_name || e.chatter_user_login, k = String(nombre).toLowerCase(), b = insignias(e);
    sumar('chat', nombre, 1);
    if (esMod(b) && !st.sesion.mods[k]) sumar('mods', nombre, 1);
    if (b.has('vip') && !st.sesion.vips[k]) sumar('vips', nombre, 1);
  }
  function alExtra(type, e) {
    if (type === 'channel.follow') sumar('seguidores', e.user_name || e.user_login, 1);
    if (type === 'channel.raid') sumar('raids', e.from_broadcaster_user_name || e.from_broadcaster_user_login, Number(e.viewers) || 0);
  }
  // El stream arranca: sesión nueva solo si la anterior terminó hace más de 2 horas (un corte corto no la borra).
  // Si el reloj se reinicia con el stream ya en vivo (inicial), se sigue con la sesión que había, salvo que no
  // haya tenido actividad en 6 horas (quedó abierta de otro día).
  function alStream(enVivo, inicial) {
    const s = st.sesion, ahora = Date.now();
    if (enVivo) {
      const vieja = s.ultimo ? ahora - s.ultimo > 2 * 3600000 : inicial && ahora - (s.actividad || s.desde) > 6 * 3600000;
      if (vieja) { st.sesion = nuevaSesion(); console.log('[Créditos] Sesión nueva para los créditos'); }
      else st.sesion.ultimo = null;
    } else s.ultimo = ahora;
    saveNow();
  }

  // Lo que muestra el overlay
  function datos() {
    const c = st.config, s = st.sesion;
    const ordenar = (sec) => Object.values(s[sec] || {}).sort((a, b) => b.n - a.n || a.nombre.localeCompare(b.nombre));
    const fmt = { regalos: (n) => `${n} sub${n === 1 ? '' : 's'}`, bits: (n) => `${n.toLocaleString('es')} bits`, donaciones: (n) => `US$${n.toFixed(2)}`, raids: (n) => `${n} espectadores` };
    const secciones = [];
    for (const sec of CLAVES) {
      if (!c.secciones[sec]) continue;
      let items = ordenar(sec);
      if (sec === 'chat') items = items.slice(0, c.maxChat);
      if (!items.length) continue;
      secciones.push({ id: sec, titulo: c.titulos[sec], nombres: items.map((x) => (c.montos && fmt[sec] ? `${x.nombre} · ${fmt[sec](x.n)}` : x.nombre)) });
    }
    for (const e of c.especiales) {
      const nombres = String(e.nombres || '').split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
      if (e.titulo && nombres.length) secciones.push({ id: 'especial', titulo: e.titulo, nombres });
    }
    const cancion = c.cancion ? { url: sonidos.url(c.cancion), volumen: c.volumen } : null;
    return { on: c.on, cancion, titulo: c.titulo, subtitulo: c.subtitulo, mensajeFinal: c.mensajeFinal, redes: c.redes.filter((r) => r.nombre && r.valor), secciones, duracionSeg: c.duracionSeg, desde: s.desde };
  }
  function lanzar() {
    if (!st.config.on) throw new Error('Los créditos están apagados: préndelos arriba');
    broadcast('creditos', { accion: 'lanzar', datos: datos() });
    console.log('[Créditos] 🎬 Créditos lanzados');
    return datos();
  }
  function alComando(e) {
    if (!st.config.on || !st.config.comando || !esDueno(e)) return;
    if (/^!cr[eé]ditos\b/i.test(String(e.message?.text || '').trim())) { try { lanzar(); } catch {} }
  }
  const resumen = () => ({ desde: st.sesion.desde, ...Object.fromEntries(CLAVES.map((k) => [k, Object.keys(st.sesion[k] || {}).length])) });

  function setConfig(b = {}) {
    const c = st.config;
    for (const k of ['titulo', 'subtitulo', 'mensajeFinal']) if (typeof b[k] === 'string') c[k] = b[k].slice(0, 200);
    for (const k of ['on', 'montos', 'comando']) if (k in b) c[k] = !!b[k];
    if ('duracionSeg' in b) c.duracionSeg = Math.max(15, Math.min(600, Math.round(Number(b.duracionSeg)) || 60));
    if (typeof b.cancion === 'string') { const a = b.cancion.trim(); if (!a || (a === sonidos.nombreSeguro(a) && sonidos.extOk(a))) c.cancion = a; }
    if ('volumen' in b) c.volumen = Math.max(0, Math.min(100, Math.round(Number(b.volumen)) || 0));
    if ('maxChat' in b) c.maxChat = Math.max(0, Math.min(500, Math.round(Number(b.maxChat)) || 0));
    if (b.secciones) for (const k of CLAVES) if (k in b.secciones) c.secciones[k] = !!b.secciones[k];
    if (b.titulos) for (const k of CLAVES) if (typeof b.titulos[k] === 'string' && b.titulos[k].trim()) c.titulos[k] = b.titulos[k].trim().slice(0, 60);
    if (Array.isArray(b.redes)) c.redes = b.redes.slice(0, 12).map((r) => ({ nombre: String(r.nombre || '').slice(0, 30), valor: String(r.valor || '').slice(0, 80) }));
    if (Array.isArray(b.especiales)) c.especiales = b.especiales.slice(0, 12).map((e) => ({ titulo: String(e.titulo || '').slice(0, 60), nombres: String(e.nombres || '').slice(0, 2000) }));
    saveNow();
    return getConfig();
  }
  const getConfig = () => ({ ...JSON.parse(JSON.stringify(st.config)), resumen: resumen(), lista: SECCIONES.map(([id, titulo, icono]) => ({ id, titulo, icono })) });

  function rutas(app, ruta) {
    app.get('/api/creditos', (req, res) => res.json(datos()));
    app.get('/api/creditos/config', (req, res) => res.json(getConfig()));
    app.post('/api/creditos/config', ruta((req) => setConfig(req.body)));
    app.post('/api/creditos/lanzar', ruta(() => lanzar()));
    app.post('/api/creditos/detener', ruta(() => { broadcast('creditos', { accion: 'detener' }); return true; }));
    app.post('/api/creditos/reiniciar', ruta(() => { st.sesion = nuevaSesion(); saveNow(); return resumen(); }));
  }

  return { nombre: 'Créditos', alAporte, alChat, alExtra, alStream, saveNow, rutas };
}

module.exports = { crearCreditos };
