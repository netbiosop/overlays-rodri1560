// Pruebas de los módulos (sin Twitch ni internet). Correr con:  node --test pruebas/
// Cada prueba usa una carpeta de datos temporal, así no toca data/.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'reloj-pruebas-'));
const limpiarDatos = () => { for (const f of fs.readdirSync(process.env.DATA_DIR)) fs.rmSync(path.join(process.env.DATA_DIR, f), { recursive: true, force: true }); };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const mensaje = (login, texto, extra = {}) => ({ chatter_user_login: login, chatter_user_name: login, chatter_user_id: 'id_' + login, broadcaster_user_id: 'dueno', message_id: 'm' + Math.random(), message: { text: texto }, badges: [], ...extra });

test('guardado: mezcla con los valores por defecto y no espera para siempre', async () => {
  limpiarDatos();
  const { cargar, crearGuardado } = require('../src/guardado');
  fs.writeFileSync(path.join(process.env.DATA_DIR, 'x.json'), JSON.stringify({ a: 5, grupo: { viejo: 1 } }));
  const d = cargar('x.json', { a: 1, b: 2, grupo: { viejo: 0, nuevo: 3 } });
  assert.deepStrictEqual(d, { a: 5, b: 2, grupo: { viejo: 1, nuevo: 3 } });
  let n = 0;
  const g = crearGuardado('y.json', () => ({ n }), { demoraMs: 40, maxEsperaMs: 100 });
  for (let i = 0; i < 12; i++) { n = i; g.save(); await esperar(15); } // cambios cada 15 ms durante 180 ms
  assert.ok(fs.existsSync(path.join(process.env.DATA_DIR, 'y.json')), 'con cambios seguidos igual se guarda (máximo 100 ms)');
});

test('registro de módulos: rutas sin login, avisos y copias salen de modulos.js', () => {
  const { rutasAbiertas, eventosOverlay, archivosDatos } = require('../src/modulos');
  const { exactas, prefijos } = rutasAbiertas();
  for (const r of ['/voz', '/ruleta.html', '/creditos', '/api/sorteo', '/api/creditos', '/reyes', '/api/podio']) assert.ok(exactas.has(r), r);
  assert.ok(prefijos.includes('/voz-audio/') && prefijos.includes('/sonidos/'));
  assert.ok(!exactas.has('/voz-panel'), 'los paneles NO son abiertos');
  for (const e of ['state', 'voz', 'sorteo', 'creditos', 'podio']) assert.ok(eventosOverlay().has(e), e);
  assert.ok(archivosDatos().includes('multichat.json'));
  assert.ok(!archivosDatos({ soloGithub: true }).includes('multichat.json'), 'la clave de TikTok no va a GitHub');
});

test('moderación: detecta lo que tiene que detectar y no se equivoca con palabras normales', async () => {
  limpiarDatos();
  const borrados = [];
  const twitch = { chatOk: false, tienePermiso: () => true, borrarMensaje: async (id) => borrados.push(id), timeout: async () => borrados.push('timeout') };
  const m = require('../src/moderacion').crearModeracion({ twitch });
  for (const t of ['sos un forro', 'forrrro', 'ctm!', 'hdp!!', 'matate!', 'h1j0 de puuuta', 'pelotudoooo', 'la concha de tu madre', 'nigga please']) assert.ok(m.revisar(t), 'debería detectar: ' + t);
  for (const t of ['vean el foro', 'el stream viene retrasado', 'saludos kike', 'que boludo jaja', 'me mató de risa', 'p@to', 'gg wp', 'retardado']) assert.strictEqual(m.revisar(t), null, 'no debería detectar: ' + t);
  assert.strictEqual(m.censurar('hola foro, hijo de puta, che forro'), 'hola foro, … che …');
  assert.throws(() => m.setConfig({ agregar: ['*'] }), /al menos una letra/);
  // apagada no hace nada; prendida borra y corta el camino del mensaje
  assert.strictEqual(m.filtrarChat(mensaje('troll', 'sos un forro')), false);
  m.setConfig({ on: true });
  assert.strictEqual(m.filtrarChat(mensaje('troll', 'sos un forro')), true);
  assert.strictEqual(m.filtrarChat(mensaje('modi', 'forro', { badges: [{ set_id: 'moderator' }] })), false, 'los mods quedan afuera');
  assert.strictEqual(m.filtrarChat(mensaje('dueno', 'forro', { chatter_user_id: 'dueno' })), false, 'al dueño nunca');
  await esperar(10);
  assert.strictEqual(borrados.length, 1);
  m.filtrarChat(mensaje('troll', 'forro')); m.filtrarChat(mensaje('troll', 'forro'));
  await esperar(10);
  assert.strictEqual(borrados.at(-1), 'timeout', 'la tercera vez en la ventana es timeout');
  // sin permiso de moderar no se borra y el mensaje sigue su camino
  twitch.tienePermiso = () => false;
  assert.strictEqual(m.filtrarChat(mensaje('otro', 'sos un forro')), false);
});

test('sorteos: los subs de nivel 2 y 3 giran con sus chances aunque recién hayan entrado', async () => {
  limpiarDatos();
  const enviados = [];
  const niveles = { id_ana: 3, id_beto: 0 };
  const twitch = { chatOk: false, nivelesSub: async (ids) => { await esperar(30); return Object.fromEntries(ids.map((id) => [id, niveles[id] || 0])); } };
  const s = require('../src/sorteos').crearSorteos({ twitch, broadcast: (t, p) => enviados.push(p) });
  const acciones = {}; s.rutas({ get() {}, post: (ruta, fn) => (acciones[ruta] = fn) }, (f) => f);
  acciones['/api/sorteo/config']({ body: { giroSeg: 3 } });
  acciones['/api/sorteo/abrir']({ body: { palabra: '!sorteo' } });
  assert.throws(() => acciones['/api/sorteo/abrir']({ body: {} }), /Ya hay un sorteo abierto/);
  s.alChat(mensaje('ana', '!sorteo')); s.alChat(mensaje('beto', '!sorteo')); s.alChat(mensaje('ana', '!sorteo'));
  await acciones['/api/sorteo/girar']({}); // gira enseguida: igual espera la consulta de niveles
  const giro = enviados.find((p) => p.giro).giro;
  assert.deepStrictEqual(giro.gajos.map((g) => [g.nombre, g.chances]), [['ana', 3], ['beto', 1]]);
  s.saveNow(); // cerrar el reloj mientras gira: el ganador queda anotado
  assert.ok(s.publico().ganador, 'hay ganador');
});

test('sorteos solo subs: no saca a quien entró mientras se consultaba a Twitch', async () => {
  limpiarDatos();
  const respuestas = [];
  const twitch = { chatOk: false, nivelesSub: (ids) => new Promise((r) => respuestas.push(() => r(Object.fromEntries(ids.map((id) => [id, id === 'id_sub1' ? 1 : 0]))))) };
  const s = require('../src/sorteos').crearSorteos({ twitch, broadcast: () => {} });
  const r = {}; s.rutas({ get() {}, post: (ruta, fn) => (r[ruta] = fn) }, (f) => f);
  r['/api/sorteo/abrir']({ body: { soloSubs: true } });
  const sub = { badges: [{ set_id: 'subscriber' }] };
  s.alChat(mensaje('sub1', '!sorteo', sub)); s.alChat(mensaje('falso', '!sorteo', sub));
  await esperar(2700);                         // arranca la consulta de esos dos
  assert.strictEqual(respuestas.length, 1);
  s.alChat(mensaje('tarde', '!sorteo', sub));  // entra mientras Twitch responde
  respuestas[0]();
  await esperar(20);
  assert.deepStrictEqual(s.publico().participantes.map((p) => p.nombre).sort(), ['sub1', 'tarde'], 'sale "falso" (no es sub) pero "tarde" se queda');
  s.saveNow();
});

test('créditos: reiniciar el reloj en vivo no borra la sesión; un stream nuevo al otro día sí', () => {
  limpiarDatos();
  const crear = () => require('../src/creditos').crearCreditos({ broadcast: () => {}, toUsd: (n) => n });
  let c = crear();
  c.alStream(true, false);
  c.alChat(mensaje('ana', 'hola'));
  c.saveNow();
  c = crear();            // se cerró y abrió el reloj con el stream en vivo
  c.alStream(true, true);
  const r = {}; c.rutas({ get: (ruta, fn) => (r[ruta] = fn), post() {} }, (f) => f);
  let datos; r['/api/creditos']({}, { json: (j) => (datos = j) });
  assert.ok(datos.secciones.some((s) => s.nombres.includes('ana')), 'la sesión sigue');
  c.alStream(false, false);
  const json = path.join(process.env.DATA_DIR, 'creditos.json');
  const guardado = JSON.parse(fs.readFileSync(json, 'utf8'));
  guardado.sesion.ultimo = Date.now() - 3 * 3600000; // terminó hace 3 horas
  fs.writeFileSync(json, JSON.stringify(guardado));
  c = crear(); c.alStream(true, false);
  r['/api/creditos'] = null; c.rutas({ get: (ruta, fn) => (r[ruta] = fn), post() {} }, (f) => f);
  r['/api/creditos']({}, { json: (j) => (datos = j) });
  assert.strictEqual(datos.secciones.length, 0, 'stream nuevo: sesión nueva');
});

test('voz: montos mínimos, nombre filtrado y volumen inválido', async () => {
  limpiarDatos();
  const dichos = [];
  const { crearModeracion } = require('../src/moderacion');
  const m = crearModeracion({ twitch: {} });
  const v = require('../src/voz').crearVoz({ twitch: { tienePermiso: () => true }, broadcast: (t, p) => dichos.push(p), toUsd: (n) => n / 1000, censurar: m.censurar });
  await v.setConfig({ on: true, volumen: 'abc' });
  assert.strictEqual(v.getConfig().volumen, 100);
  v.alAporte({ source: 'bits', amount: 600, user: 'Bitero' }, { message: 'Cheer500 hola chat' });
  v.alAporte({ source: 'bits', amount: 100, user: 'Poquito' }, { message: 'no se lee' });
  v.alAporte({ source: 'mercadopago', amount: 5000, currency: 'ARS', user: 'hijo de puta' }, { message: '' });
  v.alAporte({ source: 'paypal', amount: 1, currency: 'USD', user: 'Chico' }, { message: 'no llega' });
  await esperar(50);
  assert.deepStrictEqual(dichos.map((d) => d.texto), ['hola chat', '… donó 5000 pesos. ¡Gracias!']);
});

test('meta de la lata: convierte cada aporte, lo público no trae quién donó y se descuenta si sale del podio', () => {
  limpiarDatos();
  const avisos = [];
  const toUsd = (n, c) => (c === 'EUR' ? n * 1.1 : c === 'USD' ? n : null);
  const m = require('../src/metacola').crearMetaCola({ broadcast: (t, p) => avisos.push(p), toUsd });
  m.acciones.config({ cfg: { meta: 100000, valorBit: 10, cotizacionUSD: 1000, valorSub: { 2: 5000 } } });
  m.alAporte({ id: 'a', source: 'bits', amount: 100, user: 'Bitero' });                    // 1000
  m.alAporte({ id: 'b', source: 'subs', count: 2, tier: 2, user: 'Regalador' });           // 10000
  m.alAporte({ id: 'c', source: 'paypal', amount: 5, currency: 'EUR', user: 'Euro' });     // 5500
  m.alAporte({ id: 'd', source: 'mercadopago', amount: 2000, currency: 'ARS', user: 'Mp' }); // 2000
  m.alAporte({ id: 'e', source: 'bits', amount: 100, test: true });                        // las pruebas no cuentan
  m.alAporte({ id: 'f', source: 'paypal', amount: 5, currency: 'XYZ' });                   // sin cotización: no suma
  assert.strictEqual(m.publico().total, 18500);
  assert.ok(!('historial' in m.publico()) && avisos.every((p) => !('historial' in p)), 'quién donó solo lo ve el dueño');
  assert.strictEqual(m.admin().historial.length, 4);
  m.quitarOrigen('c');
  assert.strictEqual(m.publico().total, 13000);
  assert.throws(() => m.acciones.sumar({ tipo: 'mp', cantidad: 'Infinity' }), /mayor a 0/);
  m.acciones.reiniciar();
  assert.strictEqual(m.publico().total, 0);
  assert.throws(() => m.acciones.quitar({ id: m.admin().historial[0].id }), /ya no está/, 'después de ponerla en cero no se puede restar de nuevo');
  const r = {}; m.rutas({ get: (ruta, fn) => (r[ruta] = fn), post: (ruta, fn) => (r[ruta] = fn) }, (f) => f);
  assert.throws(() => r['/api/metacola/:accion']({ params: { accion: 'constructor' }, body: {} }), /desconocida/);
  let visto; r['/api/metacola']({}, { json: (x) => (visto = x) });
  assert.ok(visto && !('historial' in visto), 'la ruta pública tampoco trae quién donó');
});

test('registro de módulos de Rodri1560: meta de la lata y lluvia abiertas para OBS, la lista de aportes no', () => {
  const { rutasAbiertas, eventosOverlay, archivosDatos } = require('../src/modulos');
  const { exactas } = rutasAbiertas();
  for (const r of ['/metacola', '/metacola.html', '/api/metacola', '/metacola-sonido.js', '/lluvia', '/patitos', '/burbujas.css']) assert.ok(exactas.has(r), r);
  assert.ok(!exactas.has('/api/metacola/admin') && !exactas.has('/metacola-panel'));
  assert.ok(eventosOverlay().has('metacola') && eventosOverlay().has('aporte'));
  assert.ok(archivosDatos({ soloGithub: true }).includes('metacola.json'));
});

test('podio: los patitos de datos viejos pasan a latas y botellas', () => {
  limpiarDatos();
  fs.writeFileSync(path.join(process.env.DATA_DIR, 'podio.json'), JSON.stringify({
    config: { patitos: { usd: 2, patos: 3 } }, patitos: { y: 7, g: 4, ultimo: 0 }, events: [], backfilled: true }));
  delete require.cache[require.resolve('../src/podio')];
  const { createPodio } = require('../src/podio');
  const podio = createPodio({ store: { data: { settings: {} }, file: path.join(process.env.DATA_DIR, 'subaton.json') } });
  const l = podio.publicData().lluvia;
  assert.deepStrictEqual([l.latas, l.botellas, l.config.cantidad, l.config.usd], [7, 4, 3, 2]);
});
