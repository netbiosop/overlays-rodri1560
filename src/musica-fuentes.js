// De dónde sale la música: Spotify (tu cuenta Premium, conectada con PKCE) y YouTube (clave gratuita o links).
// Lo usa src/musica.js; acá no hay cola ni chat, solo hablar con Spotify y YouTube.
//  • Toda consulta tiene un tiempo máximo (8 s): si Spotify o YouTube se cuelgan, la cola no se traba.
//  • Si Spotify rechaza el permiso (401) se renueva una vez y se reintenta; si lo revocaste, queda desconectado.
//  • Las búsquedas de YouTube se recuerdan 24 h y cada persona tiene un tope por día (cuidan el cupo gratis).
const crypto = require('crypto');
const { coincide, entenderPedido } = require('./musica-coincide');

const SCOPES = 'streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state'; // las tres primeras las pide el reproductor web de Spotify
const ESPERA_MS = 8000;
const BUSQUEDAS_YT_POR_DIA = 5; // por persona (tú y los mods sin tope)
const MAX_VIDEO_MS = 15 * 60000; // al buscar por nombre: más largo no es una canción (loops, álbumes enteros)
const canal = (t) => String(t || '').replace(/ - Topic$/, '');

// ---------- Links ----------
function leerLink(texto) {
  const t = String(texto || '').trim();
  let m = t.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/([A-Za-z0-9]{22})/) || t.match(/^spotify:track:([A-Za-z0-9]{22})$/);
  if (m) return { fuente: 'spotify', id: m[1] };
  m = t.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/|music\.youtube\.com\/watch\?(?:.*&)?v=)([A-Za-z0-9_-]{11})/);
  if (m) return { fuente: 'youtube', id: m[1] };
  return null;
}
// Lista para la música de fondo: playlist o álbum de Spotify, o playlist de YouTube
function leerLista(texto) {
  const t = String(texto || '').trim();
  let m = t.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(playlist|album)\/([A-Za-z0-9]{22})/) || t.match(/^spotify:(playlist|album):([A-Za-z0-9]{22})$/);
  if (m) return { fuente: 'spotify', ref: `spotify:${m[1]}:${m[2]}` };
  m = t.match(/[?&]list=([A-Za-z0-9_-]{10,64})/);
  if (m) return { fuente: 'youtube', ref: m[1] };
  return null;
}
// Duración ISO 8601 de YouTube (PT4M13S) → ms
const isoMs = (d) => { const m = String(d || '').match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); return m ? ((+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0)) * 1000 : 0; };

// Error con el código HTTP, para que la cola sepa si esperar (reproductor cerrado, Spotify caído) o saltar
const error = (msg, status) => Object.assign(new Error(msg), { status });

function crearFuentes({ store, puerto }) {
  // claves en data/subaton.json → secrets (no van a GitHub)
  store.data.secrets.spotify ||= { clientId: '', access: '', refresh: '', expira: 0, nombre: '' };
  store.data.secrets.youtube ||= { key: '' };
  const sp = () => store.data.secrets.spotify, yt = () => store.data.secrets.youtube;
  const redirectUri = () => `http://127.0.0.1:${puerto}/auth/spotify/callback`;
  let pkce = null, refrescando = null, generacion = 0;
  const cacheYt = new Map(), cupoYt = new Map(); // búsqueda → { id, at } · login → { dia, n }

  const pedir = (url, op = {}) => fetch(url, { ...op, signal: AbortSignal.timeout(ESPERA_MS) })
    .catch((err) => { throw error(err.name === 'TimeoutError' ? 'no respondió a tiempo' : 'sin conexión', 0); });

  // ---------- Spotify: conexión ----------
  function urlConectar(clientId) {
    const id = String(clientId || sp().clientId || '').trim();
    if (!/^[a-f0-9]{32}$/i.test(id)) throw new Error('Pega el Client ID de tu app de Spotify (32 letras y números)');
    sp().clientId = id; store.save();
    const verifier = crypto.randomBytes(48).toString('base64url');
    pkce = { verifier, state: crypto.randomBytes(16).toString('hex'), at: Date.now() };
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
    return 'https://accounts.spotify.com/authorize?' + new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: redirectUri(), code_challenge_method: 'S256', code_challenge: challenge, scope: SCOPES, state: pkce.state });
  }
  async function pedirToken(params) {
    const gen = generacion;
    const r = await pedir('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: sp().clientId, ...params }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (j.error === 'invalid_grant' && params.grant_type === 'refresh_token') { desconectar(); throw error('Spotify quitó el permiso: vuelve a conectar Spotify en el panel', 401); }
      throw error(j.error_description || j.error || 'Spotify respondió ' + r.status, r.status);
    }
    if (gen !== generacion) throw error('Spotify se desconectó', 401); // desconectaste mientras se renovaba: no se vuelve a guardar
    const s = sp();
    s.access = j.access_token; s.expira = Date.now() + (j.expires_in - 60) * 1000;
    if (j.refresh_token) s.refresh = j.refresh_token;
    store.save();
  }
  async function alVolver(q) {
    if (q.error) throw new Error(q.error === 'access_denied' ? 'Cancelaste la conexión' : 'Spotify no aceptó la conexión');
    if (!pkce || q.state !== pkce.state || Date.now() - pkce.at > 15 * 60000) throw new Error('La conexión expiró, inténtalo de nuevo desde el panel');
    const { verifier } = pkce; pkce = null;
    await pedirToken({ grant_type: 'authorization_code', code: String(q.code || ''), redirect_uri: redirectUri(), code_verifier: verifier });
    const yo = await spotify('GET', '/me');
    sp().nombre = yo.display_name || yo.id; store.save();
    console.log(`[Música] 🎵 Spotify conectado: ${sp().nombre}`);
    return sp().nombre;
  }
  function desconectar() {
    generacion++;
    Object.assign(sp(), { access: '', refresh: '', expira: 0, nombre: '' }); store.save();
  }
  // Un solo refresco a la vez (Spotify cambia el refresh token en cada uso: dos juntos se pisarían)
  async function tokenSpotify(forzar = false) {
    if (!sp().refresh) throw error('Spotify no está conectado', 401);
    if (!forzar && sp().access && Date.now() < sp().expira) return sp().access;
    refrescando ||= pedirToken({ grant_type: 'refresh_token', refresh_token: sp().refresh }).finally(() => { refrescando = null; });
    await refrescando;
    return sp().access;
  }
  async function spotify(metodo, ruta, cuerpo, reintento = false) {
    const token = await tokenSpotify(reintento);
    const r = await pedir('https://api.spotify.com/v1' + ruta, { method: metodo, headers: { Authorization: 'Bearer ' + token, ...(cuerpo ? { 'Content-Type': 'application/json' } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
    if (r.status === 401 && !reintento) return spotify(metodo, ruta, cuerpo, true); // permiso vencido antes de tiempo: se renueva y se reintenta una vez
    if (r.status === 204 || r.status === 202) return {};
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw error(`Spotify: ${j.error?.message || r.status}`, r.status);
    return j;
  }
  const deSpotify = (t) => {
    if (t.is_playable === false) throw new Error('esa canción no está disponible en tu país');
    return { fuente: 'spotify', ref: t.uri, titulo: t.name, artista: (t.artists || []).map((a) => a.name).join(', '), portada: t.album?.images?.at(-2)?.url || t.album?.images?.[0]?.url || '', duracionMs: t.duration_ms || 0 };
  };
  // Tocar en el reproductor del reloj: una canción (uri) o una lista de fondo (lista: empieza en un tema al azar,
  // sigue en orden aleatorio y vuelve a empezar al terminar).
  // Si falla, el error dice qué hacer (err.tipo):
  //   'sinDispositivo' Spotify no encuentra el reproductor (se intenta 2 veces: recién activado tarda un momento)
  //   'reintentar'     Spotify caído, lento, con demasiados pedidos o con una traba pasajera: probar de nuevo en un rato
  //   'permiso'        Spotify sin conectar o te quitó el permiso: hace falta reconectarlo en el panel
  //   'cancion'        esa canción no se puede (hay que pasar a la siguiente)
  // (403 también lo usa Spotify para trabas pasajeras: se reintenta; 401 después de renovar el permiso = hay que reconectar)
  const tipoDe = (st) => (st === 404 ? 'sinDispositivo' : st === 401 ? 'permiso' : st === 0 || st === 403 || st === 429 || st >= 500 ? 'reintentar' : 'cancion');
  async function tocar(dispositivo, { uri, lista, posicionMs = 0 }) {
    const d = encodeURIComponent(dispositivo);
    for (let intento = 0; ; intento++) {
      try {
        if (lista) {
          let offset;
          try { // un tema al azar para empezar (si no se puede leer la lista, empieza en el primero)
            const [, tipo, id] = lista.split(':');
            const j = await spotify('GET', tipo === 'album' ? `/albums/${id}?fields=total_tracks` : `/playlists/${id}?fields=tracks.total`);
            const total = tipo === 'album' ? j.total_tracks : j.tracks?.total;
            if (total > 1) offset = { position: Math.floor(Math.random() * total) };
          } catch {}
          await spotify('PUT', `/me/player/shuffle?state=true&device_id=${d}`).catch(() => {});
          await spotify('PUT', `/me/player/play?device_id=${d}`, { context_uri: lista, ...(offset ? { offset } : {}) });
          await spotify('PUT', `/me/player/repeat?state=context&device_id=${d}`).catch(() => {});
        } else await spotify('PUT', `/me/player/play?device_id=${d}`, { uris: [uri], position_ms: Math.max(0, Math.round(posicionMs)) });
        return;
      } catch (err) {
        err.tipo = tipoDe(err.status ?? 0);
        if (err.tipo === 'sinDispositivo' && !intento) { await new Promise((r) => setTimeout(r, 1500)); continue; }
        throw err;
      }
    }
  }

  // ---------- YouTube ----------
  async function youtube(ruta, params) {
    const r = await pedir(`https://www.googleapis.com/youtube/v3/${ruta}?` + new URLSearchParams({ ...params, key: yt().key }));
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw error(j.error?.errors?.[0]?.reason === 'quotaExceeded' ? 'se acabaron las búsquedas de YouTube por hoy (pega un link)' : 'YouTube no respondió bien', r.status);
    return j;
  }
  async function videoYoutube(id) {
    if (!yt().key) { // sin clave: título con oEmbed; la duración la avisa el reproductor al empezar
      const r = await pedir('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id));
      if (!r.ok) throw new Error('ese video no existe o no se puede reproducir fuera de YouTube');
      const j = await r.json();
      return { fuente: 'youtube', ref: id, titulo: j.title, artista: j.author_name || '', portada: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`, duracionMs: 0 };
    }
    const v = (await videosYoutube([id]))[0];
    if (!v) throw new Error('ese video no existe');
    if (v.status?.embeddable === false) throw new Error('ese video no se puede reproducir fuera de YouTube');
    if (v.snippet?.liveBroadcastContent && v.snippet.liveBroadcastContent !== 'none') throw new Error('no se pueden pedir transmisiones en vivo');
    if (!isoMs(v.contentDetails?.duration)) throw new Error('no se pudo saber cuánto dura ese video');
    return deYoutube(v);
  }
  const videosYoutube = async (ids) => (await youtube('videos', { part: 'snippet,contentDetails,status', id: ids.join(',') })).items || [];
  const deYoutube = (v) => ({ fuente: 'youtube', ref: v.id, titulo: v.snippet.title, artista: canal(v.snippet.channelTitle), portada: v.snippet.thumbnails?.medium?.url || '', duracionMs: isoMs(v.contentDetails?.duration) });
  // null = YouTube respondió pero no está (también se recuerda 24 h: repetir el mismo pedido no gasta cupo)
  async function buscarYoutube(p, login, libre) {
    const clave = p.texto.toLowerCase(), hoy = new Date().toDateString();
    const c = cacheYt.get(clave);
    if (c && Date.now() - c.at < 86400000) return c.id ? videoYoutube(c.id) : null;
    if (!libre) {
      const u = cupoYt.get(login);
      const n = u && u.dia === hoy ? u.n : 0;
      if (n >= BUSQUEDAS_YT_POR_DIA) throw new Error(`ya hiciste ${BUSQUEDAS_YT_POR_DIA} búsquedas en YouTube hoy: pega un link`);
      cupoYt.set(login, { dia: hoy, n: n + 1 });
      for (const [k, v] of cupoYt) if (v.dia !== hoy) cupoYt.delete(k);
    }
    // trae 5 resultados (cuesta lo mismo que 1), se queda con los que son la canción pedida
    // y de esos el primero que dure como una canción (no un loop de 1 hora ni un álbum entero)
    const j = await youtube('search', { part: 'snippet', type: 'video', maxResults: '5', videoEmbeddable: 'true', q: p.texto });
    const ids = (j.items || []).filter((x) => coincide(p, { titulo: x.snippet?.title || '', artistas: [canal(x.snippet?.channelTitle)], youtube: true })).map((x) => x.id?.videoId).filter(Boolean);
    const v = ids.length ? (await videosYoutube(ids)).find((x) => x.status?.embeddable !== false && x.snippet?.liveBroadcastContent === 'none' && isoMs(x.contentDetails?.duration) > 0 && isoMs(x.contentDetails?.duration) <= MAX_VIDEO_MS) : null;
    cacheYt.set(clave, { id: v?.id || null, at: Date.now() });
    if (cacheYt.size > 500) cacheYt.delete(cacheYt.keys().next().value);
    return v ? deYoutube(v) : null;
  }
  // null = Spotify respondió pero no está. Primero con los campos exactos ("artista - canción"); si no, la búsqueda común
  // (por si lo escribieron al revés, "canción - artista", o con invitados en el artista).
  async function buscarSpotify(p) {
    const consultas = p.conArtista ? [`track:${p.titulo} artist:${p.artista}`, p.texto] : [p.texto];
    let bloqueada = false;
    for (const q of consultas) {
      const j = await spotify('GET', '/search?' + new URLSearchParams({ q, type: 'track', limit: '10', market: 'from_token' }));
      const iguales = (j.tracks?.items || []).filter((x) => coincide(p, { titulo: x.name, artistas: (x.artists || []).map((a) => a.name) }));
      const t = iguales.find((x) => x.is_playable !== false);
      if (t) return deSpotify(t);
      bloqueada ||= iguales.length > 0;
    }
    if (bloqueada) throw new Error('está en Spotify pero no se puede escuchar en tu país');
    return null;
  }

  // ---------- Buscar lo que pidieron ----------
  // Prueba en las dos (si una falla, la otra igual busca). Si no está, el error trae noEsta (dónde se buscó) y fallas (por qué no en la otra).
  async function buscar(texto, { primero = 'spotify', login = '', libre = false } = {}) {
    const link = leerLink(texto);
    if (link?.fuente === 'spotify') return deSpotify(await spotify('GET', `/tracks/${link.id}?market=from_token`));
    if (link?.fuente === 'youtube') return videoYoutube(link.id);
    const q = String(texto || '').trim().slice(0, 120);
    if (!q) throw new Error('escribe el nombre de la canción o pega un link');
    const conSpotify = !!sp().refresh, conYoutube = !!yt().key;
    if (!conSpotify && !conYoutube) throw new Error('para buscar por nombre hay que conectar Spotify o poner la clave de YouTube (con links de YouTube funciona igual)');
    const p = entenderPedido(q), noEsta = [], fallas = [];
    if (!p.pedidas.size) throw new Error('escribe el nombre de la canción o pega un link'); // solo emojis o signos: no gasta búsquedas
    const orden = (primero === 'youtube' ? ['YouTube', 'Spotify'] : ['Spotify', 'YouTube']).filter((f) => (f === 'Spotify' ? conSpotify : conYoutube));
    for (const f of orden) {
      try {
        const r = f === 'Spotify' ? await buscarSpotify(p) : await buscarYoutube(p, login, libre);
        if (r) return r;
        noEsta.push(f);
      } catch (err) { fallas.push(err.message.includes(f) ? err.message : `${f}: ${err.message}`); }
    }
    // no está: dónde se buscó (noEsta) y, si una no pudo buscar, por qué (fallas). Si ninguna pudo, solo los motivos.
    if (!noEsta.length) throw new Error(fallas.join('; '));
    throw Object.assign(new Error('no está'), { noEsta, fallas }); // el mensaje para el chat lo arma la cola
  }

  const estado = () => ({ spotify: { clientId: sp().clientId, conectado: !!sp().refresh, nombre: sp().nombre, redirect: redirectUri() }, youtube: { conClave: !!yt().key } });
  function setClaveYoutube(key) { yt().key = String(key || '').trim(); store.save(); }

  return { buscar, tocar, tokenSpotify, urlConectar, alVolver, desconectar, estado, setClaveYoutube };
}

module.exports = { crearFuentes, leerLink, leerLista };
