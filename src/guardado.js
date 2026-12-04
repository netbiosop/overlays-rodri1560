// Guardar y leer los archivos .json de data/ igual en todos los módulos.
//   cargar('voz.json', DEFAULTS)  → lo guardado mezclado con los valores por defecto (un nivel de profundidad:
//                                   si agregas un ajuste nuevo dentro de un grupo, toma el valor por defecto)
//   crearGuardado('voz.json', () => datos, { demoraMs }) → { save, saveNow }
//     save()    guarda ya, o con demoraMs junta varios cambios seguidos, pero nunca espera más de maxEsperaMs
//     saveNow() guarda ya (al cerrar el reloj)
// Se escribe en un .tmp y se renombra: si se corta la luz a la mitad, el archivo anterior queda entero.
const fs = require('fs');
const path = require('path');

const carpeta = () => process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const esObjeto = (x) => x && typeof x === 'object' && !Array.isArray(x);
const copia = (x) => JSON.parse(JSON.stringify(x));

function cargar(nombre, defaults) {
  const base = copia(defaults);
  let guardado = {};
  try { guardado = JSON.parse(fs.readFileSync(path.join(carpeta(), nombre), 'utf8')); }
  catch (err) { if (err.code !== 'ENOENT') console.error(`[Datos] No se pudo leer ${nombre}:`, err.message); }
  if (!esObjeto(guardado)) return base;
  for (const [k, v] of Object.entries(guardado)) base[k] = esObjeto(base[k]) && esObjeto(v) ? { ...base[k], ...v } : v;
  return base;
}

function crearGuardado(nombre, datos, { demoraMs = 0, maxEsperaMs = 10000 } = {}) {
  let timer = null, desde = 0;
  function saveNow() {
    clearTimeout(timer); timer = null; desde = 0;
    const archivo = path.join(carpeta(), nombre);
    try {
      fs.mkdirSync(carpeta(), { recursive: true });
      fs.writeFileSync(archivo + '.tmp', JSON.stringify(datos(), null, 2));
      fs.renameSync(archivo + '.tmp', archivo);
    } catch (err) { console.error(`[Datos] No se pudo guardar ${nombre}:`, err.message); }
  }
  function save() {
    if (!demoraMs) return saveNow();
    if (!desde) desde = Date.now();
    clearTimeout(timer);
    timer = setTimeout(saveNow, Math.max(0, Math.min(demoraMs, maxEsperaMs - (Date.now() - desde))));
  }
  return { save, saveNow };
}

module.exports = { cargar, crearGuardado };
