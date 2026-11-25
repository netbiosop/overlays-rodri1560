// Módulos que aparecen en el menú principal (/menu).
// Para agregar un módulo nuevo: suma un objeto a esta lista y reinicia el reloj.
//   id        identificador único (sin espacios)
//   nombre    título de la tarjeta
//   icono     un emoji
//   color     color de acento de la tarjeta
//   desc      una línea que explica para qué sirve
//   panel     página donde se configura (se abre al tocar la tarjeta)
//   overlays  fuentes de navegador para OBS: { nombre, url, tam }
//   proximamente: true  → tarjeta en gris, todavía sin panel
module.exports = [
  {
    id: 'reloj',
    nombre: 'Reloj Subatón',
    icono: '⏱️',
    color: '#f3e6cc',
    desc: 'El reloj, multiplicadores, tiempo que suma cada cosa, sonidos del overlay, historial y pruebas.',
    panel: '/panel',
    overlays: [{ nombre: 'Reloj (alineado a la izquierda)', url: '/overlay?align=left&pops=right&size=84', tam: '900 × 150' }],
  },
  {
    id: 'metacola',
    nombre: 'Meta de la lata',
    icono: '🥤',
    color: '#e31b23',
    desc: 'La barra de vidrio que se llena de cola: suma sola cada donación, bits y sub, y en cada 10% aparece la lata que se destapa y sirve.',
    panel: '/metacola-panel',
    overlays: [{ nombre: 'Barra de meta con lata (pantalla completa)', url: '/metacola', tam: '1920 × 1080' }],
  },
  {
    id: 'podio',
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
    nombre: 'Lluvia de latas y botellas',
    icono: '🥫',
    color: '#ff4d55',
    desc: 'Cuando donan por Mercado Pago caen latas de cola y por PayPal botellas, y se apilan abajo mezcladas (1 por dólar).',
    panel: '/podio-panel#lluvia',
    overlays: [{ nombre: 'Lluvia de latas y botellas (pantalla completa)', url: '/lluvia', tam: '1920 × 1080' }],
  },
  {
    id: 'codigo',
    nombre: 'Código de creador',
    icono: '⭐',
    color: '#e3121b',
    desc: 'Tarjeta animada "Apoya a un creador" (Fortnite en Epic y otras plataformas) y cinta de noticias abajo, cada X minutos.',
    panel: '/codigo-panel',
    overlays: [
      { nombre: 'Tarjeta "Apoya a un creador"', url: '/codigo-tarjeta', tam: '520 × 230' },
      { nombre: 'Cinta de noticias (abajo, todo el ancho)', url: '/codigo-cinta', tam: '1920 × 60' },
    ],
  },
  {
    id: 'hype',
    nombre: 'Camión del hype',
    icono: '🚚',
    color: '#ff7a1a',
    desc: 'Cuando arranca el Hype Train en Twitch entra el camión repartidor de cola: en cada nivel se le carga otra caja, con un festejo distinto y más música.',
    panel: '/hype-panel',
    overlays: [{ nombre: 'Camión del hype (pantalla completa)', url: '/hype', tam: '1920 × 1080' }],
  },
  {
    id: 'diagnostico',
    nombre: 'Debug de overlays',
    icono: '🩺',
    color: '#ff9f43',
    desc: '¿Un overlay no aparece en OBS? Muestra cuáles están corriendo, los recarga y, conectado a OBS, arregla solo los que fallan.',
    panel: '/diagnostico',
    overlays: [],
  },
  {
    id: 'discord',
    nombre: 'Rangos en Discord',
    icono: '🎖️',
    color: '#5865f2',
    desc: 'Da roles en tu servidor de Discord a donadores, subs regaladas, bits, suscriptores y Top del mes. Se renuevan cada mes.',
    panel: '/discord-panel',
    overlays: [],
  },
  {
    id: 'multichat',
    nombre: 'Multichat',
    icono: '🗨️',
    color: '#53fc18',
    desc: 'Para ti: lee en un solo lugar lo que te escriben en Twitch, Kick, YouTube y TikTok (todo junto o una columna por plataforma).',
    panel: '/multichat',
    overlays: [],
  },
  {
    id: 'automensajes',
    nombre: 'Mensajes automáticos',
    icono: '💬',
    color: '#5ab0ff',
    desc: 'Un mensaje con emotes en tu chat cada 10 minutos. Se prende con "activar bot" en el chat o con el botón del panel.',
    panel: '/automensajes-panel',
    overlays: [],
  },
  {
    id: 'respaldo',
    nombre: 'Copias de seguridad',
    icono: '💾',
    color: '#3ddc97',
    desc: 'Copias automáticas de subs, bits, donaciones, podio y ajustes fuera de la carpeta del reloj. Si algo se borra, se recupera solo.',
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
