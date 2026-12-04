// Moderación automática del chat (apagada hasta que la prendas en el panel).
//  • Diccionario de palabras prohibidas (viene uno armado; se puede editar, agregar o quitar).
//  • Al detectar una: borra el mensaje y avisa. Si la misma persona reincide, timeout corto.
//  • Opcionales: links (con lista de sitios permitidos) y mensajes en MAYÚSCULAS.
//  • Nunca toca al dueño del canal; mods y VIPs quedan afuera salvo que lo cambies.
// Un mensaje borrado no sigue camino: no llega al multichat, al sorteo, a los créditos ni a los comandos.
// Se guarda en data/moderacion.json
const { cargar, crearGuardado } = require('./guardado');
const { insignias, esDueno, esMod, esSub } = require('./insignias');

// "*" al final = cualquier terminación (pelotud* → pelotudo, pelotuda, pelotudos…). Sin "*", la palabra exacta.
const PALABRAS_BASE = [
  // insultos fuertes
  'hijo de puta', 'hija de puta', 'hdp', 'hdmp', 'la concha de tu madre', 'concha de tu madre', 'concha de la lora', 'ctm', 'cdtm', 'conchudo*', 'conchuda*',
  'pelotud*', 'forro', 'forros', 'forra', 'sorete*', 'mogolic*', 'retrasado mental', 'subnormal*', 'imbecil*', 'malparid*', 'gonorrea', 'hijueputa', 'chupala', 'chupame la', 'chupamela',
  'andate a la mierda', 'vete a la mierda', 'puta madre', 'putita', 'trolita', 'zorra', 'zorras', 'perra de mierda',
  // discriminación
  'maricon*', 'marica', 'trolo', 'trolos', 'puto de mierda', 'travelo*', 'sudaca*', 'negro de mierda', 'negra de mierda', 'villero de mierda', 'judio de mierda', 'mongolo*',
  // amenazas y odio
  'matate', 'suicidate', 'te voy a matar', 'te voy a violar', 'ojala te mueras', 'muerete', 'kys', 'kill yourself',
  // inglés
  'nigger*', 'nigga*', 'faggot*', 'fag', 'retard', 'retarded', 'tranny*', 'cunt*', 'whore*', 'slut*', 'chink*', 'spic',
];

const DEFAULTS = {
  on: false,
  palabras: PALABRAS_BASE,
  aviso: '@{usuario} ese lenguaje no está permitido en este chat 🙏',
  avisar: true,
  reincidencias: 2,  // después de 2 avisos (en la ventana), la siguiente es timeout
  ventanaMin: 10,
  timeoutSeg: 120,
  exentos: { mods: true, vips: true, subs: false },
  links: { on: false, permitidos: ['clips.twitch.tv', 'twitch.tv', 'youtube.com', 'youtu.be'], aviso: '@{usuario} los links no están permitidos 🙏' },
  mayusculas: { on: false, minLetras: 15, porcentaje: 75, aviso: '@{usuario} sin tantas MAYÚSCULAS por favor 🙏' },
};

// ---------- Texto normalizado ----------
// Minúsculas, sin acentos y "leet" (h1j0 → hijo). Los @ $ ! cuentan como letra solo dentro de una palabra
// (p@to → pato), así un "ctm!" sigue siendo "ctm". Todo lo que no es letra pasa a ser un espacio.
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };
const base = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[0-9]/g, (c) => LEET[c] || ' ')
  .replace(/([a-zñ])([@$!]+)(?=[a-zñ])/g, (_, a, s) => a + [...s].map((c) => LEET[c]).join(''));
const palabras = (t) => ' ' + t.replace(/[^a-zñ*]+/g, ' ').trim() + ' ';
// Variantes de un mensaje: tal cual, y con las letras estiradas (3 o más) llevadas a 1 y a 2 (puuuto → puto).
// Las letras dobles normales se respetan: "foro" no es "forro".
function variantes(texto) {
  const b = palabras(base(texto)).replace(/\*/g, '');
  return [...new Set([b, b.replace(/([a-zñ])\1{2,}/g, '$1'), b.replace(/([a-zñ])\1{2,}/g, '$1$1')])];
}
// Quita los links de un texto (lo usa también el texto a voz)
const DOMINIO = /\b(?:https?:\/\/)?((?:[a-z0-9-]+\.)+(?:com|net|org|tv|gg|io|ly|me|co|ar|es|mx|cl|uy|xyz|ru|info|link|app|site|online|store|shop|live|ws|to|cc))(?:\/\S*)?/gi;
const quitarLinks = (t, reemplazo = ' link ') => String(t || '').replace(/https?:\/\/\S+/gi, reemplazo).replace(DOMINIO, reemplazo);

function crearModeracion({ twitch } = {}) {
  const config = cargar('moderacion.json', DEFAULTS);
  const { saveNow } = crearGuardado('moderacion.json', () => config);
  const registro = [];       // últimas acciones (solo en memoria)
  const faltas = new Map();  // login → [momentos]

  // ---------- Diccionario ----------
  let patrones = [];
  function compilar() {
    patrones = [...new Set(config.palabras.map((p) => String(p).trim()).filter(Boolean))].map((p) => {
      const ws = palabras(base(p)).trim().split(' ').filter((w) => w.replace(/\*/g, ''));
      if (!ws.length) return null; // "*" solo o vacío: no se usa (taparía todos los mensajes)
      const re = ws.map((w) => (/\*$/.test(w) ? w.replace(/\*/g, '') + '[a-zñ]*' : w.replace(/\*/g, ''))).join(' ');
      return { palabra: p, re: new RegExp(` ${re} `), exacta: new RegExp(`^${re}$`) };
    }).filter(Boolean);
  }
  compilar();
  const palabraProhibida = (texto) => {
    const vs = variantes(texto);
    const p = patrones.find((x) => vs.some((v) => x.re.test(v)));
    return p ? p.palabra : null;
  };
  // Para la voz: tapa con "…" las palabras (o frases) prohibidas de un texto
  function censurar(texto) {
    const pal = String(texto || '').split(/\s+/).filter(Boolean), out = pal.slice();
    const exacta = (t) => variantes(t).some((v) => { const n = v.trim(); return !!n && patrones.some((x) => x.exacta.test(n)); });
    for (let i = 0; i < pal.length; i++) {
      for (let n = 1; n <= Math.min(6, pal.length - i); n++) {
        if (exacta(pal.slice(i, i + n).join(' '))) { for (let k = i; k < i + n; k++) out[k] = null; break; }
      }
    }
    return out.map((w) => (w === null ? '…' : w)).join(' ').replace(/(…\s*)+/g, '… ').trim();
  }
  function linkProhibido(texto) {
    for (const m of String(texto || '').matchAll(DOMINIO)) {
      const host = m[1].toLowerCase().replace(/^www\./, '');
      if (!config.links.permitidos.some((ok) => host === ok || host.endsWith('.' + ok))) return host;
    }
    return null;
  }
  function muchasMayusculas(texto) {
    const letras = String(texto || '').replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g, '');
    if (letras.length < config.mayusculas.minLetras) return false;
    return (letras.replace(/[^A-ZÁÉÍÓÚÑ]/g, '').length / letras.length) * 100 >= config.mayusculas.porcentaje;
  }
  // Qué regla rompe un mensaje (o null)
  function revisar(texto) {
    const p = palabraProhibida(texto);
    if (p) return { motivo: 'palabra', detalle: p, aviso: config.aviso };
    if (config.links.on) { const l = linkProhibido(texto); if (l) return { motivo: 'link', detalle: l, aviso: config.links.aviso }; }
    if (config.mayusculas.on && muchasMayusculas(texto)) return { motivo: 'mayusculas', detalle: '', aviso: config.mayusculas.aviso };
    return null;
  }

  // ---------- Chat ----------
  function exento(e) {
    if (esDueno(e)) return true;
    const b = insignias(e);
    return (config.exentos.mods && esMod(b)) || (config.exentos.vips && b.has('vip')) || (config.exentos.subs && esSub(b));
  }
  // Devuelve true si el mensaje se borra (para que no siga a los demás módulos). Borrar o dar timeout corre aparte.
  function alChat(e) {
    if (!config.on || !e || exento(e)) return false;
    const r = revisar(e.message?.text);
    if (!r) return false;
    // Sin permiso de moderar (falta reconectar Twitch) no se puede borrar: se anota y el mensaje sigue su camino
    if (!twitch.tienePermiso('moderator:manage:chat_messages') || !twitch.tienePermiso('moderator:manage:banned_users')) {
      registro.unshift({ at: Date.now(), quien: e.chatter_user_name || e.chatter_user_login, motivo: r.motivo, detalle: r.detalle, texto: String(e.message?.text || '').slice(0, 200), accion: 'sin borrar', ok: false, error: 'Falta el permiso de moderar: reconecta Twitch' });
      registro.length = Math.min(registro.length, 50);
      return false;
    }
    const login = String(e.chatter_user_login || '').toLowerCase(), quien = e.chatter_user_name || login;
    const ahora = Date.now(), ventana = config.ventanaMin * 60000;
    const lista = (faltas.get(login) || []).filter((t) => ahora - t < ventana);
    lista.push(ahora); faltas.set(login, lista);
    for (const [k, v] of faltas) if (!v.some((t) => ahora - t < ventana)) faltas.delete(k); // no crece para siempre
    const timeout = lista.length > config.reincidencias;
    const accion = { at: ahora, quien, motivo: r.motivo, detalle: r.detalle, texto: String(e.message?.text || '').slice(0, 200), accion: timeout ? `timeout ${config.timeoutSeg}s` : 'borrado', ok: true };
    registro.unshift(accion); registro.length = Math.min(registro.length, 50);
    (async () => {
      try {
        if (timeout) await twitch.timeout(e.chatter_user_id, config.timeoutSeg, `Moderación automática: ${r.motivo}`);
        else await twitch.borrarMensaje(e.message_id);
        console.log(`[Moderación] ${timeout ? '⏳ Timeout' : '🧹 Mensaje borrado'} · ${quien} (${r.motivo}${r.detalle ? ': ' + r.detalle : ''})`);
        if (!timeout && config.avisar && twitch.chatOk) await twitch.sendChat(String(r.aviso || '').replace(/\{usuario\}/g, quien));
      } catch (err) {
        accion.ok = false; accion.error = err.message;
        console.error(`[Moderación] No se pudo ${timeout ? 'dar timeout a' : 'borrar el mensaje de'} ${quien}: ${err.message}${/40[13]/.test(err.message) ? ' · Reconecta Twitch para darle permiso de moderar' : ''}`);
      }
    })();
    return true;
  }

  // ---------- Panel ----------
  function setConfig(b = {}) {
    if (Array.isArray(b.agregar)) {
      const nuevas = b.agregar.map((x) => String(x).trim().toLowerCase()).filter((x) => x && x.length <= 60);
      if (nuevas.some((x) => !palabras(base(x)).replace(/[\s*]/g, ''))) throw new Error('Cada palabra tiene que tener al menos una letra (un "*" solo taparía todos los mensajes)');
      config.palabras = [...new Set([...config.palabras, ...nuevas])].slice(0, 2000);
    }
    if (Array.isArray(b.quitar)) { const q = new Set(b.quitar.map(String)); config.palabras = config.palabras.filter((p) => !q.has(p)); }
    if (b.restaurar) config.palabras = [...PALABRAS_BASE];
    if ('on' in b) config.on = !!b.on;
    if ('avisar' in b) config.avisar = !!b.avisar;
    if (typeof b.aviso === 'string') config.aviso = b.aviso.slice(0, 300);
    if ('reincidencias' in b) config.reincidencias = Math.max(0, Math.min(20, Math.round(Number(b.reincidencias)) || 0));
    if ('ventanaMin' in b) config.ventanaMin = Math.max(1, Math.min(1440, Math.round(Number(b.ventanaMin)) || 10));
    if ('timeoutSeg' in b) config.timeoutSeg = Math.max(1, Math.min(1209600, Math.round(Number(b.timeoutSeg)) || 120));
    if (b.exentos) for (const k of ['mods', 'vips', 'subs']) if (k in b.exentos) config.exentos[k] = !!b.exentos[k];
    if (b.links) {
      if ('on' in b.links) config.links.on = !!b.links.on;
      if (Array.isArray(b.links.permitidos)) config.links.permitidos = [...new Set(b.links.permitidos.map((x) => String(x).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '')).filter(Boolean))].slice(0, 100);
      if (typeof b.links.aviso === 'string') config.links.aviso = b.links.aviso.slice(0, 300);
    }
    if (b.mayusculas) {
      if ('on' in b.mayusculas) config.mayusculas.on = !!b.mayusculas.on;
      if ('minLetras' in b.mayusculas) config.mayusculas.minLetras = Math.max(3, Math.min(200, Math.round(Number(b.mayusculas.minLetras)) || 15));
      if ('porcentaje' in b.mayusculas) config.mayusculas.porcentaje = Math.max(30, Math.min(100, Math.round(Number(b.mayusculas.porcentaje)) || 75));
      if (typeof b.mayusculas.aviso === 'string') config.mayusculas.aviso = b.mayusculas.aviso.slice(0, 300);
    }
    compilar();
    saveNow();
    return getConfig();
  }
  const getConfig = () => ({ ...JSON.parse(JSON.stringify(config)), base: PALABRAS_BASE.length });

  function rutas(app, ruta) {
    app.get('/api/moderacion', (req, res) => res.json({ config: getConfig(), registro: registro.slice(0, 50), permiso: twitch.tienePermiso('moderator:manage:chat_messages') && twitch.tienePermiso('moderator:manage:banned_users') }));
    app.post('/api/moderacion/config', ruta((req) => setConfig(req.body)));
    app.post('/api/moderacion/probar', ruta((req) => revisar(req.body.texto)));
  }

  return { nombre: 'Moderación', filtrarChat: alChat, revisar, censurar, setConfig, getConfig, saveNow, rutas };
}

module.exports = { crearModeracion, quitarLinks, PALABRAS_BASE };
