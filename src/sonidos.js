// La carpeta "sonidos": los sonidos del reloj, las canciones del tren del hype y la de los créditos.
// Lista, guarda lo que subes desde un panel (sin pisar otro archivo) y dice qué formatos sirven.
const fs = require('fs');
const path = require('path');

const DIR = process.env.SONIDOS_DIR || path.join(__dirname, '..', 'sonidos'); // SONIDOS_DIR: para las pruebas
const EXT = { '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4' };
const MAX_BYTES = 40 * 1024 * 1024; // lo mismo que acepta el servidor para un archivo

const extOk = (nombre) => !!EXT[path.extname(String(nombre || '')).toLowerCase()];
const url = (nombre) => '/sonidos/' + encodeURIComponent(nombre);

// Nombre seguro: sin carpetas ni símbolos raros, acentos de Mac juntos (NFC) y la extensión siempre al final
function nombreSeguro(crudo) {
  const limpio = path.basename(String(crudo || 'cancion.mp3')).normalize('NFC').replace(/[^\w.\- ()áéíóúüñÁÉÍÓÚÜÑ]/g, '_');
  const ext = path.extname(limpio).toLowerCase();
  return path.basename(limpio, path.extname(limpio)).slice(0, 76).trim() + ext;
}

function lista() {
  try { return fs.readdirSync(DIR).filter(extOk).map((f) => ({ nombre: f, bytes: fs.statSync(path.join(DIR, f)).size })); } catch { return []; }
}

// Guarda lo subido. Si ya hay un archivo con ese nombre: si es el mismo, se reutiliza; si es otro, se guarda
// como "nombre (2).mp3" (así no se pisa un sonido del reloj como sub.mp3 ni la canción medida del hype).
function guardar(crudo, buffer) {
  const nombre = nombreSeguro(crudo);
  if (!extOk(nombre)) throw new Error('Tiene que ser .mp3, .wav, .ogg o .m4a');
  if (!buffer || buffer.length < 1000) throw new Error('El archivo llegó vacío');
  fs.mkdirSync(DIR, { recursive: true });
  const ext = path.extname(nombre), base = path.basename(nombre, ext);
  for (let i = 1; i < 100; i++) {
    const final = i === 1 ? nombre : `${base} (${i})${ext}`, ruta = path.join(DIR, final);
    if (!fs.existsSync(ruta)) { fs.writeFileSync(ruta, buffer); return { nombre: final, bytes: buffer.length }; }
    if (fs.statSync(ruta).size === buffer.length && fs.readFileSync(ruta).equals(buffer)) return { nombre: final, bytes: buffer.length };
  }
  throw new Error('Hay demasiados archivos con ese nombre');
}

module.exports = { DIR, EXT, MAX_BYTES, extOk, url, nombreSeguro, lista, guardar };
