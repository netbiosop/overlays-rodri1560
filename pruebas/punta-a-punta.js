// Prueba de punta a punta: abre el reloj en el puerto 3990 con una carpeta de datos temporal, simula aportes y
// mensajes del chat, y revisa que voz, sorteos, moderación y créditos respondan. Correr con:
//   node pruebas/punta-a-punta.js
// (usa la ruta /api/prueba/chat, que solo existe con RELOJ_PRUEBAS=1)
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');

const PUERTO = 3990, B = `http://127.0.0.1:${PUERTO}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reloj-e2e-'));
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const post = (p, d) => fetch(B + p, { method: 'POST', headers: { 'content-type': 'application/json', origin: B }, body: JSON.stringify(d || {}) }).then((r) => r.json());
const get = (p) => fetch(B + p).then((r) => r.json());
const chat = (login, texto, extra = {}) => post('/api/prueba/chat', { chatter_user_login: login, chatter_user_name: login, chatter_user_id: 'id_' + login, broadcaster_user_id: 'dueno', message_id: 'm' + Math.random(), message: { text: texto }, badges: [], ...extra });

(async () => {
  const reloj = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, RELOJ_PRUEBAS: '1', PORT: String(PUERTO), WEBHOOK_PORT: '3991', NO_OPEN: '1', DATA_DIR: path.join(tmp, 'data'), LOG_DIR: path.join(tmp, 'logs'), BACKUP_DIR: path.join(tmp, 'copias') },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let salida = ''; reloj.stdout.on('data', (d) => (salida += d)); reloj.stderr.on('data', (d) => (salida += d));
  try {
    for (let i = 0; i < 50; i++) { try { await get('/api/version'); break; } catch { await esperar(200); } }

    // Texto a voz
    await post('/api/voz/config', { on: true });
    await post('/api/simulate', { source: 'bits', amount: 600, user: 'Bitero', message: 'Cheer500 hola chat' });
    await post('/api/simulate', { source: 'bits', amount: 100, user: 'Poquito', message: 'no se lee' });
    await esperar(300);
    const voz = await get('/api/voz');
    assert.deepStrictEqual(voz.historial.map((x) => x.texto), ['hola chat']);

    // Moderación sin Twitch conectado (sin permiso de moderar): lo anota pero no lo borra, y el mensaje sigue
    await post('/api/moderacion/config', { on: true });
    await post('/api/creditos/config', { on: true });
    await post('/api/sorteo/abrir', { palabra: '!sorteo' });
    await chat('ana', '!sorteo');
    await chat('troll', '!sorteo forro');
    await chat('beto', '!sorteo');
    await esperar(200);
    const mod = await get('/api/moderacion');
    assert.strictEqual(mod.registro[0].quien, 'troll');
    assert.strictEqual(mod.registro[0].accion, 'sin borrar');
    const sorteo = await get('/api/sorteo');
    assert.deepStrictEqual(sorteo.participantes.map((p) => p.nombre), ['ana', 'troll', 'beto']);
    // girar sin nadie no cierra el sorteo
    await post('/api/sorteo/quitar', { nombre: 'ana' }); await post('/api/sorteo/quitar', { nombre: 'troll' }); await post('/api/sorteo/quitar', { nombre: 'beto' });
    const vacio = await post('/api/sorteo/girar');
    assert.ok(vacio.error && (await get('/api/sorteo')).abierto, 'sigue abierto');
    await chat('ana', '!sorteo'); await chat('beto', '!sorteo');

    // Sorteo: girar y que quede el ganador
    await post('/api/sorteo/config', { giroSeg: 3 });
    await post('/api/sorteo/girar');
    await esperar(3600);
    assert.ok((await get('/api/sorteo')).ganador, 'hay ganador');

    // Páginas abiertas para OBS y paneles cerrados desde otra red (acá todo es local: deben responder)
    for (const p of ['/voz', '/ruleta', '/creditos', '/voz-panel', '/sorteos-panel', '/moderacion-panel', '/creditos-panel', '/menu']) {
      const r = await fetch(B + p); assert.strictEqual(r.status, 200, p);
    }
    console.log('✔ Punta a punta: voz, moderación, sorteos y créditos funcionan');
  } catch (err) {
    console.error('✖', err.message, '\n--- reloj ---\n' + salida.split('\n').slice(-30).join('\n'));
    process.exitCode = 1;
  } finally {
    reloj.kill();
    await esperar(300);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})();
