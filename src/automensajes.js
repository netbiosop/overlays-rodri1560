// Mensajes automáticos en el chat de Twitch: sale un mensaje cada X minutos (10 por defecto), uno detrás de otro.
//  • Cada persona de la lista (ej. Nephallems) prende y apaga SU bot desde el chat: "activar bot" / "desactivar bot".
//    El dueño del canal también, o con el botón del panel ("tu bot").
//  • Cada una elige sus propios mensajes desde el chat, sin entrar al panel:
//      bot mensaje <texto> · bot mis mensajes · bot cambiar <n> <texto> · bot borrar <n> · bot borrar todo · bot ayuda
//  • Mientras alguien tenga su bot activo, rotan los mensajes generales del panel + los de cada persona activa.
//    Los de cada persona salen con su cuenta si la vinculó (src/twitch-cuentas.js); si no, con la del canal.
//  • Se guarda en data/automensajes.json. Solo con el stream en vivo (opcional) y nunca durante el descanso.
const fs = require('fs');
const path = require('path');
const { crearGuardado } = require('./guardado');
const { esDueno: esDuenoDe } = require('./insignias');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'automensajes.json');
const MAX_TEXTO = 450;   // límite de Twitch por mensaje (500) con margen
const MAX_PROPIOS = 3;   // mensajes que cada persona puede elegir desde el chat
const DUENO = '_dueno';  // el dueño del canal en la lista de bots activos
const ACTIVAR = /^!?\s*activar\s*bot\b/i;
const DESACTIVAR = /^!?\s*desactivar\s*bot\b/i;
const COMANDO = /^!?\s*bot\s+(.+)$/i;

const DEFAULTS = {
  activos: {},             // login → { nombre, desde }: quién tiene su bot prendido (DUENO = el dueño del canal)
  quienes: ['nephallems'], // quiénes pueden usarlo además del dueño del canal (agregados a mano)
  porSub: {},              // subs de nivel 2 y 3 que lo usan sin estar en la lista: login → { id, nombre, nivel, visto }
  cadaMin: 10,             // sale un mensaje cada 10 minutos, rotando
  soloEnVivo: true,
  minChat: 0,              // opcional: esperar N mensajes del chat antes de cada automensaje (0 = no esperar)
  mensajes: [              // autor: '' = general (del panel) · o el usuario que lo eligió desde el chat
    { id: 'm1', texto: '¡Bienvenidos al stream! Si te gusta el contenido, deja tu follow 💜 HeyGuys', on: true, como: '', autor: '' },
    { id: 'm2', texto: '⏱ El subatón sigue: quedan {tiempo} en el reloj. ¡Cada sub, bits o donación suma tiempo! PogChamp', on: true, como: '', autor: '' },
  ],
};

const clone = (o) => JSON.parse(JSON.stringify(o));
const normalizar = (u) => String(u || '').replace(/^@/, '').trim().toLowerCase();
const esLogin = (u) => /^[a-z0-9_]{3,25}$/.test(u); // así son los nombres de usuario de Twitch
const num = (v, min, max, def) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : def; };
const limpiar = (v) => String(v ?? '').replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, MAX_TEXTO);
const nuevoId = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

let config = clone(DEFAULTS);
try {
  const j = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  config = { ...clone(DEFAULTS), ...j };
  if (!Array.isArray(config.mensajes)) config.mensajes = [];
  if (!Array.isArray(config.quienes)) config.quienes = clone(DEFAULTS.quienes);
  if (!config.nombres || typeof config.nombres !== 'object') config.nombres = {};
  if (!config.activos || typeof config.activos !== 'object') config.activos = {};
  if (!config.porSub || typeof config.porSub !== 'object') config.porSub = {};
  if (j.version !== 2 && j.version !== 3) { config.cadaMin = 10; config.minChat = 0; config.mensajes = config.mensajes.map(({ cadaMin, ...m }) => m); j.on = false; }
  if (j.version !== 3 && j.on) config.activos[j.activadoPor?.login || DUENO] = { nombre: j.activadoPor?.nombre || '', desde: Date.now() }; // hasta la 2.15 había un solo bot
  config.mensajes = config.mensajes.map((m) => ({ como: '', autor: '', ...m }));
} catch (err) {
  if (err.code !== 'ENOENT') console.error('[Automensajes] No se pudo leer', FILE, '-', err.message);
}
delete config.on; delete config.activadoPor;
config.version = 3;

// Guardado atómico compartido (src/guardado.js); se crea al primer uso
let guardado = null;
function save() { (guardado ||= crearGuardado('automensajes.json', () => config)).saveNow(); }

// ---------- Quién está activo y qué mensajes rotan ----------
let ultimoEnvio = 0;  // último automensaje (o desde cuándo se cuenta)
let ultimoId = '';    // el último que salió (la rotación sigue desde ahí)
let lineasChat = 0;   // mensajes de otras personas desde el último automensaje
let enviando = false;

const hayActivos = () => Object.keys(config.activos).length > 0;
const nombreDe = (login) => (login === DUENO ? 'tú' : config.activos[login]?.nombre || config.nombres?.[login] || login);
// Rotan: los generales (si alguien tiene su bot activo) + los propios de cada persona activa
const enRotacion = () => (hayActivos() ? config.mensajes.filter((m) => m.on && m.texto && (!m.autor || config.activos[m.autor])) : []);

function activar(login, nombre) {
  if (!hayActivos()) ultimoEnvio = Date.now(); // el primero sale después de un intervalo completo
  config.activos[login] = { nombre: nombre || config.activos[login]?.nombre || '', desde: Date.now() };
  save();
}
function desactivar(login) {
  if (login === '*') config.activos = {}; else delete config.activos[login];
  save();
}

// Puede tener mensajes propios: agregado a mano o sub de nivel 2/3
const esPersona = (login) => config.quienes.includes(login) || !!config.porSub[login];
const comoValido = (c) => { c = normalizar(c); return c === 'canal' || config.quienes.includes(c) ? c : ''; };

function setConfig(b = {}) {
  if ('on' in b) (b.on ? activar(DUENO, '') : desactivar(DUENO)); // el botón del panel = tu bot
  if (b.apagarTodos) desactivar('*');
  if (b.apagar) desactivar(normalizar(b.apagar) === DUENO ? DUENO : normalizar(b.apagar));
  if ('soloEnVivo' in b) config.soloEnVivo = !!b.soloEnVivo;
  if ('cadaMin' in b) config.cadaMin = num(b.cadaMin, 1, 240, config.cadaMin);
  if ('minChat' in b) config.minChat = num(b.minChat, 0, 100, config.minChat);
  if (Array.isArray(b.mensajes) && Array.isArray(b.base)) config.mensajes = mezclar(b.mensajes, b.base).filter((m) => m.texto);
  else if (Array.isArray(b.mensajes)) {
    config.mensajes = b.mensajes.slice(0, 60).map((m) => {
      const autor = normalizar(m.autor);
      return {
        id: String(m.id || '').replace(/[^\w-]/g, '').slice(0, 20) || nuevoId(),
        texto: limpiar(m.texto),
        on: m.on !== false,
        autor: esPersona(autor) ? autor : '',
        como: esPersona(autor) ? autor : comoValido(m.como), // los de una persona salen siempre con su cuenta
      };
    }).filter((m) => m.texto);
  }
  save();
  return publicConfig();
}

// El panel manda su lista + la versión del reloj que tenía al abrirla (base). Solo se aplica lo que se cambió
// en el panel: lo que agregaron, cambiaron o borraron desde el chat mientras tanto no se pisa
// (antes un panel abierto con la lista vieja la volvía a guardar y salían mensajes ya borrados).
function mezclar(lista, base) {
  const limpio = (m) => {
    const autor = normalizar(m.autor);
    return { id: String(m.id || '').replace(/[^\w-]/g, '').slice(0, 20) || nuevoId(), texto: limpiar(m.texto), on: m.on !== false,
      autor: esPersona(autor) ? autor : '', como: esPersona(autor) ? autor : comoValido(m.como) };
  };
  const antes = new Map(base.map((m) => [String(m.id), m]));
  const delPanel = new Map(lista.slice(0, 60).map((m) => [String(m.id), m]));
  const out = [];
  for (const [id, p] of delPanel) {
    const s = config.mensajes.find((m) => m.id === id), b = antes.get(id);
    if (!s) { if (!b) out.push(limpio(p)); continue; } // nuevo del panel · o ya borrado desde el chat
    const n = { ...s };
    if (!b || limpiar(p.texto) !== limpiar(b.texto)) n.texto = limpiar(p.texto);
    if (!b || (p.on !== false) !== (b.on !== false)) n.on = p.on !== false;
    if (!s.autor && (!b || (p.como || '') !== (b.como || ''))) n.como = comoValido(p.como);
    out.push(n);
  }
  for (const s of config.mensajes) if (!delPanel.has(s.id) && !antes.has(s.id)) out.push(s); // llegó desde el chat
  return out;
}

// Reemplaza {tiempo} y {canal}
function armar(texto, ctx) {
  const vars = { tiempo: ctx.tiempo?.() ?? '', canal: ctx.canal?.() ?? '' };
  return texto.replace(/\{(\w+)\}/g, (todo, k) => (k.toLowerCase() in vars ? vars[k.toLowerCase()] : todo));
}

// Con qué cuenta sale un mensaje: la de su autor o la elegida; los generales "de quien activó",
// con la de la última persona que activó su bot y la tenga vinculada. Si no, la del canal.
function cuentaDelMensaje(m, ctx) {
  const ligada = (login) => (login && login !== 'canal' && ctx.tieneCuenta?.(login) ? { login, nombre: nombreDe(login) } : null);
  if (m.como === 'canal') return null;
  if (m.autor || m.como) return ligada(m.autor || m.como);
  const ultimo = Object.entries(config.activos).filter(([l]) => l !== DUENO && ctx.tieneCuenta?.(l)).sort((a, b) => b[1].desde - a[1].desde)[0];
  return ultimo ? ligada(ultimo[0]) : null;
}

async function enviar(m, ctx, manual = false) {
  const como = cuentaDelMensaje(m, ctx);
  if (m.autor && !como) throw new Error(`El mensaje de ${nombreDe(m.autor)} no sale: tiene que vincular su cuenta`);
  if (!como && !ctx.puedeChat?.()) throw new Error('Twitch no tiene permiso para escribir en el chat: en Configuración pulsa Desconectar y vuelve a Conectar con Twitch');
  enviando = true;
  try {
    const ok = await ctx.enviar(armar(m.texto, ctx), null, como?.login, !!m.autor); // los de una persona nunca salen con tu cuenta
    if (!ok) throw new Error('Twitch no aceptó el mensaje (mira la ventana del reloj para ver el motivo)');
    if (!manual) { ultimoEnvio = Date.now(); lineasChat = 0; ultimoId = m.id; }
    console.log(`[Automensajes] 💬 ${manual ? '(desde el panel) ' : ''}${como ? `(como ${como.nombre}) ` : ''}${m.texto.slice(0, 70)}${m.texto.length > 70 ? '…' : ''}`);
    return { enviado: m.id };
  } finally { enviando = false; }
}

const motivo = (ctx) => (!hayActivos() ? 'apagado' : ctx.descanso ? 'en pausa (descanso)' : config.soloEnVivo && !ctx.live ? 'esperando que empiece el stream'
  : !enRotacion().length ? 'sin mensajes' : 'activo');
const siguienteMensaje = () => { const l = enRotacion(); if (!l.length) return null; const i = l.findIndex((m) => m.id === ultimoId); return l[(i + 1) % l.length]; };

// Se llama cada pocos segundos. ctx: { live, descanso, puedeChat(), tieneCuenta(login), enviar(texto, responderA, como) → bool, tiempo(), canal() }
async function tick(ctx) {
  revisarSubs(ctx).catch(() => {});
  if (ctx?.tieneCuenta) for (const login of Object.keys(config.activos)) {
    if (login !== DUENO && !ctx.tieneCuenta(login)) { desactivar(login); console.log(`[Automensajes] 💤 Bot de ${nombreDe(login)} apagado: su cuenta no está vinculada`); }
  }
  const t = Date.now();
  if (motivo(ctx) !== 'activo') { ultimoEnvio = t; lineasChat = 0; return; } // al volver, el primero sale después de un intervalo completo
  if (enviando || t - ultimoEnvio < config.cadaMin * 60000 || lineasChat < config.minChat) return;
  const m = siguienteMensaje();
  try { await enviar(m, ctx); } catch (e) { ultimoEnvio = t; ultimoId = m.id; console.error('[Automensajes]', e.message); } // sigue con el próximo en el siguiente intervalo
}

// ---------- Desde el chat ----------
const AYUDA = 'Comandos del bot: "activar bot" / "desactivar bot" · "bot mensaje <texto>" agrega uno tuyo (hasta 3) · "bot mis mensajes" · "bot cambiar <n> <texto>" · "bot borrar <n>" o "bot borrar todo"';
const propios = (login) => config.mensajes.filter((m) => m.autor === login);
const corto = (t, n = 60) => (t.length > n ? t.slice(0, n - 1) + '…' : t);

// Lo que pide una persona con "bot …" → texto de respuesta
function comando(login, nombre, resto) {
  const [palabra, ...partes] = resto.trim().split(/\s+/);
  const p = palabra.toLowerCase(), texto = limpiar(partes.join(' '));
  if (login === DUENO && ['mensaje', 'mis', 'cambiar', 'borrar'].includes(p)) return 'Tus mensajes (los del canal) se editan en el panel del reloj. Estos comandos son para las personas de la lista.';
  if (p === 'mensaje' || p === 'agregar') {
    if (!texto) return 'Escribe el mensaje después: bot mensaje ¡Sigan a este canal! 💜';
    const mios = propios(login);
    if (mios.length >= MAX_PROPIOS) return `Ya tienes ${MAX_PROPIOS} mensajes. Cambia uno con "bot cambiar 1 <texto>" o borra uno con "bot borrar 1".`;
    config.mensajes.push({ id: nuevoId(), texto, on: true, autor: login, como: login });
    save();
    console.log(`[Automensajes] ${nombre} agregó un mensaje desde el chat: ${corto(texto, 70)}`);
    return `✅ Guardado como tu mensaje #${mios.length + 1}${config.activos[login] ? '' : '. Sale cuando actives tu bot con "activar bot"'}.`;
  }
  if (p === 'mis' || p === 'mensajes' || p === 'lista') {
    const mios = propios(login);
    if (!mios.length) return 'No tienes mensajes propios. Agrega uno con: bot mensaje <texto>';
    let out = 'Tus mensajes: ' + mios.map((m, i) => `${i + 1}) ${corto(m.texto)}`).join(' · ');
    return out.slice(0, MAX_TEXTO);
  }
  if (p === 'cambiar' || p === 'editar') {
    const n = parseInt(partes[0], 10), nuevo = limpiar(partes.slice(1).join(' '));
    const m = propios(login)[n - 1];
    if (!m || !nuevo) return 'Así: bot cambiar 1 <nuevo texto> (mira el número con "bot mis mensajes")';
    m.texto = nuevo; save();
    return `✅ Cambiado tu mensaje #${n}.`;
  }
  if (p === 'borrar' || p === 'quitar') {
    if (/^todo/i.test(partes[0] || '')) {
      const n = propios(login).length;
      config.mensajes = config.mensajes.filter((m) => m.autor !== login); save();
      return n ? `🗑 Borrados tus ${n} mensajes.` : 'No tenías mensajes propios.';
    }
    const n = parseInt(partes[0], 10), m = propios(login)[n - 1];
    if (!m) return 'Así: bot borrar 1 (mira el número con "bot mis mensajes") o bot borrar todo';
    config.mensajes = config.mensajes.filter((x) => x !== m); save();
    return `🗑 Borrado tu mensaje #${n}.`;
  }
  if (p === 'ayuda' || p === 'help' || p === 'comandos') return AYUDA;
  return null; // "bot …" cualquiera (ej. "bot que buen stream"): no es un comando
}

// Pueden usar el bot: tú, los que agregues a mano en el panel y cualquier sub de nivel 2 o 3 (se consulta a Twitch).
function alChat(e, ctx) {
  if (!e) return;
  const texto = String(e.message?.text || '').trim();
  const login = String(e.chatter_user_login || '').toLowerCase();
  const esDueno = esDuenoDe(e);
  if (esDueno || config.quienes.includes(login)) return procesar(e, ctx, true);
  const esDelBot = ACTIVAR.test(texto) || DESACTIVAR.test(texto) || COMANDO.test(texto);
  if (!esDelBot || !ctx?.nivelSub) return procesar(e, ctx, false);
  ctx.nivelSub(e.chatter_user_id, ACTIVAR.test(texto)).then((nivel) => { // "activar bot" siempre pregunta a Twitch en el momento
    if (nivel >= 2) {
      const nuevo = !config.porSub[login];
      config.porSub[login] = { id: e.chatter_user_id, nombre: e.chatter_user_name || login, nivel, visto: Date.now() };
      delete rechazados[login];
      if (nuevo) { console.log(`[Automensajes] ${e.chatter_user_name || login} puede usar el bot: es sub de nivel ${nivel}`); save(); }
      return procesar(e, ctx, true);
    }
    if (config.porSub[login]) quitarSub(login, 'ya no es sub de nivel 2 o 3');
    if (ACTIVAR.test(texto)) rechazados[login] = { id: e.chatter_user_id, nombre: e.chatter_user_name || login, at: Date.now() };
    if (ACTIVAR.test(texto) && ctx.puedeChat?.()) Promise.resolve(ctx.enviar(`@${e.chatter_user_name || login} El bot de mensajes es para subs de nivel 2 y 3 🤖`, e.message_id, null)).catch(() => {});
    procesar(e, ctx, false);
  }).catch((err) => console.error('[Automensajes] No se pudo consultar el nivel de sub:', err.message));
}
function quitarSub(login, motivoTxt) {
  const d = config.porSub[login];
  delete config.porSub[login]; delete config.activos[login];
  config.mensajes = config.mensajes.filter((m) => m.autor !== login || config.quienes.includes(login));
  console.log(`[Automensajes] 💤 Bot de ${d?.nombre || login} apagado: ${motivoTxt}`);
  save();
}
// Quienes pidieron el bot sin ser sub de nivel 2/3 (última hora): el botón "Actualizar" los vuelve a revisar
const rechazados = {};
// Botón "🔄 Actualizar subs" del panel: pregunta a Twitch YA el nivel de todos (sin esperar los 30 min).
// Si alguien que pidió el bot ya es sub de nivel 2/3, se le activa (o se le pide vincular la cuenta).
async function actualizarSubs(ctx) {
  if (!ctx?.nivelSub) throw new Error('Twitch no está conectado');
  ultimaRevision = Date.now();
  const res = { revisados: 0, activados: [], quitados: [], sinVincular: [], siguenSinNivel: [] };
  const avisar = (txt, como) => Promise.resolve(ctx.enviar?.(txt, null, como || null)).catch(() => {});
  for (const [login, d] of Object.entries(config.porSub)) {
    if (config.quienes.includes(login)) continue;
    res.revisados++;
    const nivel = await ctx.nivelSub(d.id, true);
    if (nivel >= 2) { d.nivel = nivel; d.visto = Date.now(); } else { quitarSub(login, 'su sub venció o ya no es de nivel 2 o 3'); res.quitados.push(d.nombre); }
  }
  for (const [login, r] of Object.entries(rechazados)) {
    if (Date.now() - r.at > 60 * 60000) { delete rechazados[login]; continue; }
    res.revisados++;
    const nivel = await ctx.nivelSub(r.id, true);
    if (nivel < 2) { res.siguenSinNivel.push(r.nombre); continue; }
    delete rechazados[login];
    config.porSub[login] = { id: r.id, nombre: r.nombre, nivel, visto: Date.now() };
    if (ctx.tieneCuenta?.(login)) {
      activar(login, r.nombre); res.activados.push(r.nombre);
      console.log(`[Automensajes] 🤖 Bot activado para ${r.nombre}: ya es sub de nivel ${nivel} (botón Actualizar)`);
      avisar(`🤖 Ya eres sub de nivel ${nivel}: tu bot quedó activado.${propios(login).length ? '' : ' Elige tu mensaje con: bot mensaje <texto>'}`, login);
    } else {
      res.sinVincular.push(r.nombre);
      if (ctx.puedeChat?.()) avisar(`@${r.nombre} Ya eres sub de nivel ${nivel} 🎉 Escribe "activar bot" para vincular tu cuenta y activarlo.`);
    }
  }
  save();
  return res;
}
// Cada 30 min se vuelve a mirar el nivel de los subs con el bot activo: si venció o bajó a nivel 1, se apaga
let ultimaRevision = 0;
async function revisarSubs(ctx) {
  if (!ctx?.nivelSub || Date.now() - ultimaRevision < 30 * 60000) return;
  ultimaRevision = Date.now();
  for (const [login, d] of Object.entries(config.porSub)) {
    if (config.quienes.includes(login)) { delete config.porSub[login]; continue; }
    try {
      const nivel = await ctx.nivelSub(d.id);
      if (nivel >= 2) { d.nivel = nivel; d.visto = Date.now(); } else quitarSub(login, 'su sub venció o ya no es de nivel 2 o 3');
    } catch (err) { console.error('[Automensajes] No se pudo revisar el sub de', login, '-', err.message); }
  }
}
// Quienes escribieron "activar bot" sin tener la cuenta vinculada: al vincularla, su bot se activa solo
const pendientes = {};
function alVincular(login, nombre, ctx) {
  const p = pendientes[login];
  delete pendientes[login];
  if (!p || Date.now() - p.at > 60 * 60000 || !esPersona(login)) return;
  activar(login, nombre || p.nombre);
  console.log(`[Automensajes] 🤖 Bot activado por ${nombre || p.nombre} (acaba de vincular su cuenta)`);
  const sufijo = config.soloEnVivo && !ctx?.live ? ' (cuando empiece el stream)' : '';
  Promise.resolve(ctx?.enviar?.(`🔗 Cuenta vinculada · 🤖 Bot activado: un mensaje cada ${config.cadaMin} minutos${sufijo}.${propios(login).length ? '' : ' Elige el tuyo con: bot mensaje <texto>'}`, null, login)).catch(() => {});
}
function procesar(e, ctx, puede) {
  const texto = String(e.message?.text || '').trim();
  const login = String(e.chatter_user_login || '').toLowerCase();
  const esDueno = esDuenoDe(e);
  const clave = esDueno ? DUENO : login;
  const quien = e.chatter_user_name || login;
  const conSuCuenta = !esDueno && !!ctx?.tieneCuenta?.(login);
  // las respuestas salen con la cuenta de esa persona si la vinculó; si no, con la del canal diciendo su nombre
  const responder = (txt, conNombre = true) => {
    if (!conSuCuenta && !ctx?.puedeChat?.()) return;
    Promise.resolve(ctx.enviar(conSuCuenta || esDueno || !conNombre ? txt : `@${quien} ${txt}`, e.message_id, conSuCuenta ? login : null)).catch(() => {});
  };

  // Vincular la cuenta es obligatorio (menos para ti): sin eso el bot no se activa ni guarda mensajes
  if (puede && !esDueno && !conSuCuenta && (ACTIVAR.test(texto) || COMANDO.test(texto))) {
    const ayuda = (texto.match(COMANDO)?.[1] || '').trim().toLowerCase();
    if (['ayuda', 'help', 'comandos'].includes(ayuda)) { responder(AYUDA); return; }
    if (!ctx?.vincular) return;
    pendientes[login] = { nombre: quien, at: Date.now() };
    ctx.vincular(login).then((v) => {
      if (v?.codigo) responder(`🔗 Para usar el bot vincula tu cuenta: entra a ${String(v.url || 'https://www.twitch.tv/activate').replace(/^https?:\/\/(www\.)?/, '')} con TU cuenta de Twitch y escribe el código ${v.codigo} (vence en ${Math.max(1, Math.round((v.venceEnSeg || 1800) / 60))} min). Cuando lo vincules, tu bot se activa solo.`);
      else if (v?.vinculada) procesar(e, ctx, puede);
    }).catch((err) => { console.error('[Automensajes] No se pudo pedir el código para vincular a', quien, '-', err.message); responder('No pude generar el código para vincular tu cuenta, prueba de nuevo en un rato.'); });
    console.log(`[Automensajes] 🔗 ${quien} quiere usar el bot: se le pidió vincular su cuenta`);
    return;
  }
  if (puede && (ACTIVAR.test(texto) || DESACTIVAR.test(texto))) {
    const prender = ACTIVAR.test(texto);
    const todos = esDueno && !prender && /\btodos?\b/i.test(texto);
    const yaEstaba = !!config.activos[clave] === prender && !todos;
    if (prender) activar(clave, esDueno ? '' : quien); else desactivar(todos ? '*' : clave);
    const mios = esDueno ? 0 : propios(login).length;
    console.log(`[Automensajes] ${prender ? '🤖 Bot activado' : '💤 Bot desactivado'} por ${quien}${todos ? ' (para todos)' : ''} desde el chat${prender && !esDueno ? ' · salen con su cuenta' : ''}`);
    const sufijo = config.soloEnVivo && !ctx?.live ? ' (cuando empiece el stream)' : '';
    const aviso = todos ? '💤 Bot desactivado para todos.'
      : prender ? `${yaEstaba ? '🤖 Tu bot ya estaba activado' : '🤖 Bot activado'}: un mensaje cada ${config.cadaMin} minutos${sufijo}.${!esDueno && !mios ? ' Elige el tuyo con: bot mensaje <texto>' : ''}`
      : yaEstaba ? '💤 Tu bot ya estaba desactivado.' : '💤 Bot desactivado.';
    responder(aviso);
    return;
  }
  const c = puede && texto.match(COMANDO);
  const r = c ? comando(clave, quien, c[1]) : null;
  if (r) { responder(r); return; }
  if (!esDueno) lineasChat++;
}

function enviarAhora(id, ctx) {
  const m = config.mensajes.find((x) => x.id === id);
  if (!m) throw new Error('No encuentro ese mensaje (¿lo guardaste?)');
  return enviar(m, ctx, true);
}

// Para el panel: la config sin cambios + "on" (tu bot) y la lista de activos
function publicConfig() {
  return { ...config, on: !!config.activos[DUENO] };
}
function estado(ctx) {
  const mot = motivo(ctx), sig = siguienteMensaje();
  return {
    config: publicConfig(), motivo: mot, activo: mot === 'activo',
    activos: Object.entries(config.activos).map(([login, a]) => ({ login, nombre: login === DUENO ? 'Tú' : a.nombre || login, porSub: !config.quienes.includes(login) && config.porSub[login] ? config.porSub[login].nivel : 0, cuentaPropia: login !== DUENO && !!ctx.tieneCuenta?.(login), propios: propios(login).length })),
    faltanLineas: Math.max(0, config.minChat - lineasChat),
    proximoEnSeg: mot === 'activo' ? Math.max(0, Math.round((ultimoEnvio + config.cadaMin * 60000 - Date.now()) / 1000)) : null,
    proximoId: sig ? sig.id : null,
    enRotacion: enRotacion().map((m) => m.id),
  };
}

// Personas que pueden usar el bot (el nombre ya viene verificado con Twitch desde el servidor)
function agregarQuien(login, nombre) {
  login = normalizar(login);
  if (!esLogin(login)) throw new Error('Ese no es un nombre de Twitch válido (solo letras, números y _, de 3 a 25)');
  if (!config.quienes.includes(login)) config.quienes.push(login);
  config.nombres = { ...(config.nombres || {}), [login]: String(nombre || login).slice(0, 25) };
  save();
  return publicConfig();
}
function quitarQuien(login) {
  login = normalizar(login);
  config.quienes = config.quienes.filter((u) => u !== login);
  if (config.nombres) delete config.nombres[login];
  delete config.activos[login];
  config.mensajes = config.mensajes.filter((m) => m.autor !== login); // sus mensajes se van con esa persona
  for (const m of config.mensajes) if (m.como === login) m.como = '';
  save();
  return publicConfig();
}

module.exports = { actualizarSubs, alVincular, agregarQuien, quitarQuien, normalizar, esLogin, setConfig, tick, alChat, enviarAhora, estado, save, getConfig: publicConfig };
