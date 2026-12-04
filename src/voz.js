// Texto a voz (apagado hasta que lo prendas en el panel).
//  • Bits: si alguien da al menos X bits con mensaje, se lee el mensaje.
//  • Donaciones (Mercado Pago / PayPal): desde X pesos o X dólares se lee su mensaje; si no trae, "Fulano donó $500".
//  • Puntos del canal (opcional, apagado): crea en tu Twitch la recompensa "Texto a voz" con el costo que elijas.
// La voz la genera Windows (las voces instaladas en la PC, gratis y sin internet) y suena en el overlay /voz,
// así el audio pasa por OBS como cualquier fuente. Se guarda en data/voz.json y los audios en data/voz/.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const crypto = require('crypto');
const { cargar, crearGuardado } = require('./guardado');
const { enviarArchivo } = require('./http');
const { quitarLinks } = require('./moderacion');

const DEFAULTS = {
  on: false,
  bits: { on: true, min: 500 },
  ars: { on: true, min: 2000 },   // donaciones en pesos argentinos
  usd: { on: true, min: 3 },      // donaciones en dólares (y otras monedas, convertidas a dólares)
  puntos: { on: false, costo: 5000, titulo: 'Texto a voz', rewardId: '' },
  voz: '',            // nombre de la voz de Windows ('' = la primera en español)
  velocidad: 0,       // -10 (lento) a 10 (rápido)
  volumen: 100,
  maxLetras: 200,
  leerNombre: true,   // "Fulano dice: …"
  filtro: true,       // tapa las palabras del diccionario de moderación
  sinMensaje: true,   // donación sin mensaje → "Fulano donó $500"
};
const ETIQUETA = { bits: 'Bits', mercadopago: 'Mercado Pago', paypal: 'PayPal', puntos: 'Puntos del canal', prueba: 'Prueba' };

// ---------- Generar el audio con Windows (System.Speech) ----------
// El texto va en un archivo aparte y los ajustes en variables de entorno: el comando nunca cambia,
// así nada de lo que escriba alguien en el chat puede ejecutarse.
const SCRIPT = [
  'Add-Type -AssemblyName System.Speech;',
  '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer;',
  'if ($env:VOZ_NOMBRE) { try { $s.SelectVoice($env:VOZ_NOMBRE) } catch {} }',
  'else { $v = $s.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.TwoLetterISOLanguageName -eq "es" } | Select-Object -First 1; if ($v) { $s.SelectVoice($v.VoiceInfo.Name) } }',
  '$s.Rate = [int]$env:VOZ_VEL; $s.Volume = [int]$env:VOZ_VOL;',
  '$s.SetOutputToWaveFile($env:VOZ_SALIDA);',
  '$s.Speak([IO.File]::ReadAllText($env:VOZ_TEXTO, [Text.Encoding]::UTF8));',
  '$s.Dispose();',
].join(' ');
function powershell(script, env, ms = 30000) {
  return new Promise((resolve, reject) => {
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { env: { ...process.env, ...env }, windowsHide: true });
    let out = '', err = '';
    const t = setTimeout(() => { p.kill(); reject(new Error('Windows tardó demasiado en generar la voz')); }, ms);
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
    p.on('error', (e) => { clearTimeout(t); reject(e); });
    p.on('close', (code) => { clearTimeout(t); code === 0 ? resolve(out) : reject(new Error(err.trim().split('\n')[0] || 'código ' + code)); });
  });
}

function crearVoz({ twitch, broadcast, toUsd, censurar }) {
  const config = cargar('voz.json', DEFAULTS);
  const { saveNow } = crearGuardado('voz.json', () => config);
  const audios = () => path.join(process.env.DATA_DIR || path.join(__dirname, '..', 'data'), 'voz');
  const historial = [];
  let cola = Promise.resolve(), recompensa = Promise.resolve();

  // ---------- Armar el texto ----------
  const limpiar = (t, esBits) => quitarLinks(String(t || '').replace(esBits ? /\b[A-Za-z]+\d+\b/g : /$^/, ' ')) // cheermotes (Cheer100…)
    .replace(/[<>{}[\]\\`|^~]/g, ' ')
    .replace(/(.)\1{3,}/g, '$1$1$1') // jajajajajaja → no infinito
    .replace(/\s+/g, ' ').trim();
  const filtrar = (t) => (config.filtro && censurar ? censurar(t) : t);
  function armar(mensaje, esBits = false) {
    let t = filtrar(limpiar(mensaje, esBits));
    if (t.length > config.maxLetras) t = t.slice(0, config.maxLetras).replace(/\s+\S*$/, '') + '…';
    return t;
  }
  // El nombre también lo elige quien dona (PayPal, Mercado Pago): se limpia igual que un mensaje
  const nombre = (n) => filtrar(limpiar(n)).slice(0, 40) || 'Alguien';
  const fmtMonto = (n, cur) => (cur === 'ARS' ? `${Math.round(n)} pesos` : cur === 'USD' ? `${Number(n).toFixed(2).replace(/\.00$/, '')} dólares` : `${n} ${cur}`);

  async function sintetizar(texto) {
    if (process.platform !== 'win32') return null; // fuera de Windows: el overlay usa la voz del navegador
    const dir = audios();
    fs.mkdirSync(dir, { recursive: true });
    const id = Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
    const txt = path.join(dir, id + '.txt'), wav = path.join(dir, id + '.wav');
    fs.writeFileSync(txt, texto, 'utf8');
    try { await powershell(SCRIPT, { VOZ_NOMBRE: config.voz || '', VOZ_VEL: String(config.velocidad), VOZ_VOL: String(config.volumen), VOZ_SALIDA: wav, VOZ_TEXTO: txt }); }
    finally { try { fs.unlinkSync(txt); } catch {} }
    try { // se guardan solo los últimos 30 audios
      const viejos = fs.readdirSync(dir).filter((f) => f.endsWith('.wav')).sort();
      for (const f of viejos.slice(0, Math.max(0, viejos.length - 30))) fs.unlinkSync(path.join(dir, f));
    } catch {}
    return id + '.wav';
  }
  async function voces() {
    if (process.platform !== 'win32') return [];
    const out = await powershell('Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.GetInstalledVoices() | Where-Object { $_.Enabled } | ForEach-Object { $_.VoiceInfo.Name + "|" + $_.VoiceInfo.Culture.Name }', {}, 15000);
    return out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => { const [n, idioma] = l.split('|'); return { nombre: n, idioma }; });
  }

  // ---------- Cola: se generan de a uno y el overlay los reproduce en orden ----------
  function decir({ quien, texto, fuente, detalle, prueba }) {
    const item = { id: crypto.randomBytes(4).toString('hex'), at: Date.now(), quien, texto, fuente, detalle: detalle || '', prueba: !!prueba };
    const hablado = config.leerNombre && quien ? `${quien} dice: ${texto}` : texto;
    cola = cola.then(async () => {
      try { item.audio = await sintetizar(hablado); }
      catch (err) { item.error = err.message; console.error('[Voz] No se pudo generar la voz:', err.message); }
      broadcast('voz', { id: item.id, quien, texto, hablado, fuente, etiqueta: ETIQUETA[fuente] || '', audio: item.audio ? '/voz-audio/' + item.audio : null, volumen: config.volumen });
      console.log(`[Voz] 🔊 ${quien || ''}${detalle ? ' (' + detalle + ')' : ''}: ${texto}`);
    });
    historial.unshift(item); historial.length = Math.min(historial.length, 30);
    return item;
  }

  // Cada aporte que entra al reloj (bits, Mercado Pago, PayPal)
  function alAporte(entry, ev) {
    if (!config.on || !entry || entry.duplicate) return;
    const quien = nombre(entry.user || ev.user);
    if (entry.source === 'bits') {
      if (!config.bits.on || !(entry.amount >= config.bits.min)) return;
      const t = armar(ev.message, true);
      if (t) decir({ quien, texto: t, fuente: 'bits', detalle: `${entry.amount} bits`, prueba: entry.test });
      return;
    }
    if (entry.source !== 'mercadopago' && entry.source !== 'paypal') return;
    const cur = String(entry.currency || '').toUpperCase();
    let alcanza = false;
    if (cur === 'ARS') alcanza = config.ars.on && entry.amount >= config.ars.min;
    else { let usd = cur === 'USD' ? entry.amount : null; try { if (usd == null) usd = toUsd(entry.amount, cur); } catch {} alcanza = config.usd.on && usd != null && usd >= config.usd.min; }
    if (!alcanza) return;
    const t = armar(ev.message), monto = fmtMonto(entry.amount, cur);
    if (t) decir({ quien, texto: t, fuente: entry.source, detalle: monto, prueba: entry.test });
    else if (config.sinMensaje) decir({ quien: '', texto: `${quien} donó ${monto}. ¡Gracias!`, fuente: entry.source, detalle: monto, prueba: entry.test });
  }

  // Canje de la recompensa de los puntos del canal. Si la voz o los puntos están apagados, o el texto
  // queda vacío, se devuelven los puntos (nunca queda un canje colgado).
  async function alCanje(e) {
    if (!config.puntos.rewardId || e.reward?.id !== config.puntos.rewardId) return;
    const quien = nombre(e.user_name || e.user_login);
    const t = config.on && config.puntos.on ? armar(e.user_input) : '';
    try { await twitch.cerrarCanje(config.puntos.rewardId, e.id, !t); } catch (err) { console.error('[Voz] No se pudo cerrar el canje:', err.message); }
    if (t) decir({ quien, texto: t, fuente: 'puntos', detalle: `${config.puntos.costo} puntos` });
    else console.log(`[Voz] Canje de ${quien} devuelto (${!config.on || !config.puntos.on ? 'la voz con puntos está apagada' : 'mensaje vacío'})`);
  }

  // Crea / actualiza / apaga la recompensa en Twitch según el panel (de a una vez: dos clics seguidos no crean dos)
  function sincronizarRecompensa() {
    recompensa = recompensa.catch(() => {}).then(async () => {
      const p = config.puntos, activa = config.on && p.on;
      if (!activa && !p.rewardId) return null;
      if (!twitch.s?.accessToken) throw new Error('Conecta Twitch para usar los puntos del canal');
      const prompt = `Escribe lo que quieres que se lea en voz alta (hasta ${config.maxLetras} letras)`;
      try {
        if (p.rewardId) { await twitch.cambiarRecompensa(p.rewardId, { title: p.titulo, cost: p.costo, is_enabled: activa, prompt }); return p.rewardId; }
      } catch (err) {
        if (!/^404/.test(err.message)) throw err;
        p.rewardId = ''; saveNow(); // la borraron desde Twitch: se crea de nuevo
      }
      if (!activa) return null;
      try { p.rewardId = await twitch.crearRecompensa({ titulo: p.titulo, costo: p.costo, mensaje: prompt }); }
      catch (err) {
        if (/^400/.test(err.message) && /duplicate|exist/i.test(err.message)) throw new Error(`Ya tienes en Twitch una recompensa llamada "${p.titulo}". Ponle otro nombre acá (o borra la vieja en Twitch)`);
        throw err;
      }
      saveNow();
      console.log(`[Voz] Recompensa "${p.titulo}" creada en tus puntos del canal (${p.costo} puntos)`);
      return p.rewardId;
    });
    return recompensa;
  }

  async function setConfig(b = {}) {
    if ('on' in b) config.on = !!b.on;
    for (const k of ['bits', 'ars', 'usd']) if (b[k]) {
      if ('on' in b[k]) config[k].on = !!b[k].on;
      if ('min' in b[k]) config[k].min = Math.max(k === 'bits' ? 1 : 0.01, Number(b[k].min) || config[k].min);
    }
    if (b.puntos) {
      if ('on' in b.puntos) config.puntos.on = !!b.puntos.on;
      if ('costo' in b.puntos) config.puntos.costo = Math.max(1, Math.round(Number(b.puntos.costo)) || 5000);
      if (typeof b.puntos.titulo === 'string' && b.puntos.titulo.trim()) config.puntos.titulo = b.puntos.titulo.trim().slice(0, 45);
    }
    if (typeof b.voz === 'string') config.voz = b.voz.slice(0, 120);
    if ('velocidad' in b) config.velocidad = Math.max(-10, Math.min(10, Math.round(Number(b.velocidad)) || 0));
    if ('volumen' in b) { const v = Math.round(Number(b.volumen)); config.volumen = Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 100; }
    if ('maxLetras' in b) config.maxLetras = Math.max(20, Math.min(450, Math.round(Number(b.maxLetras)) || 200));
    for (const k of ['leerNombre', 'filtro', 'sinMensaje']) if (k in b) config[k] = !!b[k];
    saveNow();
    let aviso = null;
    if (b.puntos || 'on' in b) {
      try { await sincronizarRecompensa(); }
      catch (err) {
        aviso = 'Puntos del canal: ' + err.message + (/^40[13]/.test(err.message) ? ' (reconecta Twitch; los puntos del canal también necesitan que seas afiliado o partner)' : '');
        if (config.puntos.on && !config.puntos.rewardId) { config.puntos.on = false; saveNow(); } // no quedó creada: se muestra apagada
      }
    }
    return { ...getConfig(), aviso };
  }
  const getConfig = () => JSON.parse(JSON.stringify(config));
  const probar = (texto) => decir({ quien: 'Prueba', texto: armar(texto) || 'Esta es una prueba de la voz', fuente: 'prueba', prueba: true });
  const archivo = (n) => { const f = path.basename(String(n || '')); return /^[a-z0-9]+\.wav$/.test(f) ? path.join(audios(), f) : null; };

  function rutas(app, ruta) {
    app.get('/api/voz', (req, res) => res.json({ config: getConfig(), historial: historial.slice(0, 30), windows: process.platform === 'win32', puntosPermiso: twitch.tienePermiso('channel:manage:redemptions') }));
    app.post('/api/voz/config', ruta((req) => setConfig(req.body)));
    app.post('/api/voz/probar', ruta((req) => probar(req.body.texto)));
    app.get('/api/voz/voces', ruta(() => voces()));
    app.get('/voz-audio/:file', (req, res) => enviarArchivo(res, archivo(req.params.file), 'audio/wav'));
  }
  function alExtra(type, e) {
    if (type === 'channel.channel_points_custom_reward_redemption.add') alCanje(e).catch((err) => console.error('[Voz]', err.message));
  }

  return { nombre: 'Voz', alAporte, alExtra, setConfig, getConfig, saveNow, rutas };
}

module.exports = { crearVoz };
