// 🎨 Paleta de colores de los overlays: colores, letras y tamaño de letra, en general y para cada overlay.
// Lo que no se cambia queda como viene de fábrica (cada overlay con sus colores de siempre).
// Los overlays la leen con /api/paleta y la aplican en vivo (latido.js) cuando llega el aviso "paleta".
// Se guarda en data/paleta.json. Los temas de temporada (Navidad, Año Nuevo) se ponen por encima mientras estén prendidos.
const { cargar, crearGuardado } = require('./guardado');

// Lo que se puede cambiar: colores (#rrggbb), letras (de esta lista) y escala del texto (en %)
const COLORES = ['principal', 'claro', 'oscuro', 'texto', 'oro', 'plata'];
const LETRAS = ['Bebas Neue', 'Barlow Condensed', 'Oswald', 'Anton', 'Teko', 'Russo One', 'Montserrat', 'Poppins', 'Inter', 'Roboto Condensed', 'Rajdhani', 'Orbitron', 'Press Start 2P', 'Luckiest Guy'];
const ESCALA = { min: 70, max: 140 };
// Overlays que se pueden personalizar uno por uno (la lluvia de latas y la meta de la lata son dibujos sin colores para cambiar)
const OVERLAYS = {
  '/overlay': 'Reloj', '/metas': 'Metas del mes', '/podio': 'Podio del mes', '/top-general': 'Top General', '/reyes': 'Reyes del mes pasado',
  '/codigo-tarjeta': 'Tarjeta "Apoya a un creador"', '/codigo-cinta': 'Cinta de noticias', '/hype': 'Camión del hype', '/voz': 'Voz',
  '/musica': 'Sonando ahora', '/ruleta': 'Ruleta del sorteo', '/creditos': 'Créditos', '/cuenta-regresiva': 'Cuenta regresiva', '/trivia': 'Trivia',
};
// Cómo viene cada overlay de fábrica: el color que más usa para cada cosa (el panel lo muestra y lo copia al marcar "Cambiar").
// Solo están los colores que ese overlay usa. La prueba revisa que cada uno siga siendo el respaldo en el CSS del overlay.
// Rodri1560: rojo de la lata, crema en el lugar de la plata
const MARCA = { principal: '#e31b23', claro: '#ff4d55', oscuro: '#a60f15', texto: '#ffffff', oro: '#ffc83a', plata: '#f3e6cc' };
const FABRICA = {
  '/overlay': { principal: '#e31b23', texto: '#ffffff' },
  '/metas': { ...MARCA, plata: '#e4e7ec' }, '/podio': { ...MARCA, plata: '#e4e7ec' }, '/top-general': MARCA,
  '/reyes': { ...MARCA, plata: '#e4e7ec' }, '/codigo-tarjeta': { ...MARCA, plata: '#d6d9df' }, '/codigo-cinta': { ...MARCA, plata: '#d6d9df' },
  '/hype': { ...MARCA, principal: '#ff2a36', oscuro: '#7a0a10', oro: '#ffd23a', plata: '#cfd3da' },
  '/trivia': { ...MARCA, plata: '#e9e1d3' },
  '/voz': { principal: '#e31b23', texto: '#ffffff', plata: '#f3e6cc' },
  '/musica': { principal: '#e31b23', claro: '#ff4d55', texto: '#ffffff', plata: '#f3e6cc' },
  '/ruleta': { claro: '#ff4d55', oscuro: '#a60f15', texto: '#ffffff', plata: '#f3e6cc' },
  '/creditos': { claro: '#ff4d55', texto: '#ffffff', plata: '#f3e6cc' },
  '/cuenta-regresiva': { principal: '#ffd23f', claro: '#ffe27a', oscuro: '#d99a0b', texto: '#ffffff', plata: '#e9d9a6' },
};
const esOverlay = (k) => Object.hasOwn(OVERLAYS, k);

// Deja solo lo válido de un grupo de ajustes; lo vacío o desconocido = "igual que el general / de fábrica"
function limpiar(g) {
  const out = {};
  if (!g || typeof g !== 'object') return out;
  for (const c of COLORES) if (typeof g[c] === 'string' && /^#[0-9a-f]{6}$/i.test(g[c])) out[c] = g[c].toLowerCase();
  for (const l of ['letra_titulo', 'letra_texto']) if (LETRAS.includes(g[l])) out[l] = g[l];
  const e = Math.round(Number(g.escala));
  if (e >= ESCALA.min && e <= ESCALA.max && e !== 100) out.escala = e;
  return out;
}

function crearPaleta({ broadcast }) {
  const st = cargar('paleta.json', { general: {}, overlays: {} });
  st.general = limpiar(st.general);
  if (!st.overlays || typeof st.overlays !== 'object' || Array.isArray(st.overlays)) st.overlays = {}; // archivo dañado
  for (const k of Object.keys(st.overlays)) { if (esOverlay(k)) st.overlays[k] = limpiar(st.overlays[k]); else delete st.overlays[k]; }
  const { save, saveNow } = crearGuardado('paleta.json', () => st);

  const datos = () => ({ general: st.general, overlays: st.overlays });
  // general: { ... } y/o overlays: { '/metas': { ... } }: reemplaza lo que se mande; null o {} = volver a lo de antes
  function guardar(b) {
    if (!b || typeof b !== 'object') throw new Error('Faltan datos');
    const cambios = Object.entries(b.overlays && typeof b.overlays === 'object' ? b.overlays : {});
    const malo = cambios.find(([k]) => !esOverlay(k));
    if (malo) throw new Error('Overlay desconocido: ' + malo[0]); // antes de tocar nada
    if ('general' in b) st.general = limpiar(b.general);
    for (const [k, v] of cambios) {
      const g = limpiar(v);
      if (Object.keys(g).length) st.overlays[k] = g; else delete st.overlays[k];
    }
    save();
    broadcast('paleta', datos());
    return datos();
  }
  function rutas(app, ruta) {
    app.get('/api/paleta', (req, res) => res.json({ ...datos(), opciones: { colores: COLORES, letras: LETRAS, escala: ESCALA, overlays: OVERLAYS, fabrica: FABRICA } }));
    app.post('/api/paleta/guardar', ruta((req) => guardar(req.body))); // otra ruta: /api/paleta es abierta (la leen los overlays)
  }
  return { nombre: 'Paleta', saveNow, rutas };
}

module.exports = { crearPaleta, limpiar, COLORES, LETRAS, OVERLAYS, FABRICA };
