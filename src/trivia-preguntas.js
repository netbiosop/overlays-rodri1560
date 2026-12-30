// Trivia: las preguntas y las reglas que no dependen del juego en curso (se prueban sin relojes).
// Los bancos están en trivia/*.json. Cada pregunta: { id, categoria, dificultad, pregunta, respuesta, tambien_vale,
// incorrectas, modo }. "incorrectas" y modo "opciones" quedan para un futuro modo de alternativas: hoy solo salen
// las de modo "ambos", que sirven para escribir la respuesta.
const fs = require('fs');
const path = require('path');

const BANCOS = { videojuegos: 'Videojuegos', 'cultura-general': 'Cultura general' };

// Sin tildes (la ñ cuenta como n), sin mayúsculas, sin signos ni espacios de más
function normal(t) {
  return String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
// La respuesta tiene que ser la correcta: "reina" vale para "Reina", "la reina" no
const coincide = (texto, p) => { const t = normal(texto); return !!t && [p.respuesta, ...p.tambien_vale].some((r) => normal(r) === t); };

// La pista: un guion por cada letra o número. Nivel 1 destapa la primera letra de cada palabra larga (3 o más),
// nivel 2 además una de cada tres. Nunca más de un tercio del total: en "3" o "Fe" no destapa nada.
function pista(resp, nivel) {
  const es = (c) => /[\p{L}\p{N}]/u.test(c), chars = [...String(resp)];
  const tope = Math.floor(chars.filter(es).length / 3);
  const iniciales = [], otras = [];
  let largo = 0, i = 0;
  for (let k = chars.length - 1; k >= 0; k--) { // de atrás para adelante, para saber el largo de cada palabra
    if (!es(chars[k])) { largo = 0; continue; }
    largo++;
    if ((k === 0 || !es(chars[k - 1])) && largo >= 3) iniciales.unshift(k);
  }
  for (let k = 1; k < chars.length; k++) if (es(chars[k]) && es(chars[k - 1]) && ++i % 3 === 0) otras.push(k);
  const ver = new Set([...(nivel >= 1 ? iniciales : []), ...(nivel >= 2 ? otras : [])].slice(0, tope)); // primero las iniciales
  return chars.map((c, k) => (!es(c) || ver.has(k) ? c : '_')).join('');
}

function cargarBancos(carpeta = path.join(__dirname, '..', 'trivia')) {
  const bancos = {};
  for (const id of Object.keys(BANCOS)) {
    try {
      const b = JSON.parse(fs.readFileSync(path.join(carpeta, id + '.json'), 'utf8'));
      bancos[id] = b.preguntas.filter((p) => p.modo === 'ambos');
    } catch (err) { console.error(`[Trivia] No se pudo leer el banco ${id}:`, err.message); bancos[id] = []; }
  }
  const porId = new Map(Object.values(bancos).flat().map((p) => [p.id, p]));
  const categorias = {};
  for (const [b, lista] of Object.entries(bancos)) for (const p of lista) (categorias[p.categoria] ||= { banco: b, total: 0 }).total++;
  return { bancos, porId, categorias };
}

module.exports = { BANCOS, normal, coincide, pista, cargarBancos };
