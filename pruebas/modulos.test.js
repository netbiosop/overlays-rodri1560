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

test('sonidos: subir no pisa otro archivo, nombres largos y con acentos', () => {
  const fs = require('fs'), os = require('os'), path = require('path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sonidos-'));
  process.env.SONIDOS_DIR = dir; delete require.cache[require.resolve('../src/sonidos')];
  const s = require('../src/sonidos');
  const a = Buffer.alloc(2000, 1), b = Buffer.alloc(3000, 2);
  fs.writeFileSync(path.join(dir, 'sub.mp3'), a);
  assert.strictEqual(s.guardar('sub.mp3', b).nombre, 'sub (2).mp3', 'no pisa el sonido del reloj');
  assert.strictEqual(fs.readFileSync(path.join(dir, 'sub.mp3')).length, 2000);
  assert.strictEqual(s.guardar('sub.mp3', a).nombre, 'sub.mp3', 'el mismo archivo se reutiliza');
  assert.strictEqual(s.guardar('../../server.mp3', a).nombre, 'server.mp3');
  const largo = s.guardar('Artista - Canción (Official Audio) [Remastered 2011] versión extendida para el stream de hoy.mp3', a).nombre;
  assert.ok(largo.endsWith('.mp3') && largo.length <= 80, largo);
  assert.strictEqual(s.nombreSeguro('Canción.mp3'), 'Canción.mp3', 'acentos de Mac');
  assert.throws(() => s.guardar('virus.exe', a), /mp3/);
  assert.deepStrictEqual(s.lista().map((x) => x.nombre).sort(), [largo, 'server.mp3', 'sub (2).mp3', 'sub.mp3'].sort());
  delete process.env.SONIDOS_DIR; delete require.cache[require.resolve('../src/sonidos')];
  fs.rmSync(dir, { recursive: true, force: true });
});

test('música (fuentes): links, listas, permiso vencido, respaldo en YouTube y cupo de búsquedas', async () => {
  limpiarDatos();
  const { crearFuentes, leerLink, leerLista } = require('../src/musica-fuentes');
  assert.deepStrictEqual(leerLink('https://open.spotify.com/intl-es/track/4cOdK2wGLETKBW3PvgPWqT?si=x'), { fuente: 'spotify', id: '4cOdK2wGLETKBW3PvgPWqT' });
  assert.deepStrictEqual(leerLink('https://youtu.be/dQw4w9WgXcQ?t=3'), { fuente: 'youtube', id: 'dQw4w9WgXcQ' });
  assert.strictEqual(leerLink('despacito'), null);
  assert.deepStrictEqual(leerLista('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=1'), { fuente: 'spotify', ref: 'spotify:playlist:37i9dQZF1DXcBWIGoYBM5M' });
  assert.deepStrictEqual(leerLista('https://www.youtube.com/playlist?list=PL1234567890abc'), { fuente: 'youtube', ref: 'PL1234567890abc' });
  const llamadas = []; let spotifyMal = false, revocado = false, vencido = true, ytSinCupo = false;
  global.fetch = async (url, op = {}) => {
    llamadas.push(`${op.method || 'GET'} ${url}`);
    const r = (j, status = 200) => ({ ok: status < 300, status, json: async () => j });
    if (url.includes('/api/token')) return revocado ? r({ error: 'invalid_grant' }, 400) : r({ access_token: 'nuevo', expires_in: 3600, refresh_token: 'ref2' });
    if (url.includes('/v1/me/player/play')) { if (vencido) { vencido = false; return r({ error: { message: 'expired' } }, 401); } return r({}, 204); }
    if (url.includes('/v1/search')) return spotifyMal ? r({ error: { message: 'down' } }, 503) : r({ tracks: { items: [] } });
    if (url.includes('youtube/v3/search') && url.includes('tusa')) return r({ items: [{ id: { videoId: 'unahoraaaaa' }, snippet: { title: 'KAROL G - Tusa (Official Video)', channelTitle: 'Subidas' } }, { id: { videoId: 'tusaoficial' }, snippet: { title: 'KAROL G, Nicki Minaj - Tusa (Official Video)', channelTitle: 'KarolGVEVO' } }] });
    if (url.includes('youtube/v3/search')) return ytSinCupo ? r({ error: { errors: [{ reason: 'quotaExceeded' }] } }, 403) : r({ items: [{ id: { videoId: 'zzzzzzzzzzz' }, snippet: { title: 'Luis Fonsi - Despacito (Remix) ft. Justin Bieber', channelTitle: 'LuisFonsiVEVO' } }, { id: { videoId: 'abcdefghijk' }, snippet: { title: 'Luis Fonsi - Despacito ft. Daddy Yankee', channelTitle: 'LuisFonsiVEVO' } }] });
    if (url.includes('youtube/v3/videos')) return r({ items: new URL(url).searchParams.get('id').split(',').map((id) => ({ id, snippet: { title: 'Video', channelTitle: 'Canal', thumbnails: {}, liveBroadcastContent: 'none' }, contentDetails: { duration: id === 'unahoraaaaa' ? 'PT1H' : 'PT3M' }, status: { embeddable: true } })) });
    return r({}, 404);
  };
  const store = { data: { secrets: { spotify: { clientId: 'x', access: 'viejo', refresh: 'ref', expira: Date.now() + 3600000 }, youtube: { key: 'k' } } }, save() {} };
  const f = crearFuentes({ store, puerto: 3000 });
  await f.tocar('dev', { uri: 'spotify:track:x' }); // 401 → renueva el permiso y reintenta
  assert.ok(llamadas.filter((l) => l.includes('/me/player/play')).length === 2 && llamadas.some((l) => l.includes('/api/token')));
  spotifyMal = true;
  const v = await f.buscar('despacito', { login: 'ana' }); // Spotify caído → busca en YouTube (y salta el remix)
  assert.strictEqual(v.ref, 'abcdefghijk');
  const antes = llamadas.filter((l) => l.includes('youtube/v3/search')).length;
  await f.buscar('despacito', { login: 'beto' }); // misma búsqueda: sale de la memoria, no gasta cupo
  await assert.rejects(f.buscar('una que no esta', { login: 'beto' }), (e) => e.noEsta?.join() === 'YouTube' && /Spotify: /.test(e.fallas[0]));
  await assert.rejects(f.buscar('una que no esta', { login: 'beto' }), (e) => e.noEsta?.join() === 'YouTube'); // lo que no está también se recuerda
  assert.strictEqual(llamadas.filter((l) => l.includes('youtube/v3/search')).length, antes + 1);
  assert.strictEqual((await f.buscar('karol g - tusa', { login: 'ana' })).ref, 'tusaoficial', 'el video de 1 hora no es la canción');
  await assert.rejects(f.buscar('🔥🔥', { login: 'ana' }), /escribe el nombre/);
  for (let i = 0; i < 3; i++) await f.buscar('otra ' + i, { login: 'ana' }).catch(() => {});
  // sexta búsqueda: el motivo real (sin cupo), no "no encontré"
  await assert.rejects(f.buscar('una más', { login: 'ana' }), (e) => !e.noEsta && /búsquedas en YouTube hoy/.test(e.message));
  // Spotify responde que no está y YouTube se quedó sin cupo: dice las dos cosas
  spotifyMal = false; ytSinCupo = true;
  await assert.rejects(f.buscar('artista - nueva', { login: 'carla' }), (e) => e.noEsta?.join() === 'Spotify' && /se acabaron las búsquedas de YouTube/.test(e.fallas[0]));
  ytSinCupo = false;
  revocado = true; store.data.secrets.spotify.expira = 0;
  await assert.rejects(f.tokenSpotify(), /quitó el permiso/);
  assert.strictEqual(f.estado().spotify.conectado, false, 'si Spotify quitó el permiso, queda desconectado');
  delete global.fetch;
});

test('música (búsqueda): solo la canción pedida, nunca una cualquiera del mismo artista', () => {
  const { coincide, entenderPedido } = require('../src/musica-coincide');
  // títulos de videos de YouTube (el "artista" es el canal): los que tienen marcas de video o canal
  const yt = (t, a) => /Official|Oficial|Video|M\/V|MV|Lyric|Letra|\||「/.test(t) || a.some((x) => /VEVO|PR$|Channel|LABELS|Canal|React|Pentatonix|Hits/.test(x));
  const ok = (q, t, a) => coincide(entenderPedido(q), { titulo: t, artistas: a, youtube: yt(t, a) });
  const si = (q, t, a) => assert.ok(ok(q, t, a), `debería aceptar ${t} para "${q}"`);
  const no = (q, t, a) => assert.ok(!ok(q, t, a), `no debería aceptar ${t} para "${q}"`);
  si('bad bunny - debi tirar mas fotos', 'DeBÍ TiRAR MáS FOToS', ['Bad Bunny']);
  no('bad bunny - debi tirar mas fotos', 'Tití Me Preguntó', ['Bad Bunny']);
  no('bad bunny - debi tirar mas fotos', 'DtMF', ['Bad Bunny']);
  si('bad bunny debi tirar mas fotos', 'DeBÍ TiRAR MáS FOToS', ['Bad Bunny']);
  si('bad bunny - debi tirar mas fotos', 'BAD BUNNY - DeBÍ TiRAR MáS FOToS (Video Oficial)', ['BadBunnyPR']);
  no('coldplay - yellow', 'Yellow', ['Otro Artista']);
  si('despacito', 'Despacito', ['Luis Fonsi', 'Daddy Yankee']);
  no('despacito', 'Despacito - Remix', ['Luis Fonsi', 'Justin Bieber']);
  si('despacito remix', 'Despacito - Remix', ['Luis Fonsi', 'Justin Bieber']);
  si('queen bohemian rhapsody', 'Bohemian Rhapsody - Remastered 2011', ['Queen']);
  no('queen - bohemian rhapsody', 'Bohemian Rhapsody (Live Aid)', ['Queen']);
  no('yellow', 'Yellow Submarine', ['The Beatles']);
  // como se escribe en el chat: sin apóstrofos ni puntos, "part" por "Pt.", "sessions"/"session"
  si('dua lipa - dont start now', "Don't Start Now", ['Dua Lipa']);
  si('50 cent - pimp', 'P.I.M.P.', ['50 Cent']);
  si('pink floyd - another brick in the wall part 2', 'Another Brick in the Wall, Pt. 2', ['Pink Floyd']);
  si('bzrp shakira session 53', 'Shakira: Bzrp Music Sessions, Vol. 53', ['Bizarrap', 'Shakira']);
  si('eminem - lose yourself', 'Lose Yourself - Soundtrack Version', ['Eminem']);
  si('tusa - karol g', 'Tusa', ['KAROL G', 'Nicki Minaj']); // al revés
  no('elvis - cant help falling in love', "Can't Help Falling in Love", ['Elvis Presley']); // el artista completo (si no, "queen" sería Queen Latifah)
  si('la la la', 'La La La', ['Naughty Boy']);
  // títulos de YouTube: invitados, álbum, M/V, artista en el título
  si('despacito', 'Luis Fonsi - Despacito ft. Daddy Yankee', ['LuisFonsiVEVO']);
  si('karol g - tusa', 'KAROL G, Nicki Minaj - Tusa (Official Video)', ['KarolGVEVO']);
  si('bad bunny - me porto bonito', 'Bad Bunny (ft. Chencho Corleone) - Me Porto Bonito (Video Oficial) | Un Verano Sin Ti', ['BadBunnyPR']);
  si('blackpink - how you like that', "BLACKPINK - 'How You Like That' M/V", ['BLACKPINK']);
  no('bad bunny - debi tirar mas fotos', 'Bad Bunny - EoO (Visualizer) | DeBÍ TiRAR MáS FOToS', ['BadBunnyPR']); // es el álbum, no la canción
  // japonés, coreano: se comparan tal cual
  no('yoasobi - 夜に駆ける', 'アイドル', ['YOASOBI']);
  si('yoasobi - 夜に駆ける', 'YOASOBI「夜に駆ける」 Official Music Video', ['Ayase / YOASOBI']);
  no('bts - 봄날', '작은 것들을 위한 시 (Boy With Luv)', ['BTS']);
  no('米津玄師 - lemon', 'Lemon', ['N.E.R.D', 'Rihanna']);
  no('lay - yellow', 'Yellow', ['Coldplay']);
  // otra canción u otra cosa con la canción pedida en el título
  no('bad bunny - debi tirar mas fotos', 'Bad Bunny - NUEVAYoL - DeBÍ TiRAR MáS FOToS (Letra/Lyrics)', ['Lyrics Channel']);
  no('bad bunny - debi tirar mas fotos', 'Debí Tirar Más Fotos: el documental de Bad Bunny', ['Canal']);
  no('bts - tear', 'Outro : Tear', ['BTS']);
  no('taylor swift - all too well', 'All Too Well: The Short Film', ['Taylor Swift']);
  no('despacito', 'Despacito - Luis Fonsi - Kids react', ['React']);
  no('despacito', 'Despacito (Piano)', ['Canal']);
  no('karol g - tusa', 'Karol G - Tusa (Banda Version)', ['Canal']);
  no('karol g - tusa', 'KAROL G - Tusa | 1 Hour Loop', ['Canal']);
  no('bad bunny - debi tirar mas fotos', 'BAD BUNNY - DeBÍ TiRAR MáS FOToS [FULL ALBUM]', ['Canal']);
  no('queen - bohemian rhapsody', 'Bohemian Rhapsody (Originally Performed by Queen)', ['Karaoke Hits Band']);
  no('queen - bohemian rhapsody', 'Bohemian Rhapsody (Queen) - Pentatonix', ['Pentatonix']);
  si('bts - dynamite', "BTS (방탄소년단) 'Dynamite' Official MV", ['HYBE LABELS']);
  si('eminem - lose yourself', 'Lose Yourself - From "8 Mile" Soundtrack', ['Eminem']);
  si('taylor swift - all too well', "All Too Well (Taylor's Version)", ['Taylor Swift']);
  si('pink - so what', 'So What', ['P!nk']);
  si('iron maiden - iron maiden', 'Iron Maiden - Iron Maiden', ['Iron Maiden']);
  // el artista tiene que ser ese: tributos, karaoke y covers no
  no('queen - bohemian rhapsody', 'Bohemian Rhapsody', ['Queensrÿche']);
  no('queen - bohemian rhapsody', 'Bohemian Rhapsody', ['Queen Tribute Band']);
  no('queen - bohemian rhapsody', 'Bohemian Rhapsody', ['Queen Latifah']);
  no('taylor swift - shake it off', 'Shake It Off', ['Taylor Swift Karaoke']);
  no('bad bunny - debi tirar mas fotos', 'Bad Bunny - Debí Tirar Más Fotos - Natalia', ['Natalia Channel']);
  no('bad bunny - debi tirar mas fotos', 'Debí Tirar Más Fotos | Lofi', ['Bad Bunny']);
  no('oasis - live forever', 'Live Forever - Live', ['Oasis']);
  no('queen - we will rock you', 'We Will Rock You (1986)', ['Queen']);
  no('queen - we will rock you', 'We Will Rock You (Remastered 2011) (Queen Rock Montreal)', ['Queen']);
  si('oasis - live forever', 'Live Forever', ['Oasis']);
  si('banda ms - el color de tus ojos', 'Banda MS - El Color De Tus Ojos (Video Oficial)', ['Banda MS']);
  si('simon & garfunkel - the sound of silence', 'The Sound of Silence', ['Simon & Garfunkel']);
  si('peso pluma x eslabon armado - ella baila sola', 'Ella Baila Sola', ['Eslabon Armado', 'Peso Pluma']);
  si('ella baila sola - peso pluma', 'Ella Baila Sola', ['Eslabon Armado', 'Peso Pluma']); // al revés
  si('beyonce - single ladies', 'Single Ladies (Put a Ring on It)', ['Beyoncé']);
  si('dua lipa - dance the night', 'Dance The Night - From Barbie The Album', ['Dua Lipa']);
  no('adele - hello', 'Hello (BBC Radio 1 Session)', ['Adele']);
  no('queen - love of my life', 'Love Of My Life (Rock In Rio)', ['Queen']);
  no('queen - bohemian rhapsody', 'Bohemian Rhapsody', ['Queen Music']); // en Spotify el artista exacto
  no('queen - killer queen', 'Killer', ['Queen']);
});

test('música: si no encuentra la canción exacta, avisa y no agrega nada', async () => {
  limpiarDatos();
  const { crearMusica } = require('../src/musica');
  const enviados = [];
  const fuentes = { buscar: async () => { throw Object.assign(new Error('no está'), { noEsta: ['Spotify', 'YouTube'], fallas: [] }); }, tocar: async () => {}, estado: () => ({ spotify: { conectado: true }, youtube: { conClave: true } }), setClaveYoutube() {}, tokenSpotify: async () => 't' };
  const m = crearMusica({ store: { data: { secrets: {} }, save() {} }, twitch: { chatOk: true, sendChat: async (t) => enviados.push(t) }, broadcast: () => {}, fuentes });
  const r = {}; m.rutas({ get() {}, post: (ruta, fn) => (r[ruta] = fn) }, (f) => f);
  r['/api/musica/config']({ body: { on: true } });
  await m.alChat(mensaje('ana', '!sr bad bunny - una que no existe'));
  assert.match(enviados.at(-1), /no encontré "bad bunny - una que no existe" en Spotify ni en YouTube/);
  assert.strictEqual(m.publico().cola.length + (m.publico().actual ? 1 : 0), 0);
  // pedido pagado que no se encuentra: no se agrega otra; queda en el panel con el motivo real
  fuentes.buscar = async () => { throw Object.assign(new Error('no está'), { noEsta: ['YouTube'], fallas: ['Spotify quitó el permiso: vuelve a conectar Spotify en el panel'] }); };
  m.alAporte({ source: 'bits', amount: 1000, user: 'Beto' }, { message: 'Cheer1000 !sr bad bunny - otra que no existe', login: 'beto' });
  await new Promise((ok) => setTimeout(ok, 20));
  assert.strictEqual(m.publico().cola.length + (m.publico().actual ? 1 : 0), 0);
  assert.match(r['/api/musica/config']({ body: {} }).fallidos[0].motivo, /no encontré .* en YouTube; Spotify quitó el permiso/);
});

test('música (cola): prioridad pagada, lista de fondo, reproductor cerrado y Spotify caído', async () => {
  limpiarDatos();
  const { crearMusica } = require('../src/musica');
  const canciones = {
    a: { fuente: 'spotify', ref: 'spotify:track:a', titulo: 'A', artista: 'X', duracionMs: 200000 },
    b: { fuente: 'youtube', ref: 'bbbbbbbbbbb', titulo: 'B', artista: 'Y', duracionMs: 180000 },
    c: { fuente: 'spotify', ref: 'spotify:track:c', titulo: 'C', artista: 'X', duracionMs: 200000 },
    pagada: { fuente: 'spotify', ref: 'spotify:track:p', titulo: 'Pagada', artista: 'Z', duracionMs: 200000 },
    pagada2: { fuente: 'youtube', ref: 'ppppppppppp', titulo: 'Pagada2', artista: 'Z', duracionMs: 200000 },
    mala: { fuente: 'youtube', ref: 'mmmmmmmmmmm', titulo: 'Bloqueada', artista: 'Z', duracionMs: 1000 },
    larga: { fuente: 'spotify', ref: 'spotify:track:l', titulo: 'Larga', artista: 'Z', duracionMs: 9 * 60000 },
    'Blink182 all the small things': { fuente: 'spotify', ref: 'spotify:track:k', titulo: 'All The Small Things', artista: 'blink-182', duracionMs: 170000 },
    forro: { fuente: 'youtube', ref: 'fffffffffff', titulo: 'hola forro', artista: 'Z', duracionMs: 1000 },
  };
  const log = []; let fallaTocar = null;
  const fuentes = {
    buscar: async (t) => canciones[t] || null,
    tocar: async (dev, x) => { log.push(`tocar ${x.uri || x.lista}`); if (fallaTocar) throw Object.assign(new Error('Spotify: ' + fallaTocar), { status: fallaTocar, tipo: fallaTocar >= 500 ? 'reintentar' : fallaTocar === 404 ? 'sinDispositivo' : 'cancion' }); },
    estado: () => ({ spotify: { conectado: true }, youtube: { conClave: true } }), setClaveYoutube() {}, tokenSpotify: async () => 't',
  };
  const enviados = [];
  const twitch = { chatOk: true, sendChat: async (t) => enviados.push(t), nivelSub: async () => 0 };
  const m = crearMusica({ store: { data: { secrets: {} }, save() {} }, twitch, broadcast: (t, p) => log.push(`orden ${p.orden?.accion || '-'}`), censurar: (t) => t.replace(/forro/g, '…'), toUsd: (n) => n / 1000, fuentes });
  const r = {}; m.rutas({ get: (ruta, fn) => (r['GET ' + ruta] = fn), post: (ruta, fn) => (r[ruta] = fn) }, (f) => f);
  const rep = (d) => r['/api/musica/reproductor']({ body: d });
  const pub = () => m.publico();
  r['/api/musica/config']({ body: { on: true, bloqueados: ['bloqueada'] } });
  await rep({ evento: 'listo', deviceId: 'dev1' });
  await m.alChat(mensaje('ana', '!sr a'));
  const iReprod = log.indexOf('orden reproducir'), iTocar = log.indexOf('tocar spotify:track:a');
  assert.ok(iReprod >= 0 && iReprod < iTocar, 'el reproductor recibe la orden ANTES de que Spotify empiece (no la pausa por error)');
  await m.alChat(mensaje('beto', '!sr b')); await m.alChat(mensaje('caro', '!sr c'));
  // pedidos pagados: entran antes que los gratis, en orden de llegada
  m.alAporte({ source: 'bits', amount: 600, user: 'Bitero' }, { message: 'Cheer500 !sr pagada' }); await esperar(10);
  m.alAporte({ source: 'mercadopago', amount: 5000, currency: 'ARS', user: 'Donador' }, { message: 'aguante !sr pagada2' }); await esperar(10);
  m.alAporte({ source: 'bits', amount: 100, user: 'Poquito' }, { message: 'Cheer100 !sr c' }); await esperar(10); // no llega al mínimo: no es pedido
  assert.deepStrictEqual(pub().cola.map((x) => x.titulo), ['Pagada', 'Pagada2', 'B', 'C']);
  assert.match(enviados.find((t) => t.includes('Bitero')), /pedido prioritario \(600 bits\) en el puesto #1/);
  m.alAporte({ source: 'bits', amount: 900, user: 'Otro' }, { message: '!sr mala' }); await esperar(10);
  // la que suena termina igual; después va la pagada
  await rep({ evento: 'termino', id: pub().actual.id });
  assert.strictEqual(pub().actual.titulo, 'Pagada');
  // reproductor cerrado: la siguiente espera (no se pierde ni se anuncia)
  await rep({ evento: 'cerrado' });
  const chatAntes = enviados.length;
  await rep({ evento: 'termino', id: pub().actual.id });
  assert.strictEqual(pub().actual.titulo, 'Pagada2'); assert.strictEqual(pub().esperando, 'reproductor');
  assert.strictEqual(pub().sonando, null, 'el overlay no muestra una canción que nadie escucha');
  assert.strictEqual(enviados.length, chatAntes, 'sin anunciar una canción que nadie escucha');
  await rep({ evento: 'listo', deviceId: 'dev2' });
  assert.strictEqual(pub().esperando, null);
  // Spotify caído (503): la canción espera, no se tira la cola
  await rep({ evento: 'termino', id: pub().actual.id }); // → B (youtube)
  fallaTocar = 503;
  await rep({ evento: 'termino', id: pub().actual.id }); // → C (spotify) no puede
  assert.strictEqual(pub().actual.titulo, 'C'); assert.strictEqual(pub().esperando, 'reintentar');
  fallaTocar = null;
  // un !skip tardío (retraso del chat) no salta la canción que acaba de empezar
  await rep({ evento: 'listo', deviceId: 'dev2' });
  await m.alChat(mensaje('caro', '!skip'));
  assert.strictEqual(pub().actual.titulo, 'C');
  // lista de fondo: con la cola vacía suena la lista; un pedido la corta
  r['/api/musica/config']({ body: { fondo: { on: true, link: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M' } } });
  await rep({ evento: 'termino', id: pub().actual.id });
  assert.strictEqual(pub().modo, 'fondo');
  assert.ok(log.includes('tocar spotify:playlist:37i9dQZF1DXcBWIGoYBM5M'));
  await rep({ evento: 'fondoPista', titulo: 'Tema de fondo', artista: 'Alguien' });
  assert.strictEqual(pub().sonando.titulo, 'Tema de fondo'); assert.strictEqual(pub().sonando.tipo, 'fondo');
  await m.alChat(mensaje('dani', '!sr forro'));
  assert.strictEqual(pub().modo, 'cola'); assert.strictEqual(pub().actual.titulo, 'hola forro');
  assert.ok(enviados.some((t) => t.includes('hola …')) && !enviados.some((t) => t.includes('hola forro')), 'el título se filtra antes de repetirlo');
  // la lista de fondo en pausa: un pedido igual suena (no queda trabado detrás de la lista)
  await rep({ evento: 'termino', id: pub().actual.id });
  assert.strictEqual(pub().modo, 'fondo');
  const iFondo = log.lastIndexOf('orden fondo'), iTocaLista = log.lastIndexOf('tocar spotify:playlist:37i9dQZF1DXcBWIGoYBM5M');
  assert.ok(iFondo < iTocaLista, 'el reproductor sabe que viene la lista ANTES de que Spotify la empiece');
  await r['/api/musica/pausa']({ body: { pausar: true } });
  await m.alChat(mensaje('eli', '!sr b'));
  assert.strictEqual(pub().modo, 'cola'); assert.strictEqual(pub().actual.titulo, 'B'); assert.strictEqual(pub().pausado, false);
  // pagados: no los frena la cola llena ni la duración; si la canción ya estaba gratis, pasa a prioridad
  r['/api/musica/config']({ body: { maxCola: 1 } });
  await m.alChat(mensaje('fede', '!sr a'));
  m.alAporte({ source: 'bits', amount: 600, user: 'Rico', login: 'rico' }, { message: 'Cheer600 !sr larga' }); await esperar(20);
  assert.ok(pub().cola.some((x) => x.titulo === 'Larga' && x.pago), 'el pagado entra aunque la cola esté llena y dure más del máximo');
  m.alAporte({ source: 'bits', amount: 600, user: 'Rica', login: 'rica' }, { message: 'Cheer600 !sr a' }); await esperar(20);
  const a2 = pub().cola.find((x) => x.titulo === 'A');
  assert.ok(a2.pago && a2.pidio === 'Rica' && pub().cola.filter((x) => x.titulo === 'A').length === 1, 'la gratis pasa a prioridad, sin duplicarse');
  // "Blink182" no se rompe al quitar los "Cheer100"
  r['/api/musica/config']({ body: { maxCola: 30 } });
  m.alAporte({ source: 'bits', amount: 600, user: 'Fan' }, { message: 'Cheer600 !sr Blink182 all the small things' }); await esperar(20);
  assert.ok(pub().cola.some((x) => x.titulo === 'All The Small Things'));
  // menos del mínimo: se le avisa el mínimo; las pruebas del panel no escriben en el chat
  const antesMin = enviados.length;
  m.alAporte({ source: 'bits', amount: 50, user: 'Chico' }, { message: 'Cheer50 !sr b' }); await esperar(10);
  assert.match(enviados.at(-1), /desde 500 bits/); assert.strictEqual(enviados.length, antesMin + 1);
  m.alAporte({ source: 'bits', amount: 600, user: 'Prueba', test: true }, { message: '!sr c' }); await esperar(10);
  assert.strictEqual(enviados.length, antesMin + 1, 'una prueba no anuncia en el chat');
  // pedido pagado que no se pudo agregar: queda para el panel
  const info = await new Promise((ok) => r['GET /api/musica']({}, { json: ok }));
  assert.strictEqual(info.fallidos[0].quien, 'Otro'); assert.match(info.fallidos[0].motivo, /bloqueada/);
  // apagado: no responde
  r['/api/musica/config']({ body: { on: false } });
  const n = enviados.length; await m.alChat(mensaje('eli', '!sr a'));
  assert.strictEqual(enviados.length, n);
});

test('música (casos borde): pausa sin nada sonando, corte de Spotify, Spotify trabado y reintento', async () => {
  limpiarDatos();
  const { crearMusica } = require('../src/musica');
  const canciones = {
    s1: { fuente: 'spotify', ref: 'spotify:track:1', titulo: 'S1', artista: 'X', duracionMs: 200000 },
    s2: { fuente: 'spotify', ref: 'spotify:track:2', titulo: 'S2', artista: 'X', duracionMs: 200000 },
    y1: { fuente: 'youtube', ref: 'yyyyyyyyyy1', titulo: 'Y1', artista: 'Y', duracionMs: 180000 },
  };
  const log = []; let falla = null;
  const fuentes = {
    buscar: async (t) => canciones[t] || null,
    tocar: async (dev, x) => { log.push(`tocar ${x.uri || x.lista} @${Math.round((x.posicionMs || 0) / 1000)}`); if (falla) throw Object.assign(new Error('Spotify'), { tipo: falla }); },
    estado: () => ({ spotify: { conectado: true }, youtube: { conClave: true } }), setClaveYoutube() {}, tokenSpotify: async () => 't',
  };
  const m = crearMusica({ store: { data: { secrets: {} }, save() {} }, twitch: { chatOk: false }, broadcast: () => {}, fuentes });
  const r = {}; m.rutas({ get: (ruta, fn) => (r['GET ' + ruta] = fn), post: (ruta, fn) => (r[ruta] = fn) }, (f) => f);
  const rep = (d) => r['/api/musica/reproductor']({ body: d });
  const pub = () => m.publico();
  r['/api/musica/config']({ body: { on: true } });
  await rep({ evento: 'listo', deviceId: 'dev' });
  // pausar sin nada sonando no deja el reloj trabado: el pedido suena igual
  await r['/api/musica/pausa']({ body: { pausar: true } });
  assert.strictEqual(pub().pausado, false, 'no hay nada que pausar');
  await m.alChat(mensaje('ana', '!sr s1'));
  assert.strictEqual(pub().sonando?.titulo, 'S1');
  // el reproductor web de Spotify se corta y vuelve a mitad de canción: la canción sigue (no queda muda)
  await rep({ evento: 'empezo', id: pub().actual.id, posicionMs: 0, duracionMs: 200000 });
  const antes = log.length;
  await rep({ evento: 'sinSpotify' });
  await rep({ evento: 'reconectado', deviceId: 'dev2' });
  assert.ok(log.length > antes && log.at(-1).startsWith('tocar spotify:track:1'), 'se la vuelve a pedir a Spotify en el reproductor nuevo');
  // Spotify sin encontrar el reproductor (404): la canción espera; un pedido de YouTube suena mientras tanto
  falla = 'sinDispositivo';
  await m.alChat(mensaje('beto', '!sr s2'));
  await rep({ evento: 'termino', id: pub().actual.id });
  assert.strictEqual(pub().actual.titulo, 'S2'); assert.strictEqual(pub().esperando, 'dispositivo');
  await m.alChat(mensaje('caro', '!sr y1'));
  assert.strictEqual(pub().sonando?.titulo, 'Y1', 'YouTube no queda atrás de una de Spotify trabada');
  assert.strictEqual(pub().cola[0].titulo, 'S2', 'la de Spotify sigue primera en la cola');
  // el reproductor sigue conectado (su señal de vida trae el dispositivo): Spotify se retoma solo
  falla = null;
  await rep({ evento: 'termino', id: pub().actual.id });
  assert.strictEqual(pub().esperando, 'dispositivo');
  await r['/api/musica/reproductor']({ body: { evento: 'latido', deviceId: 'dev2' } });
  await esperar(20);
  assert.strictEqual(pub().sonando?.titulo, 'S2');
  // Spotify tardó (sin respuesta) pero la canción empezó igual: deja de esperar y no la reinicia
  r['/api/musica/vaciar']({});
  falla = 'reintentar';
  await rep({ evento: 'termino', id: pub().actual.id });
  await m.alChat(mensaje('dani', '!sr s1'));
  assert.strictEqual(pub().esperando, 'reintentar');
  await rep({ evento: 'empezo', id: pub().actual.id, posicionMs: 5000, duracionMs: 200000 });
  assert.strictEqual(pub().esperando, null); assert.strictEqual(pub().sonando?.titulo, 'S1');
});

test('voz: no lee el "!sr canción" de un mensaje (es un pedido de música)', async () => {
  limpiarDatos();
  const dichos = [];
  const v = require('../src/voz').crearVoz({ twitch: {}, broadcast: (t, p) => dichos.push(p), toUsd: () => 1, censurar: (t) => t });
  await v.setConfig({ on: true });
  v.alAporte({ source: 'bits', amount: 600, user: 'Bitero' }, { message: 'Cheer600 grande el stream !sr despacito' });
  await esperar(30);
  assert.deepStrictEqual(dichos.map((d) => d.texto), ['grande el stream']);
});

test('música: después de reiniciar el programa, el latido del reproductor abierto retoma la canción', async () => {
  limpiarDatos();
  const { crearMusica } = require('../src/musica');
  const fuentes = {
    buscar: async () => ({ fuente: 'youtube', ref: 'aaaaaaaaaaa', titulo: 'A', artista: 'X', duracionMs: 200000 }),
    tocar: async () => {}, estado: () => ({ spotify: { conectado: false }, youtube: { conClave: true } }), setClaveYoutube() {}, tokenSpotify: async () => 't',
  };
  const abrir = (log) => {
    const m = crearMusica({ store: { data: { secrets: {} }, save() {} }, twitch: { chatOk: true, sendChat: async () => {}, nivelSub: async () => 0 }, broadcast: (t, p) => log.push(p.orden?.accion || '-'), censurar: (t) => t, toUsd: (n) => n, fuentes });
    const r = {}; m.rutas({ get: (ruta, fn) => (r['GET ' + ruta] = fn), post: (ruta, fn) => (r[ruta] = fn) }, (f) => f);
    return { m, r, rep: (d) => r['/api/musica/reproductor']({ body: d }) };
  };
  const antes = abrir([]);
  antes.r['/api/musica/config']({ body: { on: true } });
  await antes.rep({ evento: 'listo' });
  await antes.m.alChat(mensaje('ana', '!sr a'));
  antes.m.saveNow?.();
  const log = [], despues = abrir(log); // el programa se reinició; la ventana Reproductor siguió abierta
  await despues.rep({ evento: 'latido' });
  assert.ok(log.includes('reproducir'), 'el latido vuelve a mandar la canción al reproductor');
  assert.strictEqual(despues.m.publico().modo, 'cola');
});

test('copia en GitHub: sube créditos y sorteos; nunca discord, multichat ni música', () => {
  const { archivosDatos } = require('../src/modulos');
  const github = archivosDatos({ soloGithub: true });
  for (const f of ['subaton.json', 'podio.json', 'metacola.json', 'creditos.json', 'sorteos.json']) assert.ok(github.includes(f), f);
  for (const f of ['discord.json', 'multichat.json', 'musica.json']) assert.ok(!github.includes(f), f);
});

test('reloj: los raids suman por cada X personas y los follows una vez por persona, con tope por hora', () => {
  const { createEngine } = require('../src/engine');
  const { crearTiempoExtra } = require('../src/tiempo-extra');
  const data = { settings: {}, rates: {
    raids: { enabled: true, amount: 10, seconds: 60, minAmount: 5, proportional: false },
    follows: { enabled: true, seconds: 30, maxPerHour: 2 },
  }, multiplier: { manual: { active: false }, schedules: [] }, stats: {}, log: [], processed: [], followsVistos: [] };
  let sumado = 0;
  const timer = { ended: false, add: (ms) => { sumado += ms; return ms; } };
  const engine = createEngine({ store: { data, save() {} }, timer, broadcast() {} });
  let reloj = 0;
  const x = crearTiempoExtra({ store: { data }, engine, ahora: () => reloj });
  assert.strictEqual(x.alExtra('channel.raid', { from_broadcaster_user_id: '1', from_broadcaster_user_name: 'Raider', viewers: 25 }).seconds, 120, '25 personas = 2 bloques de 10');
  assert.match(data.log[0].text, /Raider llegó con un raid de 25 personas/);
  assert.strictEqual(x.alExtra('channel.raid', { from_broadcaster_user_id: '2', from_broadcaster_user_name: 'Chico', viewers: 3 }).seconds, 0, 'por debajo del mínimo');
  assert.strictEqual(x.alExtra('channel.raid', { from_broadcaster_user_id: '1', from_broadcaster_user_name: 'Raider', viewers: 25 }), null, 'el mismo canal no suma dos raids seguidos');
  assert.deepStrictEqual(data.processed, [], 'raids y follows no gastan la lista de ids de las donaciones');
  assert.strictEqual(x.alExtra('channel.follow', { user_id: 'a', user_name: 'Ana' }).seconds, 30);
  assert.ok(x.alExtra('channel.follow', { user_id: 'a', user_name: 'Ana' }).duplicate, 'dejar de seguir y volver a seguir no suma de nuevo');
  assert.strictEqual(x.alExtra('channel.follow', { user_id: 'b', user_name: 'Beto' }).seconds, 30);
  assert.strictEqual(x.alExtra('channel.follow', { user_id: 'c', user_name: 'Caro' }), null, 'tope de 2 por hora (protege de bots de follows)');
  reloj += 3600001;
  assert.strictEqual(x.alExtra('channel.follow', { user_id: 'c', user_name: 'Caro' }).seconds, 30, 'pasada la hora vuelve a sumar');
  data.settings.descanso = true; // en descanso no suman, pero igual cuentan para el tope (si no, un bot llenaría el historial)
  assert.strictEqual(x.alExtra('channel.follow', { user_id: 'e', user_name: 'Eva' }).seconds, 0);
  assert.strictEqual(x.alExtra('channel.follow', { user_id: 'f', user_name: 'Fede' }), null);
  data.settings.descanso = false;
  data.rates.follows.enabled = false;
  assert.strictEqual(x.alExtra('channel.follow', { user_id: 'd', user_name: 'Dani' }), null);
  assert.strictEqual(sumado, (120 + 30 * 3) * 1000);
  assert.deepStrictEqual(data.followsVistos, ['a', 'b', 'c', 'e']);
});

test('paleta: solo guarda lo válido, por overlay, y no toca nada si viene un overlay desconocido', () => {
  limpiarDatos();
  const { crearPaleta, limpiar } = require('../src/paleta');
  assert.deepStrictEqual(limpiar({ principal: '#FF0000', claro: 'red', oro: '#12345', plata: ['#aabbcc'], letra_titulo: 'Oswald', letra_texto: 'Comic Sans', escala: '120' }), { principal: '#ff0000', letra_titulo: 'Oswald', escala: 120 });
  assert.deepStrictEqual(limpiar({ escala: 100 }), {}, '100% es lo de fábrica: no se guarda');
  assert.deepStrictEqual(limpiar({ escala: 300 }), {});
  assert.deepStrictEqual(limpiar(null), {});
  fs.writeFileSync(path.join(process.env.DATA_DIR, 'paleta.json'), JSON.stringify({ general: {}, overlays: null })); // archivo dañado
  const avisos = [], rutas = {};
  const p = crearPaleta({ broadcast: (t, d) => avisos.push([t, d]) });
  p.rutas({ get: () => {}, post: (r, fn) => { rutas[r] = fn; } }, (fn) => fn);
  const guardar = (body) => rutas['/api/paleta/guardar']({ body });
  guardar({ general: { principal: '#2a7fff' }, overlays: { '/voz': { letra_texto: 'Poppins' } } });
  assert.throws(() => guardar({ general: {}, overlays: { '/metas': { principal: '#000000' }, '/nada': {} } }), /desconocido/);
  assert.throws(() => guardar({ overlays: { ['__proto__']: { principal: '#000000' } } }), /desconocido/);
  let d = guardar({});
  assert.deepStrictEqual(d.general, { principal: '#2a7fff' }, 'el error no borró el general');
  assert.deepStrictEqual(d.overlays, { '/voz': { letra_texto: 'Poppins' } }, 'ni guardó /metas a medias');
  d = guardar({ overlays: { '/voz': {} } });
  assert.deepStrictEqual(d.overlays, {}, '{} = volver a lo de antes');
  assert.strictEqual(avisos.at(-1)[0], 'paleta');
});

test('paleta: los colores de fábrica del panel son los que de verdad usa cada overlay', () => {
  const { FABRICA, OVERLAYS } = require('../src/paleta');
  const marca = fs.readFileSync(path.join(__dirname, '../public/marca.css'), 'utf8');
  assert.deepStrictEqual(Object.keys(FABRICA).sort(), Object.keys(OVERLAYS).sort());
  for (const [ruta, colores] of Object.entries(FABRICA)) {
    const html = fs.readFileSync(path.join(__dirname, '../public', ruta.slice(1) + '.html'), 'utf8');
    const css = html + (/href="\/?marca\.css"/.test(html) ? marca : '');
    for (const [k, hex] of Object.entries(colores)) {
      const corto = hex === '#ffffff' ? '(#ffffff|#fff)' : hex;
      assert.match(css, new RegExp(`var\\(--pal-${k}, ${corto}\\)`, 'i'), `${ruta}: ${k} de fábrica ${hex} no está en su CSS`);
    }
    // al revés: todo color de la paleta que usa el overlay se puede cambiar desde su panel
    for (const [, k] of css.matchAll(/var\(--pal-(principal|claro|oscuro|texto|oro|plata),/g)) assert.ok(k in colores, `${ruta} usa --pal-${k} pero no está en FABRICA`);
  }
});

test('trivia: la respuesta tiene que ser la correcta (solo da igual mayúsculas y tildes)', () => {
  const { coincide, pista } = require('../src/trivia-preguntas');
  const p = { respuesta: 'Reina', tambien_vale: ['Queen'] };
  for (const t of ['Reina', 'reina', 'REINA', ' reina ', 'réina', 'Queen', 'reina!']) assert.ok(coincide(t, p), t);
  for (const t of ['la reina', 'reinas', 'rein', 'reina de corazones', '', 'una reina']) assert.ok(!coincide(t, p), t);
  assert.ok(coincide('jupiter', { respuesta: 'Júpiter', tambien_vale: [] }));
  assert.ok(!coincide('1.968', { respuesta: '1968', tambien_vale: [] }));
  assert.strictEqual(pista('Buenos Aires', 0), '______ _____');
  assert.strictEqual(pista('Buenos Aires', 1), 'B_____ A____');
  assert.ok(/^B.*A/.test(pista('Buenos Aires', 2)) && pista('Buenos Aires', 2).includes('_'), 'nivel 2 destapa más pero no todo');
  assert.strictEqual(pista('V-Bucks', 1), '_-B____', 'los signos se ven tal cual');
  for (const r of ['3', 'Fe', 'Au', '12']) assert.ok(!/[\p{L}\p{N}]/u.test(pista(r, 2)), `la pista no regala "${r}"`);
  assert.strictEqual(pista('1968', 2), '1___', 'nunca más de un tercio');
});

test('trivia: bancos sin respuestas con artículo ni formas que no valen', () => {
  const { normal, BANCOS } = require('../src/trivia-preguntas');
  for (const b of Object.keys(BANCOS)) {
    const { preguntas } = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'trivia', b + '.json'), 'utf8'));
    assert.ok(preguntas.length > 100, b);
    const ids = new Set();
    for (const p of preguntas) {
      assert.ok(!ids.has(p.id), 'id repetido ' + p.id); ids.add(p.id);
      assert.ok(p.pregunta && p.respuesta && [1, 2, 3].includes(p.dificultad) && p.incorrectas.length === 3, p.id);
      const formas = [p.respuesta, ...p.tambien_vale].map(normal);
      assert.ok(formas.every(Boolean) && new Set(formas).size === formas.length, `${p.id}: forma vacía o repetida al comparar`);
      assert.ok(p.tambien_vale.every((a) => normal(a).length >= 2 || normal(p.respuesta).length < 2), `${p.id}: una forma extra de 1 letra se adivina sola`);
      // Con artículo solo si es parte del nombre propio ("El Cairo", "The Finals"), nunca "la reina"; las otras formas, nunca
      assert.ok(!/^(el|la|los|las|the) \S/i.test(p.respuesta) || /^\S+ [\d\W]*[A-ZÁÉÍÓÚÑ]/.test(p.respuesta), `${p.id}: "${p.respuesta}" empieza con artículo`);
      for (const a of p.tambien_vale) assert.ok(!/^(el|la|los|las|the|un|una) /i.test(a), `${p.id}: "${a}" empieza con artículo`);
    }
  }
});

test('trivia: el primero que acierta se lleva los puntos, premio en tiempo opcional y la escena de OBS la prende y apaga', async (t) => {
  limpiarDatos();
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  const { crearTrivia } = require('../src/trivia');
  const chat = [], avisos = [], sumado = [];
  const twitch = { chatOk: true, sendChat: (m) => chat.push(m) };
  const engine = { manualAdjust: (s, texto) => { sumado.push([s, texto]); return { seconds: s }; } };
  const tr = crearTrivia({ twitch, broadcast: (tipo, d) => avisos.push([tipo, d]), engine });
  const rutas = {};
  tr.rutas({ get: (r, fn) => { rutas['GET ' + r] = fn; }, post: (r, fn) => { rutas[r] = fn; } }, (fn) => fn);
  const post = (r, body = {}) => rutas[r]({ body });
  const panel = () => { let out; rutas['GET /api/trivia/panel']({}, { json: (x) => { out = x; } }); return out; };

  post('/api/trivia/config', { bancos: ['cultura-general'], segPregunta: 20, porRonda: 3, premioTiempo: true, segPremio: 45 });
  post('/api/trivia/iniciar', { modo: 'brb' });
  assert.strictEqual(tr.publico().fase, 'intro');
  t.mock.timers.tick(4000);
  let pub = tr.publico();
  assert.strictEqual(pub.fase, 'pregunta');
  assert.strictEqual(pub.pregunta.respuesta, null, 'la respuesta no viaja al overlay mientras se puede responder');
  // las respuestas de 1 o 2 caracteres no dan tiempo (se adivinan): salta hasta una que sí
  for (let i = 0; i < 50 && panel().respuestaActual.split(' · ')[0].replace(/\W/g, '').length <= 2; i++) { post('/api/trivia/saltar'); post('/api/trivia/saltar'); }
  const resp = panel().respuestaActual.split(' · ')[0];
  tr.alChat(mensaje('ana', 'la ' + resp));          // con artículo: no vale
  assert.strictEqual(tr.publico().fase, 'pregunta');
  tr.alChat(mensaje('beto', resp.toUpperCase()));   // la correcta en mayúsculas: vale
  tr.alChat(mensaje('ana', resp));                  // llega tarde
  pub = tr.publico();
  assert.strictEqual(pub.fase, 'respuesta');
  assert.strictEqual(pub.ganador.nombre, 'beto');
  assert.strictEqual(pub.pregunta.respuesta, resp);
  assert.deepStrictEqual(sumado.map((x) => x[0]), [45], 'suma tiempo al reloj una sola vez');
  assert.ok(chat.some((m) => m.includes('@beto acertó')));
  assert.strictEqual(pub.partida[0].login, 'beto');

  // pistas y tiempo agotado
  t.mock.timers.tick(7000); // muestra la respuesta 7 s y pasa a la siguiente
  assert.strictEqual(tr.publico().fase, 'pregunta');
  t.mock.timers.tick(8000);
  assert.ok(tr.publico().pregunta.pista.includes('_'), 'a los 8 de 20 s hay pista');
  t.mock.timers.tick(12000);
  assert.strictEqual(tr.publico().fase, 'respuesta');
  assert.strictEqual(tr.publico().ganador, null);

  // !reportar marca la pregunta; el panel la puede desactivar
  tr.alChat(mensaje('ana', '!reportar'));
  tr.alChat(mensaje('ana', '!reportar'));
  const rep = panel().reportadas;
  assert.strictEqual(rep.length, 1); assert.strictEqual(rep[0].veces, 1, 'una persona cuenta una vez');
  post('/api/trivia/desactivar', { id: rep[0].id, si: true });
  assert.ok(panel().desactivadas.some((d) => d.id === rep[0].id));

  post('/api/trivia/detener');
  assert.strictEqual(tr.publico().activo, false);
  assert.ok(chat.at(-1).includes('Fin de la trivia') && chat.at(-1).includes('beto'));
  assert.strictEqual(panel().ranking[0].login, 'beto', 'queda en el ranking histórico');

  // OBS: al entrar a la escena se prende; al pasar a otra escena con trivia no se corta; al salir se apaga
  post('/api/trivia/escena', { id: 'a', modo: 'brb', activa: true });
  assert.strictEqual(tr.publico().activo, true);
  post('/api/trivia/escena', { id: 'a', modo: 'brb', activa: false });
  post('/api/trivia/escena', { id: 'b', modo: 'empezando', activa: true });
  t.mock.timers.tick(4500);
  assert.strictEqual(tr.publico().activo, true);
  assert.strictEqual(tr.publico().modo, 'empezando');
  post('/api/trivia/escena', { id: 'b', modo: 'empezando', activa: false });
  t.mock.timers.tick(4500);
  assert.strictEqual(tr.publico().activo, false);
  // si la prendes a mano desde el panel, salir de la escena no la apaga
  post('/api/trivia/iniciar', { modo: 'brb' });
  post('/api/trivia/escena', { id: 'c', modo: 'brb', activa: true });
  post('/api/trivia/escena', { id: 'c', modo: 'brb', activa: false });
  t.mock.timers.tick(4500);
  assert.strictEqual(tr.publico().activo, true);
  assert.throws(() => post('/api/trivia/escena', { id: 'x', modo: 'otro', activa: true }), /inválidos/);
  assert.throws(() => post('/api/trivia/escena', { id: 'x', modo: 'constructor', activa: true }), /inválidos/);
  assert.throws(() => post('/api/trivia/iniciar', { modo: 'toString' }), /desconocido/);
  tr.saveNow();
});

test('trivia: no se abusa (intentos, comandos, streamer, chat compartido) y el premio de tiempo tiene reglas', async (t) => {
  limpiarDatos();
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  const { crearTrivia } = require('../src/trivia');
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'bancos-'));
  const P = (id, respuesta, tambien_vale = []) => ({ id, categoria: 'Prueba', dificultad: 2, pregunta: `¿${id}?`, respuesta, tambien_vale, incorrectas: ['a', 'b', 'c'], modo: 'ambos' });
  fs.writeFileSync(path.join(carpeta, 'videojuegos.json'), JSON.stringify({ preguntas: [P('largo', 'Speranza'), P('corto', '7')] }));
  fs.writeFileSync(path.join(carpeta, 'cultura-general.json'), JSON.stringify({ preguntas: [] }));
  const chat = [], sumado = [];
  let noSuma = '';
  const engine = { manualAdjust: (s) => { sumado.push(s); return { seconds: s }; }, porQueNoSuma: () => noSuma };
  const tr = crearTrivia({ twitch: { chatOk: true, sendChat: (m) => chat.push(m) }, broadcast: () => {}, engine, carpetaBancos: carpeta });
  const rutas = {};
  tr.rutas({ get: (r, fn) => { rutas['GET ' + r] = fn; }, post: (r, fn) => { rutas[r] = fn; } }, (fn) => fn);
  const post = (r, body = {}) => rutas[r]({ body });
  const respuesta = () => { let o; rutas['GET /api/trivia/panel']({}, { json: (x) => { o = x; } }); return o.respuestaActual; };
  const lista = () => tr.publico().fase === 'pregunta';
  const hastaQueSalga = (r) => { for (let i = 0; i < 40 && !(lista() && respuesta() === r); i++) post('/api/trivia/saltar'); assert.ok(lista() && respuesta() === r, 'salió ' + r); };

  post('/api/trivia/config', { premioTiempo: true, segPremio: 50, topePremioMin: 1, porRonda: 50, minutosEmpezando: 0 });
  post('/api/trivia/iniciar', { modo: 'empezando' });
  assert.strictEqual(tr.publico().hasta, null, '0 minutos = sin cuenta regresiva');
  t.mock.timers.tick(4000);

  hastaQueSalga('Speranza');
  tr.alChat(mensaje('dueno', 'Speranza', { chatter_user_id: 'dueno' }));
  tr.alChat(mensaje('visita', 'Speranza', { source_broadcaster_user_id: 'otro_canal' }));
  tr.alChat(mensaje('bot', '!Speranza'));
  for (const intento of ['a', 'b', 'c', 'Speranza']) tr.alChat(mensaje('spam', intento)); // el 4.º intento no cuenta
  assert.strictEqual(tr.publico().fase, 'pregunta', 'ni el streamer, ni otro canal, ni un comando, ni el 4.º intento ganan');
  tr.alChat(mensaje('constructor', 'speranza')); // login con nombre de propiedad de Object
  assert.strictEqual(tr.publico().ganador.nombre, 'constructor');
  assert.strictEqual(tr.publico().partida[0].puntos, 2);
  assert.deepStrictEqual(sumado, [50]);

  hastaQueSalga('Speranza'); // el tope de la partida es 1 minuto: quedan 10 s
  tr.alChat(mensaje('ana', 'Speranza'));
  assert.deepStrictEqual(sumado, [50, 10]);
  hastaQueSalga('Speranza');
  tr.alChat(mensaje('ana', 'Speranza'));
  assert.deepStrictEqual(sumado, [50, 10], 'tope alcanzado');

  post('/api/trivia/config', { topePremioMin: 60 });
  hastaQueSalga('7');
  tr.alChat(mensaje('beto', '7'));
  assert.deepStrictEqual(sumado, [50, 10], 'respuestas de 1-2 caracteres no dan tiempo');
  noSuma = 'en descanso';
  hastaQueSalga('Speranza');
  tr.alChat(mensaje('beto', 'Speranza'));
  assert.deepStrictEqual(sumado, [50, 10], 'en descanso no suma');

  // con una sola pregunta disponible no se cuelga
  post('/api/trivia/desactivar', { id: 'corto', si: true });
  for (let i = 0; i < 6; i++) { post('/api/trivia/saltar'); t.mock.timers.tick(100); }
  assert.strictEqual(tr.publico().fase === 'pregunta' || tr.publico().fase === 'respuesta', true);
  // sin preguntas: espera y vuelve sola cuando hay
  post('/api/trivia/desactivar', { id: 'largo', si: true });
  post('/api/trivia/saltar'); post('/api/trivia/saltar');
  assert.strictEqual(tr.publico().fase, 'sinPreguntas');
  post('/api/trivia/desactivar', { id: 'largo', si: false });
  t.mock.timers.tick(5000);
  assert.strictEqual(tr.publico().fase, 'pregunta');

  // la prendió el stream: salir de la escena de OBS también la apaga; al apagar queda el podio un rato
  post('/api/trivia/detener');
  assert.ok(tr.publico().final.tabla.length > 0);
  t.mock.timers.tick(13000);
  assert.strictEqual(tr.publico().final, null);
  tr.alStream(true, false); // con "prender al iniciar el stream" apagado no hace nada
  assert.strictEqual(tr.publico().activo, false);
  post('/api/trivia/config', { alIniciarStream: true });
  tr.alStream(true, false);
  assert.strictEqual(tr.publico().activo, true);
  post('/api/trivia/escena', { id: 'z', modo: 'empezando', activa: false });
  t.mock.timers.tick(4500);
  assert.strictEqual(tr.publico().activo, false);
  tr.saveNow();
});

test('temas: calendario de Argentina (Pascua, Carnaval, Día del Niño) y qué tema toca cada día', () => {
  const t = require('../src/temas');
  const dia = (f) => `${f.getFullYear()}-${f.getMonth() + 1}-${f.getDate()}`;
  assert.deepStrictEqual([2024, 2025, 2026, 2027, 2028].map((y) => dia(t.pascua(y))), ['2024-3-31', '2025-4-20', '2026-4-5', '2027-3-28', '2028-4-16']);
  assert.deepStrictEqual([2026, 2027].map((y) => dia(t.tercerDomingoDeAgosto(y))), ['2026-8-16', '2027-8-15']);
  const casos = { '2027-1-1': 'anionuevo', '2027-2-6': 'carnaval', '2027-2-9': 'carnaval', '2027-2-10': 'sanvalentin', '2027-3-17': 'sanpatricio',
    '2027-3-25': 'pascua', '2027-3-29': 'pascua', '2027-3-30': 'ninguno', '2027-5-25': 'patria', '2027-6-20': 'patria', '2027-7-9': 'patria',
    '2027-8-15': 'nino', '2027-9-21': 'primavera', '2027-10-24': 'halloween', '2027-11-2': 'muertos', '2027-11-3': 'ninguno',
    '2027-12-1': 'navidad', '2027-12-25': 'navidad', '2027-12-26': 'anionuevo' };
  for (const [f, esperado] of Object.entries(casos)) { const [y, m, d] = f.split('-').map(Number); assert.strictEqual(t.temaDeFecha(new Date(y, m - 1, d, 21, 30)), esperado, f); }
  const prox = t.proximos(new Date(2026, 11, 28)).map((p) => [p.tema, dia(new Date(p.desde))]);
  assert.deepStrictEqual(prox, [['carnaval', '2027-2-6'], ['sanvalentin', '2027-2-10'], ['sanpatricio', '2027-3-14']], 'no repite el que ya está y respeta cuál gana');
  // el 14 de febrero siempre es San Valentín, aunque caiga en Carnaval (2026: carnaval del 14 al 17)
  assert.strictEqual(t.temaDeFecha(new Date(2026, 1, 14, 12)), 'sanvalentin');
  assert.strictEqual(t.temaDeFecha(new Date(2026, 1, 15, 12)), 'carnaval');
  // la lista del servidor y la de los overlays son la misma (Navidad y Año Nuevo tienen dibujo propio en temas.js)
  const dibujos = require('../public/temas-dibujos.js');
  assert.deepStrictEqual(Object.keys(t.TEMAS).sort(), ['navidad', 'anionuevo', ...Object.keys(dibujos.DE_CADA_FECHA)].sort());
  assert.deepStrictEqual(Object.keys(dibujos.ACCESORIOS).sort(), Object.keys(dibujos.DE_CADA_FECHA).sort(), 'cada tema tiene su accesorio');
  assert.ok(t.ELEGIBLES.includes('auto') && !t.ELEGIBLES.includes('constructor'));
});

test('rutas abiertas: lo que cargan los overlays para los temas se ve desde OBS en otra PC', () => {
  const { OPEN_PATHS } = require('../src/auth');
  for (const r of ['/temas-dibujos.js', '/temas.js', '/temas.css', '/latido.js', '/api/paleta', '/api/estilo']) assert.ok(OPEN_PATHS.has(r), r);
});
