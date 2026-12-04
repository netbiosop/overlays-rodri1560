// Meta de la lata: la barra con forma de tubo que se llena de cola (overlay /metacola, panel /metacola-panel).
// El total y los ajustes viven aquí (data/metacola.json), así el overlay de OBS y el panel ven lo mismo.
// Cada aporte real que entra al programa (Mercado Pago, PayPal, bits, subs) se suma solo, convertido a la
// moneda de la meta con los valores que pusiste en el panel.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { crearGuardado } = require('./guardado');

const MAX_HISTORIAL = 30;      // "Quitar" y "No era donación" solo alcanzan a los últimos 30 aportes
const MONEDA_META = 'ARS';     // lo que entra en pesos se suma tal cual; lo demás pasa por el dólar

const DEFAULTS = {
  titulo: 'META DEL STREAM',
  textoLata: 'META',
  meta: 100000,
  simbolo: '$',
  valorBit: 12,
  valorSub: { 1: 3000, 2: 6000, 3: 15000 },
  cotizacionUSD: 1200,
  auto: true,           // sumar sola cada donación, bits y sub que entra al programa
  mostrarMonto: false,  // abajo de la barra: monto en vez del %
  monedaMonto: 'ARS',   // 'ARS' | 'USD' | 'ambos'
  durMonto: 2,          // minutos que se ve el monto al pedirlo desde el panel
  durAmbos: 4,
  sonido: true,
  volumen: 0.6,
};

const MONEDAS = new Set(['ARS', 'USD', 'ambos']);
const clone = (o) => JSON.parse(JSON.stringify(o));
const txt = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const num = (v, min, max, def) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };
const redondear = (n) => Math.round(n * 100) / 100;
const fmt = (n) => Number(n).toLocaleString('es-AR');

// Lo que se carga a mano desde el panel, con la misma forma que un aporte real del programa
const DESDE_PANEL = {
  mp: (n) => ({ source: 'mercadopago', amount: n, currency: MONEDA_META }),
  paypal: (n) => ({ source: 'paypal', amount: n, currency: 'USD' }),
  bits: (n) => ({ source: 'bits', amount: n }),
  sub: (n, tier) => ({ source: 'subs', count: n, tier }),
  otro: (n) => ({ source: 'otro', amount: n, currency: MONEDA_META }),
};
const NOMBRES = { mercadopago: 'Mercado Pago', paypal: 'PayPal', bits: 'Bits', subs: 'Sub', otro: 'Aporte' };

function crearMetaCola({ broadcast, toUsd }) {
  const FILE = path.join(process.env.DATA_DIR || path.join(__dirname, '..', 'data'), 'metacola.json');
  let datos = { cfg: clone(DEFAULTS), total: 0, mostrando: null, historial: [] };
  try {
    const j = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    datos = { ...datos, ...j, cfg: { ...clone(DEFAULTS), ...j.cfg, valorSub: { ...DEFAULTS.valorSub, ...j.cfg?.valorSub } } };
    if (!Array.isArray(datos.historial)) datos.historial = [];
  } catch (err) {
    if (err.code !== 'ENOENT') {
      // no se pisa: el archivo dañado queda aparte para recuperarlo de una copia de seguridad
      const aparte = `${FILE}.danado-${Date.now()}`;
      try { fs.renameSync(FILE, aparte); } catch (e) { console.error('[Meta lata] No se pudo apartar el archivo dañado:', e.message); }
      console.error(`[Meta lata] ${FILE} estaba dañado (${err.message}). Quedó como ${aparte}; la meta empieza en 0.`);
    }
  }

  const { saveNow: guardar } = crearGuardado('metacola.json', () => datos);

  // Lo que ven el overlay, el menú y cualquiera en la red: sin quién donó ni cuánto cada uno
  function publico() {
    if (datos.mostrando && datos.mostrando.hasta <= Date.now()) datos.mostrando = null;
    const pct = Math.max(0, Math.min(1, datos.total / datos.cfg.meta));
    return { cfg: datos.cfg, total: datos.total, pct, mostrando: datos.mostrando };
  }
  // Solo para el panel del dueño
  const admin = () => ({ ...publico(), historial: datos.historial });

  // accion le dice al overlay qué animar: 'aporte' (festeja si pasa un 10%), 'reinicio', 'ajuste' o 'sonido'
  function avisar(accion) {
    guardar();
    broadcast('metacola', { accion, ...publico() });
  }

  const valorSub = (tier) => datos.cfg.valorSub[tier] ?? datos.cfg.valorSub[1];

  // aporte con la forma de un "entry" del programa → { monto en la moneda de la meta, texto }, o null si no se puede convertir
  function convertir(e) {
    const c = datos.cfg;
    if (e.source === 'bits') {
      const n = Number(e.amount) || 0;
      return { monto: n * c.valorBit, texto: `${fmt(n)} bits` };
    }
    if (e.source === 'subs') {
      const k = Number(e.count) || 1, tier = Number(e.tier) || 1;
      return { monto: k * valorSub(tier), texto: `${k > 1 ? `${k} × ` : ''}Tier ${tier}` };
    }
    const a = Number(e.amount) || 0;
    const moneda = String(e.currency || (e.source === 'paypal' ? 'USD' : MONEDA_META)).toUpperCase();
    if (moneda === MONEDA_META) return { monto: a, texto: '' };
    // otras monedas: a dólares con las tasas del podio y de ahí a pesos con el dólar de la meta
    const usd = toUsd(a, moneda);
    if (usd == null) return null;
    return { monto: usd * c.cotizacionUSD, texto: `${fmt(a)} ${moneda}` };
  }

  function anotar(entry, nota = '') {
    const r = convertir(entry);
    if (!r) { console.error(`[Meta lata] No se sumó: no hay cotización para la moneda ${entry.currency || '(sin moneda)'}`); return; }
    if (!(r.monto > 0) || !Number.isFinite(r.monto)) return;
    const aporte = { id: crypto.randomUUID(), monto: redondear(r.monto), tipo: NOMBRES[entry.source],
      detalle: [r.texto, nota].filter(Boolean).join(' · '), t: Date.now(), origen: entry.id || null, quitado: false };
    datos.historial = [aporte, ...datos.historial].slice(0, MAX_HISTORIAL);
    datos.total = redondear(datos.total + aporte.monto);
    avisar('aporte');
  }

  // Un aporte real del programa (el mismo "entry" que suma tiempo al reloj)
  function alAporte(entry) {
    if (!datos.cfg.auto || !entry || entry.duplicate || entry.test) return;
    if (NOMBRES[entry.source]) anotar(entry, entry.user || '');
  }

  function quitar(id) {
    const a = datos.historial.find((h) => h.id === id);
    if (!a || a.quitado) throw new Error('Ese aporte ya no está');
    a.quitado = true;
    datos.total = Math.max(0, redondear(datos.total - a.monto));
    avisar('ajuste');
  }

  // Si una donación sale del podio ("No era donación" o borrada a mano), también sale de la meta
  function quitarOrigen(origen) {
    const a = origen && datos.historial.find((h) => h.origen === origen && !h.quitado);
    if (a) quitar(a.id);
  }

  function aplicarConfig(c = {}) {
    const d = datos.cfg;
    if ('titulo' in c) d.titulo = txt(c.titulo, 40) || DEFAULTS.titulo;
    if ('textoLata' in c) d.textoLata = txt(c.textoLata, 10) || DEFAULTS.textoLata;
    if ('meta' in c) d.meta = num(c.meta, 1, 1e12, d.meta);
    if ('simbolo' in c) d.simbolo = txt(c.simbolo, 4) || '$';
    if ('valorBit' in c) d.valorBit = num(c.valorBit, 0, 1e9, d.valorBit);
    if ('cotizacionUSD' in c) d.cotizacionUSD = num(c.cotizacionUSD, 0, 1e9, d.cotizacionUSD);
    if (c.valorSub) for (const t of [1, 2, 3]) if (t in c.valorSub) d.valorSub[t] = num(c.valorSub[t], 0, 1e9, d.valorSub[t]);
    if ('auto' in c) d.auto = !!c.auto;
    if ('mostrarMonto' in c) d.mostrarMonto = !!c.mostrarMonto;
    if ('monedaMonto' in c && MONEDAS.has(c.monedaMonto)) d.monedaMonto = c.monedaMonto;
    if ('durMonto' in c) d.durMonto = num(c.durMonto, 0.5, 60, d.durMonto);
    if ('durAmbos' in c) d.durAmbos = num(c.durAmbos, 0.5, 60, d.durAmbos);
    if ('sonido' in c) d.sonido = !!c.sonido;
    if ('volumen' in c) d.volumen = num(c.volumen, 0, 1, d.volumen);
  }

  // Lo que se puede hacer desde el panel: POST /api/metacola/<acción> con este cuerpo
  const acciones = {
    sumar({ tipo, cantidad, tier, detalle }) {
      const n = Number(cantidad);
      if (!(n > 0) || !Number.isFinite(n) || !DESDE_PANEL[tipo]) throw new Error('Pon una cantidad mayor a 0');
      anotar(DESDE_PANEL[tipo](n, Number(tier) || 1), txt(detalle, 80));
    },
    quitar({ id }) { quitar(String(id || '')); },
    config({ cfg }) { aplicarConfig(cfg); avisar('ajuste'); },
    nueva({ cfg }) {
      datos.total = 0;
      datos.historial = [];
      datos.mostrando = null;
      aplicarConfig(cfg);
      avisar('reinicio');
    },
    reiniciar() {
      datos.total = 0;
      // lo anterior ya no se puede volver a restar de una meta en cero
      for (const h of datos.historial) h.quitado = true;
      avisar('reinicio');
    },
    mostrar({ moneda }) {
      if (!MONEDAS.has(moneda)) throw new Error('Moneda desconocida');
      const min = moneda === 'ambos' ? datos.cfg.durAmbos : datos.cfg.durMonto;
      datos.mostrando = { moneda, hasta: Date.now() + min * 60000 };
      avisar('ajuste');
    },
    ocultar() { datos.mostrando = null; avisar('ajuste'); },
    probar() { anotar({ source: 'otro', amount: datos.cfg.meta * 0.1, currency: MONEDA_META }, 'Prueba (+10%), puedes quitarla'); },
    sonido() { broadcast('metacola', { accion: 'sonido', ...publico() }); },
  };

  // Panel y overlay: /api/metacola (público), /api/metacola/admin (con la lista de aportes) y POST /api/metacola/<acción>
  function rutas(app, ruta) {
    app.get('/api/metacola', (req, res) => res.json(publico()));
    app.get('/api/metacola/admin', (req, res) => res.json(admin()));
    app.post('/api/metacola/:accion', ruta((req) => {
      if (!Object.hasOwn(acciones, req.params.accion)) throw new Error('Acción desconocida');
      acciones[req.params.accion](req.body);
    }));
  }

  return { nombre: 'Meta lata', publico, admin, alAporte, quitarOrigen, acciones, rutas };
}

module.exports = { crearMetaCola };
