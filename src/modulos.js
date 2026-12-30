// Módulos que aparecen en el menú principal (/menu).
// Para agregar un módulo nuevo: suma un objeto a esta lista y reinicia el programa.
//   id        identificador único (sin espacios)
//   nombre    título de la tarjeta
//   icono     un emoji
//   color     color de acento de la tarjeta
//   desc      una línea que explica para qué sirve
//   panel     página donde se configura (se abre al tocar la tarjeta)
//   overlays  fuentes de navegador para OBS: { nombre, url, tam }
//   proximamente: true  → tarjeta en gris, todavía sin panel
// Y lo que necesita el resto del programa (todo sale de acá: no hay otras listas que tocar):
//   archivo   su archivo en data/ (entra en las copias de seguridad)
//   github    false → la copia en GitHub no lo sube (tiene claves o datos personales)
//   eventos   avisos en vivo que reciben sus overlays
//   abiertas  rutas que los overlays leen sin iniciar sesión (las páginas de "overlays" ya se abren solas;
//             una ruta terminada en "/" abre todo lo que empieza así)
const MODULOS = [
  {
    id: 'reloj',
    archivo: 'subaton.json', eventos: ['state', 'added', 'sound', 'shutdown', 'recargar', 'estilo'], abiertas: ['/sounds.js', '/sonidos/', '/burbujas.css'],
    nombre: 'Reloj Subatón',
    icono: '⏱️',
    color: '#f3e6cc',
    desc: 'El reloj, multiplicadores, tiempo que suma cada cosa, sonidos del overlay, historial y pruebas.',
    panel: '/panel',
    overlays: [
      { nombre: 'Reloj (alineado a la izquierda)', url: '/overlay?align=left&pops=right', tam: '900 × 150' },
      { nombre: '🎆 Cuenta regresiva a Año Nuevo (pantalla completa; ?prueba=20 para probarla)', url: '/cuenta-regresiva', tam: '1920 × 1080' },
    ],
  },
  {
    id: 'metacola',
    // /api/metacola es lo público (total y %); la lista de quién donó es /api/metacola/admin, solo con sesión
    archivo: 'metacola.json', eventos: ['metacola'], abiertas: ['/api/metacola', '/metacola-sonido.js'],
    nombre: 'Meta de la lata',
    icono: '🥤',
    color: '#e31b23',
    desc: 'La barra de vidrio que se llena de cola: suma sola cada donación, bits y sub, y en cada 10% aparece la lata que se destapa y sirve.',
    panel: '/metacola-panel',
    overlays: [{ nombre: 'Barra de meta con lata (pantalla completa)', url: '/metacola', tam: '1920 × 1080' }],
  },
  {
    id: 'podio',
    archivo: 'podio.json', eventos: ['podio'], abiertas: ['/api/podio', '/iconos.js', '/marca.css', '/burbujas.css'],
    nombre: 'Podio y Metas del mes',
    icono: '🏆',
    color: '#FFD54A',
    desc: 'Top donadores, subs regaladas y bits del mes, metas que se llenan solas y los reyes del mes pasado.',
    panel: '/podio-panel',
    overlays: [
      { nombre: 'Metas del mes', url: '/metas', tam: '306 × 210' },
      { nombre: 'Podio del mes', url: '/podio', tam: '306 × 215' },
      { nombre: 'Top General', url: '/top-general', tam: '306 × 215' },
      { nombre: 'Reyes del mes pasado', url: '/reyes', tam: '640 × 110' },
    ],
  },
  {
    id: 'lluvia',
    // /patitos solo redirige a /lluvia: las fuentes de OBS con la dirección vieja siguen andando
    eventos: ['aporte'], abiertas: ['/patitos', '/patitos.html'],
    nombre: 'Lluvia de latas y botellas',
    icono: '🥫',
    color: '#ff4d55',
    desc: 'Cuando donan por Mercado Pago caen latas de cola y por PayPal botellas, y se apilan abajo mezcladas (1 por dólar).',
    panel: '/podio-panel#lluvia',
    overlays: [{ nombre: 'Lluvia de latas y botellas (pantalla completa)', url: '/lluvia', tam: '1920 × 1080' }],
  },
  {
    id: 'codigo',
    archivo: 'codigo.json', eventos: ['codigo'], abiertas: ['/api/codigo'],
    nombre: 'Código de creador',
    icono: '⭐',
    color: '#e31b23',
    desc: 'Tarjeta animada "Apoya a un creador" (Fortnite en Epic y otras plataformas) y cinta de noticias abajo, cada X minutos.',
    panel: '/codigo-panel',
    overlays: [
      { nombre: 'Tarjeta "Apoya a un creador"', url: '/codigo-tarjeta', tam: '520 × 230' },
      { nombre: 'Cinta de noticias (abajo, todo el ancho)', url: '/codigo-cinta', tam: '1920 × 60' },
    ],
  },
  {
    id: 'hype',
    archivo: 'hype.json', eventos: ['hype'], abiertas: ['/api/hype', '/hype-analisis.js', '/hype-temas.js', '/temas-3d.js'],
    nombre: 'Camión del hype',
    icono: '🚚',
    color: '#ff7a1a',
    desc: 'Cuando arranca el Hype Train en Twitch entra el camión repartidor de cola: en cada nivel se le carga otra caja, con un festejo distinto y más música.',
    panel: '/hype-panel',
    overlays: [{ nombre: 'Camión del hype (pantalla completa)', url: '/hype', tam: '1920 × 1080' }],
  },
  {
    id: 'diagnostico',
    eventos: ['debug-revisar'],
    nombre: 'Debug de overlays',
    icono: '🩺',
    color: '#ff9f43',
    desc: '¿Un overlay no aparece en OBS? Muestra cuáles están corriendo, los recarga y, conectado a OBS, arregla solo los que fallan.',
    panel: '/diagnostico',
    overlays: [],
  },
  {
    id: 'discord',
    archivo: 'discord.json', github: false,
    nombre: 'Rangos en Discord',
    icono: '🎖️',
    color: '#5865f2',
    desc: 'Da roles en tu servidor de Discord a donadores, subs regaladas, bits, suscriptores y Top del mes. Se renuevan cada mes.',
    panel: '/discord-panel',
    overlays: [],
  },
  {
    id: 'multichat',
    archivo: 'multichat.json', github: false,
    nombre: 'Multichat',
    icono: '🗨️',
    color: '#53fc18',
    desc: 'Para ti: lee en un solo lugar lo que te escriben en Twitch, Kick, YouTube y TikTok (todo junto o una columna por plataforma).',
    panel: '/multichat',
    overlays: [],
  },
  {
    id: 'automensajes',
    archivo: 'automensajes.json',
    nombre: 'Mensajes automáticos',
    icono: '💬',
    color: '#5ab0ff',
    desc: 'Un mensaje con emotes en tu chat cada 10 minutos. Se prende con "activar bot" en el chat o con el botón del panel.',
    panel: '/automensajes-panel',
    overlays: [],
  },
  {
    id: 'voz',
    archivo: 'voz.json', eventos: ['voz'], abiertas: ['/voz-audio/'],
    nombre: 'Texto a voz',
    icono: '🔊',
    color: '#ff7ac6',
    desc: 'Lee en voz alta los mensajes de bits y donaciones desde el monto que elijas (pesos o dólares). Opcional: con los puntos del canal.',
    panel: '/voz-panel',
    overlays: [{ nombre: 'Voz (con "Controlar el audio a través de OBS")', url: '/voz', tam: '900 × 200' }],
  },
  {
    id: 'musica',
    archivo: 'musica.json', github: false, eventos: ['musica'], abiertas: ['/api/musica/actual'], // la cola tiene nombres del chat
    nombre: 'Pedidos de música',
    icono: '🎵',
    color: '#1db954',
    desc: '!sr en el chat con Spotify (tu cuenta Premium, sin abrir la app) y YouTube. Una sola cola, overlay de "sonando ahora".',
    panel: '/musica-panel',
    overlays: [{ nombre: 'Sonando ahora', url: '/musica', tam: '700 × 160' }],
  },
  {
    id: 'sorteos',
    archivo: 'sorteos.json', eventos: ['sorteo'], abiertas: ['/api/sorteo'],
    nombre: 'Sorteos',
    icono: '🎡',
    color: '#ffcc4d',
    desc: 'Sorteos con !sorteo en el chat y una ruleta animada. Los subs de nivel 2 y 3 tienen más chances.',
    panel: '/sorteos-panel',
    overlays: [{ nombre: 'Ruleta del sorteo', url: '/ruleta', tam: '800 × 800' }],
  },
  {
    id: 'trivia',
    archivo: 'trivia.json', eventos: ['trivia'], abiertas: ['/api/trivia'], // /api/trivia/escena solo desde esta PC (OBS) o con sesión
    nombre: 'Trivia',
    icono: '🧠',
    color: '#4dd2ff',
    desc: 'Trivia en el chat para el inicio del stream o cuando vas al baño: videojuegos (los más vistos en Twitch) y cultura general.',
    panel: '/trivia-panel',
    overlays: [
      { nombre: 'Trivia · Empezando (pantalla completa, con cuenta regresiva)', url: '/trivia?modo=empezando', tam: '1920 × 1080' },
      { nombre: 'Trivia · Vuelvo enseguida (pantalla completa)', url: '/trivia?modo=brb', tam: '1920 × 1080' },
    ],
  },
  {
    id: 'moderacion',
    archivo: 'moderacion.json',
    nombre: 'Moderación automática',
    icono: '🛡️',
    color: '#ff8f5a',
    desc: 'Borra mensajes con palabras prohibidas (diccionario editable) y da timeout si reinciden. Opcional: links y mayúsculas.',
    panel: '/moderacion-panel',
    overlays: [],
  },
  {
    id: 'creditos',
    archivo: 'creditos.json', eventos: ['creditos'], abiertas: ['/api/creditos'],
    nombre: 'Créditos del final',
    icono: '🎬',
    color: '#5ab0ff',
    desc: 'Créditos al terminar el stream, armados solos con los subs, bits, donaciones, seguidores, raids y chat de hoy.',
    panel: '/creditos-panel',
    overlays: [{ nombre: 'Créditos (pantalla completa)', url: '/creditos', tam: '1920 × 1080' }],
  },
  {
    id: 'paleta',
    archivo: 'paleta.json', eventos: ['paleta'], abiertas: ['/api/paleta'],
    nombre: 'Paleta de colores',
    icono: '🎨',
    color: '#ff9f43',
    desc: 'Colores, letras y tamaño de letra de los overlays: en general o para cada uno por separado.',
    panel: '/paleta-panel',
    overlays: [],
  },
  {
    id: 'respaldo',
    nombre: 'Copias de seguridad',
    icono: '💾',
    color: '#4cc38a',
    desc: 'Copias automáticas de subs, bits, donaciones, podio y ajustes fuera de la carpeta del programa. Si algo se borra, se recupera solo.',
    panel: '/respaldo-panel',
    overlays: [],
  },
  {
    id: 'config',
    nombre: 'Configuración',
    icono: '⚙️',
    color: '#a8998a',
    desc: 'Stream y registros, acceso remoto y usuarios, conexiones (Twitch, PayPal, Mercado Pago) y comandos del chat.',
    panel: '/configuracion',
    overlays: [],
  },
  {
    id: 'mods',
    nombre: 'Panel de moderadores',
    icono: '🛡️',
    color: '#4aa3ff',
    desc: 'Lo que ven tus mods desde otra PC o el celular. Los usuarios y permisos se crean en Configuración → Acceso remoto.',
    panel: '/mod',
    overlays: [],
  },
];

// ---------- Listas que salen solas de los módulos ----------
const rutaDe = (url) => url.split(/[?#]/)[0];
// Rutas sin login: las páginas de los overlays (con y sin .html) y las "abiertas" de cada módulo
function rutasAbiertas() {
  const exactas = new Set(), prefijos = [];
  for (const m of MODULOS) {
    for (const o of m.overlays || []) { const r = rutaDe(o.url); exactas.add(r); exactas.add(r + '.html'); }
    for (const r of m.abiertas || []) (r.endsWith('/') ? prefijos.push(r) : exactas.add(r));
  }
  return { exactas, prefijos };
}
const eventosOverlay = () => new Set(MODULOS.flatMap((m) => m.eventos || []));
// Archivos de data/ para las copias (soloGithub: sin los que tienen claves o datos personales)
const archivosDatos = ({ soloGithub = false } = {}) => MODULOS.filter((m) => m.archivo && (!soloGithub || m.github !== false)).map((m) => m.archivo);

module.exports = { MODULOS, rutasAbiertas, eventosOverlay, archivosDatos };
