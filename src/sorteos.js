// Sorteos con ruleta. Abres el sorteo desde el panel, la gente escribe la palabra (ej. !sorteo) en el chat
// y al girar la ruleta del overlay /ruleta sale el ganador. Más chances según el nivel de sub
// (por defecto: sin sub 1 · nivel 1 1 · nivel 2 2 · nivel 3 3). El ganador se elige en el reloj, al azar
// y con esos pesos; el overlay solo muestra la animación. Se guarda en data/sorteos.json
const crypto = require('crypto');
const { cargar, crearGuardado } = require('./guardado');
const { insignias, esSub } = require('./insignias');
const { crearFila } = require('./fila');

const DEFAULTS = {
  config: {
    palabra: '!sorteo',
    titulo: 'Sorteo',
    premio: '',
    chances: { 0: 1, 1: 1, 2: 2, 3: 3 },
    soloSubs: false,     // solo pueden entrar suscriptores
    anunciar: true,      // avisos en el chat (abierto, cerrado, ganador)
    quitarGanador: true, // el ganador sale de la lista para "Volver a girar"
    giroSeg: 8,
  },
  abierto: false,
  participantes: {},
  ganador: null,
  historial: [],
};

function crearSorteos({ twitch, broadcast }) {
  const st = cargar('sorteos.json', DEFAULTS);
  st.config.chances = { ...DEFAULTS.config.chances, ...(st.config.chances || {}) };
  const { saveNow } = crearGuardado('sorteos.json', () => st);
  let giro = null;                      // { elegido, de, timer } mientras la ruleta gira
  let pendientes = new Set(), timerNiveles = null, desdeNiveles = 0;
  const enConsulta = crearFila(); // consultas a Twitch de a una

  const chat = (t) => { if (st.config.anunciar && twitch.chatOk) Promise.resolve(twitch.sendChat(t)).catch(() => {}); };
  const chancesDe = (nivel) => Math.max(0, Number(st.config.chances[nivel] ?? 1));
  const lista = () => Object.values(st.participantes).map((p) => ({ ...p, chances: chancesDe(p.nivel || 0) }));
  const publico = () => {
    const ps = lista(), total = ps.reduce((a, p) => a + p.chances, 0);
    return {
      abierto: st.abierto, girando: !!giro, config: st.config, ganador: st.ganador, historial: st.historial.slice(0, 20),
      participantes: ps.map((p) => ({ nombre: p.nombre, nivel: p.nivel || 0, chances: p.chances, pct: total ? Math.round((p.chances / total) * 1000) / 10 : 0 })),
      total: ps.length, boletos: total,
    };
  };
  const avisar = (extra = {}) => broadcast('sorteo', { ...publico(), ...extra });

  // ---------- Nivel de sub ----------
  // Se pregunta a Twitch en grupo (hasta 100 a la vez) un momento después de que entran, pero nunca se espera
  // más de 8 s aunque siga entrando gente. Antes de girar se termina de consultar a todos.
  function consultarNiveles() {
    clearTimeout(timerNiveles); timerNiveles = null; desdeNiveles = 0;
    const ids = [...pendientes]; pendientes = new Set();
    if (!ids.length) return enConsulta(() => {}); // espera la que esté en curso
    return enConsulta(async () => {
      try {
        const niveles = await twitch.nivelesSub(ids);
        for (const p of Object.values(st.participantes)) if (ids.includes(p.id) && p.id in niveles) p.nivel = niveles[p.id];
        // solo subs: salen los de ESTA consulta que Twitch dice que no son subs (no los que entraron mientras tanto)
        if (st.config.soloSubs) for (const [k, p] of Object.entries(st.participantes)) if (ids.includes(p.id) && niveles[p.id] === 0) delete st.participantes[k];
        saveNow(); avisar();
      } catch (err) { console.error('[Sorteo] No se pudo consultar el nivel de sub:', err.message); }
    });
  }
  function pedirNiveles(id) {
    pendientes.add(id);
    if (!desdeNiveles) desdeNiveles = Date.now();
    clearTimeout(timerNiveles);
    timerNiveles = setTimeout(consultarNiveles, Math.max(0, Math.min(2500, 8000 - (Date.now() - desdeNiveles))));
  }

  // ---------- Chat ----------
  function alChat(e) {
    if (!st.abierto || !e) return;
    const palabra = st.config.palabra.toLowerCase(), t = String(e.message?.text || '').trim().toLowerCase();
    if (t !== palabra && !t.startsWith(palabra + ' ')) return;
    const login = String(e.chatter_user_login || '').toLowerCase();
    if (!login || st.participantes[login]) return;
    if (st.config.soloSubs && !esSub(insignias(e))) return;
    st.participantes[login] = { login, id: e.chatter_user_id, nombre: e.chatter_user_name || login, nivel: 0, at: Date.now() };
    pedirNiveles(e.chatter_user_id);
    saveNow(); avisar();
  }

  // ---------- Acciones del panel ----------
  function abrir(b = {}) {
    if (giro) throw new Error('La ruleta está girando');
    if (st.abierto) throw new Error('Ya hay un sorteo abierto');
    aplicarConfig(b);
    st.participantes = {}; st.ganador = null; st.abierto = true;
    saveNow();
    const c = st.config, premio = c.premio ? ` por ${c.premio}` : '';
    chat(`🎟️ ¡Sorteo abierto${premio}! Escribe ${c.palabra} para participar.${c.chances[2] > c.chances[0] || c.chances[3] > c.chances[0] ? ' Los subs de nivel 2 y 3 tienen más chances.' : ''}`);
    console.log(`[Sorteo] 🎟️ Abierto (${c.palabra})`);
    avisar({ fase: 'abierto' });
    return publico();
  }
  async function cerrar() {
    st.abierto = false; saveNow();
    await consultarNiveles();
    chat(`🔒 Sorteo cerrado: ${Object.keys(st.participantes).length} participantes. ¡Mucha suerte!`);
    avisar({ fase: 'cerrado' });
    return publico();
  }

  // Elige al ganador (al azar, con los pesos ya consultados) y le manda al overlay la animación
  async function girar() {
    if (giro) throw new Error('La ruleta ya está girando');
    if (!lista().some((p) => p.chances > 0)) throw new Error('No hay participantes'); // el sorteo sigue abierto
    await consultarNiveles(); // así los subs de nivel 2 y 3 giran con sus chances aunque recién hayan entrado
    if (giro) throw new Error('La ruleta ya está girando');
    const ps = lista().filter((p) => p.chances > 0);
    if (!ps.length) throw new Error('No hay participantes (Twitch dijo que ninguno es sub)');
    st.abierto = false; // al girar se cierran las entradas
    const total = ps.reduce((a, p) => a + p.chances, 0);
    let r = crypto.randomInt(total), elegido = ps[0];
    for (const p of ps) { if (r < p.chances) { elegido = p; break; } r -= p.chances; }
    const seg = Math.max(3, Math.min(20, Number(st.config.giroSeg) || 8));
    // gajos de la ruleta: hasta 40 (si hay más, una muestra al azar que siempre incluye al ganador)
    let gajos = ps;
    if (ps.length > 40) {
      const otros = ps.filter((p) => p !== elegido);
      for (let i = otros.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [otros[i], otros[j]] = [otros[j], otros[i]]; }
      gajos = [elegido, ...otros.slice(0, 39)];
    }
    gajos = [...gajos].sort((a, b) => a.nombre.localeCompare(b.nombre));
    giro = { elegido, de: ps.length, timer: setTimeout(terminarGiro, seg * 1000 + 300) };
    broadcast('sorteo', { ...publico(), fase: 'girando', giro: { gajos: gajos.map((p) => ({ nombre: p.nombre, chances: p.chances, nivel: p.nivel || 0 })), ganador: elegido.nombre, seg, semilla: crypto.randomInt(1e9) } });
    console.log(`[Sorteo] 🎡 Girando entre ${ps.length} participantes (${total} boletos)…`);
    saveNow();
    return publico();
  }
  // Fin del giro: se anota el ganador (también si el reloj se cierra mientras gira)
  function terminarGiro() {
    if (!giro) return;
    const { elegido, de, timer } = giro;
    clearTimeout(timer); giro = null;
    st.ganador = { nombre: elegido.nombre, login: elegido.login, nivel: elegido.nivel || 0, at: Date.now(), de, premio: st.config.premio || '' };
    st.historial.unshift(st.ganador); st.historial.length = Math.min(st.historial.length, 50);
    if (st.config.quitarGanador) delete st.participantes[elegido.login];
    saveNow();
    chat(`🎉 ¡Ganó @${elegido.nombre}${st.config.premio ? ` (${st.config.premio})` : ''}! Felicitaciones 🏆`);
    console.log(`[Sorteo] 🏆 Ganador: ${elegido.nombre} (entre ${de})`);
    avisar({ fase: 'ganador' });
  }
  function limpiar() {
    if (giro) throw new Error('La ruleta está girando');
    st.abierto = false; st.participantes = {}; st.ganador = null; saveNow();
    avisar({ fase: 'limpio' });
    return publico();
  }
  function quitar(nombre) {
    const k = String(nombre || '').toLowerCase();
    for (const [login, p] of Object.entries(st.participantes)) if (login === k || p.nombre.toLowerCase() === k) delete st.participantes[login];
    saveNow(); avisar();
    return publico();
  }
  function aplicarConfig(b = {}) {
    const c = st.config;
    if (typeof b.palabra === 'string' && b.palabra.trim()) c.palabra = b.palabra.trim().split(/\s+/)[0].slice(0, 30);
    if (typeof b.titulo === 'string') c.titulo = b.titulo.trim().slice(0, 60) || 'Sorteo';
    if (typeof b.premio === 'string') c.premio = b.premio.trim().slice(0, 80);
    if (b.chances) for (const k of ['0', '1', '2', '3']) if (k in b.chances) c.chances[k] = Math.max(0, Math.min(100, Math.round(Number(b.chances[k])) || 0));
    for (const k of ['soloSubs', 'anunciar', 'quitarGanador']) if (k in b) c[k] = !!b[k];
    if ('giroSeg' in b) c.giroSeg = Math.max(3, Math.min(20, Math.round(Number(b.giroSeg)) || 8));
  }
  function setConfig(b) { aplicarConfig(b); saveNow(); avisar(); return publico(); }

  function rutas(app, ruta) {
    app.get('/api/sorteo', (req, res) => res.json(publico()));
    app.post('/api/sorteo/abrir', ruta((req) => abrir(req.body)));
    app.post('/api/sorteo/cerrar', ruta(() => cerrar()));
    app.post('/api/sorteo/girar', ruta(() => girar()));
    app.post('/api/sorteo/limpiar', ruta(() => limpiar()));
    app.post('/api/sorteo/quitar', ruta((req) => quitar(req.body.nombre)));
    app.post('/api/sorteo/config', ruta((req) => setConfig(req.body)));
  }
  // Al cerrar el reloj: si la ruleta estaba girando, el ganador queda anotado
  function alCerrar() { terminarGiro(); saveNow(); }

  return { nombre: 'Sorteos', alChat, saveNow: alCerrar, rutas, publico };
}

module.exports = { crearSorteos };
