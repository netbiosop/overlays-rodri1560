// ¿El resultado de Spotify/YouTube es la canción que pidieron en el !sr? (sin red: solo texto)
// Se acepta solo si:
//  • están todas las palabras que escribieron (en el título o en el artista),
//  • si escribieron "artista - canción", el artista es ese,
//  • el nombre de la canción no tiene palabras que no pidieron (no otra canción del mismo artista),
//  • no es otra versión (remix, en vivo, karaoke, sped up…) salvo que la pidieran.
// No cuentan: acentos, mayúsculas, apóstrofos ("dont" = "Don't"), puntos ("pimp" = "P.I.M.P."), relleno
// ("official video", "letra", "M/V"…), los invitados ("ft. …"), el álbum ("| …") ni "Remastered 2011".
// Japonés, coreano, ruso, etc. se comparan tal cual. Mejor siempre "artista - canción": así el artista tiene que ser ese
// (no "Queen Tribute Band" ni el canal de quien hizo el cover).

const RELLENO = new Set(['the', 'el', 'la', 'los', 'las', 'de', 'del', 'a', 'y', 'and', 'ft', 'feat', 'featuring', 'con', 'with', 'x', 'vs', 'by',
  'official', 'oficial', 'video', 'videoclip', 'audio', 'lyric', 'lyrics', 'letra', 'music', 'musical', 'hd', 'hq', '4k', 'visualizer', 'visualiser',
  'clip', 'mv', 'topic', 'vevo', 'prod', 'remaster', 'remastered', 'remasterizado', 'remasterizada', 'radio', 'single', 'original', 'mono', 'stereo',
  'deluxe', 'explicit', 'clean', 'version', 'edit', 'vol', 'volume', 'soundtrack', 'vault', 'side', 'from']);
// Otra versión u otra cosa que no es la canción (se mira en todo el título, también entre paréntesis y después de "|")
const VERSIONES = new Set(['remix', 'rmx', 'live', 'vivo', 'directo', 'acoustic', 'acustico', 'acustica', 'unplugged', 'karaoke', 'instrumental', 'cover',
  'sped', 'speed', 'slowed', 'reverb', 'nightcore', '8d', 'mashup', 'bootleg', 'tribute', 'tributo', 'parody', 'parodia', 'reaction', 'reaccion', 'react',
  'extended', 'demo', 'tutorial', 'lesson', 'piano', 'orchestral', 'concierto', 'concert', 'mix', 'megamix', 'enganchado', 'loop', 'hour', 'hora',
  'album', 'completo', 'completa', 'full', 'mariachi', 'cumbia', 'bachata', 'banda', 'salsa', 'zumba', 'fitness', 'choreography', 'coreografia',
  'dance', 'baile', 'resena', 'review', 'analisis', 'explained', 'documental', 'documentary', 'kid', 'nino', 'performed', 'style', 'estilo', 'imitacion',
  'revival', 'lofi', 'guitar', 'guitarra', 'behind', 'scene', 'vertical', 'rkt', 'guaracha', 'dembow', 'turreo', 'aleteo', 'sad', 'breakdown',
  'cantado', 'sung', 'boosted', 'bass', 'tiktok', 'cantada', 'imitando', 'imitation', 'perreo', 'cachengue', 'ukulele', 'session', 'take', 'outtake', 'rehearsal', 'snl', 'fallon', 'grammy', 'award', 'bbc']);
const SINONIMOS = { pt: 'part', parte: 'part', n: 'y' };
const LETRAS = { ø: 'o', æ: 'ae', ß: 'ss', ł: 'l', đ: 'd' };
const decodificar = (t) => String(t || '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"');
function norm(t) {
  return decodificar(t).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '') // acentos
    .replace(/[øæßłđ]/g, (c) => LETRAS[c])
    .replace(/['’`´]/g, '')                    // Don't → dont
    .replace(/(\p{L})\.(?=\p{L})/gu, '$1')     // P.I.M.P. → pimp
    .replace(/(\p{L})!(?=\p{L})/gu, '$1i')     // P!nk → pink
    .replace(/\$/g, 's').replace(/\bm\/v\b/g, 'mv')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
const raiz = (w) => { w = SINONIMOS[w] || w; return w.length > 3 && /[a-z]s$/.test(w) ? w.slice(0, -1) : w; }; // "sessions" = "session"
const palabras = (t) => norm(t).split(' ').filter(Boolean).map(raiz);
const util = (w) => !RELLENO.has(w);
const utiles = (ws) => { const u = ws.filter(util); return u.length ? u : ws; }; // "la la la": todo es relleno, cuenta igual
const junto = (t) => norm(t).replace(/ /g, '').replace(/^the/, '');
const latino = (w) => /^[\p{Script=Latin}\p{N}]+$/u.test(w);

// Los nombres de un tramo de artista: "KAROL G, Nicki Minaj", "Eslabon Armado y Peso Pluma", "Bad Bunny x Jhay Cortez"
const nombres = (s) => s.split(/\s*,\s*|\s+(?:y|x|&|and|e|\+)\s+/i).map(junto).filter(Boolean);

// Lo que escribió la persona, leído una sola vez
function entenderPedido(texto, alReves = false) {
  const t = String(texto || '').trim(), partes = t.split(/\s+[-–—]\s+/);
  if (alReves) partes.reverse();
  const conArtista = partes.length >= 2;
  const artista = conArtista ? partes[0].replace(/\s(?:ft|feat|featuring)\b.*$/i, '') : '', titulo = conArtista ? partes.slice(1).join(' ') : partes[0]; // "daft punk ft pharrell" → Daft Punk
  const pArtista = conArtista ? utiles(palabras(artista)) : [];
  const pTitulo = utiles(palabras(titulo)), pedidas = [...pArtista, ...pTitulo];
  // el artista entero ("Simon & Garfunkel") o cada uno ("Peso Pluma x Eslabon Armado")
  const pNombres = [junto(artista), ...nombres(artista)];
  return { texto: t, invertido: alReves, conArtista, artista, titulo, pArtista, pTitulo, pNombres, pedidas: new Set(pedidas), lista: pedidas, soloLatino: pedidas.every(latino) };
}

// ---------- El resultado, en partes ----------
const PARENTESIS = /\([^)]*\)|\[[^\]]*\]/g;
const INVITADOS = /^\s*(?:ft|feat|featuring|with|con|prod)\b/i;
const SIN_FROM = /\s+[-–—]\s+from\b.*$|\(from\b[^)]*\)|\[from\b[^\]]*\]/gi; // "- From "8 Mile" Soundtrack": de qué película es, no otra versión
const sinAlbum = (t) => decodificar(t).split(/\s+[|｜]\s+/)[0];
const tramos = (t) => t.replace(PARENTESIS, ' ').split(/\s+[-–—]\s+|\s*:\s+/).map((s) => s.replace(/\s(?:ft|feat|featuring)\b\.?.*$/i, '')).filter((s) => s.trim());
// Canales de YouTube: "BadBunnyPR", "KarolGVEVO", "Queen Official" son del artista; "Queen Tribute Band" no
const esCanal = (nombre, pedido) => nombre === pedido || (nombre.startsWith(pedido) && /^(?:vevo|pr|official|oficial|music|musica|tv|channel|topic)+$/.test(nombre.slice(pedido.length)));
// En Spotify el nombre tiene que ser exacto ("Queen Music" o "Bad Bunny TV" en Spotify son páginas de karaoke o tributo)
const esNombre = (nombre, pedido, youtube) => (youtube ? esCanal(nombre, pedido) : nombre === pedido);

function leerResultado({ titulo, artistas, youtube = false }) {
  const t = sinAlbum(titulo).replace(SIN_FROM, ' ');
  return {
    youtube, titulo, cuerpo: t,
    afuera: t.replace(PARENTESIS, ' '),
    parentesis: [...t.matchAll(PARENTESIS)].map((m) => m[0]),
    tramos: tramos(t), tramosCrudos: t.replace(PARENTESIS, ' ').split(/\s+[-–—]\s+|\s*:\s+/),
    art: palabras(artistas.join(' ')), artistas: artistas.map(junto),
    remaster: /remaster/i.test(titulo),
    // palabras de todo (también el álbum y el artista): para "otra versión"
    //  ("From Barbie The Album" dice de dónde es, no que sea el álbum; "From … Live" sí es en vivo)
    enTitulo: palabras(decodificar(titulo).replace(SIN_FROM, (m) => m.replace(/album|soundtrack/gi, ''))),
  };
}

// ---------- Las reglas ----------
const cuenta = (ws, w) => ws.filter((x) => x === w).length;
const reglas = {
  // todas las palabras que escribieron están (canales tipo "BadBunnyPR" cuentan juntos)
  estaTodo(p, r) {
    const hay = new Set([...palabras(r.cuerpo), ...r.art, ...r.artistas]), juntos = r.artistas.join('') + junto(r.cuerpo);
    if (!p.lista.every((w) => hay.has(w) || (w.length >= 4 && juntos.includes(w)))) return false;
    // con "artista - canción", lo de la canción tiene que estar en el título ("queen - killer queen" no es "Killer" de Queen)
    const enCuerpo = new Set(palabras(r.cuerpo)), cuerpoJunto = junto(r.cuerpo);
    return !p.conArtista || p.pTitulo.every((w) => enCuerpo.has(w) || (w.length >= 4 && cuerpoJunto.includes(w)));
  },
  // "artista - canción": un artista se llama exactamente así (o el título empieza con ese nombre, fuera de paréntesis)
  esElArtista(p, r) {
    if (!p.conArtista) return true;
    const real = (n) => r.artistas.some((a) => esNombre(a, n, r.youtube));
    const [todo, ...cada] = p.pNombres, todos = (f) => f(todo) || (cada.length > 1 && cada.every(f));
    // Spotify dice quién canta: tiene que ser ese (no "Queen Tribute Band"). Al revés ("canción - artista") igual, también en YouTube
    if (!r.youtube || p.invertido) return todos(real);
    // YouTube: el canal suele ser otro (letras, resubidas), así que vale el artista escrito al principio o al final del título
    const enTitulo = r.tramos.length > 1 ? [...nombres(r.tramos[0]), ...nombres(r.tramos.at(-1))] : [];
    return todos((n) => real(n) || enTitulo.includes(n) || (r.tramos.length === 1 && junto(r.afuera).startsWith(n))); // "BTS 'Dynamite' MV"
  },
  // no es otra versión: remix, en vivo, karaoke, tributo, 1 hora… (en el título, el álbum o el artista), salvo que la pidieran
  // y solo tantas veces como la pidieron: "Live Forever - Live" es en vivo (el título y el artista se cuentan aparte: "Banda MS")
  noEsOtraVersion(p, r) {
    return ![r.enTitulo, r.art].some((ws) => ws.some((w) => VERSIONES.has(w) && cuenta(ws, w) > cuenta(p.lista, w)));
  },
  // lo que va entre paréntesis: relleno, invitados o lo pedido. En YouTube nada más ("(Natalia Version)" es un cover);
  // en Spotify también un subtítulo ("Single Ladies (Put a Ring on It)"), pero no otra versión ni un año ("(1986)")
  parentesisLimpios(p, r) {
    return r.parentesis.every((par) => {
      const ws = palabras(par);
      if (INVITADOS.test(par.slice(1))) return r.youtube || ws.every((w) => !util(w) || r.art.includes(w)); // en Spotify el invitado está en los artistas
      if (r.youtube) return ws.every((w) => sirve(p, r, w) || (p.soloLatino && !latino(w)));
      if (ws.every((w) => sirve(p, r, w))) return true;
      if (ws.some((w) => r.art.includes(w) || p.pArtista.includes(w))) return false; // "(Queen Rock Montreal)": del artista, en vivo
      // Spotify: un subtítulo largo vale ("(Are Made of This)"), una versión o un año no ("(Fast)", "(1986)", "(vs …)")
      //  (un lugar, una sesión o una parte no: "(Rock In Rio)", "(Recorded at Maine Road)", "(Desde Bellas Artes)", "(Pts. 6-9)")
      const otraVersion = /^.\s*vs\b/i.test(par) || ws.some((w) => /^\d+$/.test(w) || /^(?:version|ver|edit|mix|at|in|en|desde|from|live|session|recorded|recording|home|studio|demo|take|progress|part|bbc)$/.test(w));
      return !otraVersion && ws.filter(util).length >= 3;
    });
  },
  // cada tramo que no es el artista tiene solo lo pedido: "Bad Bunny - NUEVAYoL - Debí Tirar Más Fotos" es otra canción
  tramosLimpios(p, r) {
    // un tramo es "el artista" si es el que pidieron (otro nombre, como el canal de un cover "… - Natalia", cuenta como palabras de más);
    // sin artista pedido, los artistas del resultado. En YouTube basta que empiece con el pedido: "KAROL G, Nicki Minaj - Tusa"
    const conocido = (n) => (p.conArtista ? p.pNombres.includes(n) : r.artistas.some((a) => esNombre(a, n, r.youtube)));
    const esArtista = (s) => { const ns = nombres(s); return ns.every(conocido) || (r.youtube && p.pNombres.includes(ns[0])); };
    const cancion = r.tramos.filter((s) => !esArtista(s));
    const resto = cancion.length ? cancion : r.tramos.slice(-1); // "Iron Maiden - Iron Maiden"
    const invitados = (s) => (s.match(/\s(?:ft|feat|featuring)\b\.?(.*)$/i) || [])[1] || '';
    return resto.every((s) => palabras(s).every((w) => sirve(p, r, w) || (r.youtube && p.soloLatino && !latino(w))))
      && resto.some((s) => palabras(s).some((w) => p.pedidas.has(w)))
      && (r.youtube || r.tramosCrudos.every((s) => palabras(invitados(s)).every((w) => !util(w) || r.art.includes(w)))); // Spotify: "feat. X" es un artista
  },
};
// Una palabra que puede estar sin que la pidan: relleno, el artista pedido (o el de Spotify si no lo escribieron), "2011" de "Remastered 2011"
function sirve(p, r, w) {
  if (p.pedidas.has(w)) return true;
  if (/^\d{4}$/.test(w)) return r.remaster;
  if (!util(w)) return true;
  return p.conArtista ? p.pArtista.includes(w) : r.art.includes(w);
}

// resultado: { titulo, artistas, youtube } (youtube: true para títulos de videos, que se revisan más estricto)
// También al revés ("canción - artista"), que en el chat es común
function coincide(p, resultado) {
  if (!p.pedidas.size) return false;
  const r = leerResultado(resultado), pasa = (q) => Object.values(reglas).every((regla) => regla(q, r));
  return pasa(p) || (p.conArtista && pasa(p.alReves || (p.alReves = entenderPedido(p.texto, true))));
}

module.exports = { coincide, entenderPedido };
