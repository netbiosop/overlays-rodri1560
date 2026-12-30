// Temas de temporada de los overlays y su calendario (fechas de Argentina).
// La decoración en sí está en public/temas.js y public/temas.css; acá solo la lista y "qué tema toca hoy"
// para la opción 🗓️ Automático. Usa la hora de esta PC.
const TEMAS = {
  navidad: { nombre: 'Navidad', emoji: '🎄', desc: 'Nieve suave, guirnalda de luces de colores y gorrito de Santa en todos los overlays. El camión del hype pasa a ser el trineo de Papá Noel y las latas y botellas de la lluvia llevan gorro.' },
  anionuevo: { nombre: 'Año Nuevo', emoji: '🎆', desc: 'Fuegos artificiales chiquitos, guirnalda dorada y plateada y gorrito de fiesta. El camión del hype pasa a ser una botella de champán. Para la cuenta regresiva a las 12, agrega en OBS la fuente /cuenta-regresiva.' },
  sanvalentin: { nombre: 'San Valentín', emoji: '💘', desc: 'Corazones que suben, guirnalda rosa y roja y una vincha con corazones.' },
  carnaval: { nombre: 'Carnaval', emoji: '🎭', desc: 'Lluvia de papelitos de colores, banderines y un tocado de plumas.' },
  pascua: { nombre: 'Pascua', emoji: '🐰', desc: 'Huevitos de colores y florcitas que caen, banderines en tonos pastel y orejas de conejo.' },
  sanpatricio: { nombre: 'San Patricio', emoji: '☘️', desc: 'Tréboles y monedas de oro, banderines verdes y dorados y la galera verde del duende.' },
  patria: { nombre: 'Fiestas Patrias', emoji: '🇦🇷', desc: 'Papelitos celestes y blancos con algún sol, banderines celeste y blanco y un gorro con escarapela. Para el 25 de Mayo, el 20 de Junio y el 9 de Julio.' },
  nino: { nombre: 'Día del Niño', emoji: '🎈', desc: 'Globos que suben y papelitos, banderines de colores y gorro con hélice.' },
  primavera: { nombre: 'Primavera', emoji: '🌸', desc: 'Pétalos que caen y alguna mariposa, guirnalda de luces y corona de flores. Para el 21 de septiembre (Día del Estudiante).' },
  halloween: { nombre: 'Halloween', emoji: '🎃', desc: 'Murciélagos que vuelan, niebla violeta abajo, luces naranjas y violetas y sombrero de bruja.' },
  muertos: { nombre: 'Día de Muertos', emoji: '💀', desc: 'Pétalos de cempasúchil, guirnalda de papel picado y corona de flores.' },
};

const fecha = (y, m, d) => new Date(y, m - 1, d);
const sumar = (f, dias) => new Date(f.getFullYear(), f.getMonth(), f.getDate() + dias);

// Domingo de Pascua (cálculo de Gauss para el calendario gregoriano)
function pascua(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return fecha(y, mes, dia);
}
// Día del Niño en Argentina: tercer domingo de agosto
function tercerDomingoDeAgosto(y) {
  const primero = fecha(y, 8, 1);
  return sumar(primero, ((7 - primero.getDay()) % 7) + 14);
}

// Las fechas de un año. "hasta" es el último día, incluido. Si dos se pisan gana la que está antes en la lista:
// la única que pasa es Carnaval con San Valentín (el 14 de febrero siempre es San Valentín; el resto de la semana, Carnaval).
function calendario(y) {
  const p = pascua(y), ceniza = sumar(p, -46);
  const nino = tercerDomingoDeAgosto(y);
  return [
    ['anionuevo', fecha(y, 1, 1), fecha(y, 1, 1)],
    ['sanvalentin', fecha(y, 2, 14), fecha(y, 2, 14)],
    ['carnaval', sumar(ceniza, -4), sumar(ceniza, -1)],          // de sábado a martes de carnaval
    ['pascua', sumar(p, -3), sumar(p, 1)],                        // de Jueves Santo al lunes
    ['patria', fecha(y, 5, 22), fecha(y, 5, 25)],
    ['patria', fecha(y, 6, 17), fecha(y, 6, 20)],
    ['patria', fecha(y, 7, 6), fecha(y, 7, 9)],
    ['muertos', fecha(y, 11, 1), fecha(y, 11, 2)],
    ['halloween', fecha(y, 10, 24), fecha(y, 10, 31)],
    ['sanvalentin', fecha(y, 2, 7), fecha(y, 2, 14)],
    ['sanpatricio', fecha(y, 3, 14), fecha(y, 3, 17)],
    ['nino', sumar(nino, -2), nino],                             // viernes a domingo
    ['primavera', fecha(y, 9, 18), fecha(y, 9, 21)],
    ['navidad', fecha(y, 12, 1), fecha(y, 12, 25)],
    ['anionuevo', fecha(y, 12, 26), fecha(y, 12, 31)],
  ].map(([tema, desde, hasta]) => ({ tema, desde, hasta }));
}
const dentro = (f, r) => f >= r.desde && f < sumar(r.hasta, 1);

function temaDeFecha(f = new Date()) {
  return calendario(f.getFullYear()).find((r) => dentro(f, r))?.tema || 'ninguno';
}
// Los próximos cambios de tema (para mostrar en el panel). Va día por día, así respeta qué fecha gana cuando dos
// se pisan (San Valentín empieza recién cuando termina Carnaval) y no repite el que ya está puesto.
function proximos(f = new Date(), n = 3) {
  const out = [];
  let antes = temaDeFecha(f);
  for (let i = 1; i <= 400 && out.length < n; i++) {
    const dia = sumar(f, i), t = temaDeFecha(dia);
    if (t !== antes && t !== 'ninguno') out.push({ tema: t, desde: dia.getTime() });
    antes = t;
  }
  return out;
}

const ELEGIBLES = ['ninguno', 'auto', ...Object.keys(TEMAS)];

module.exports = { TEMAS, ELEGIBLES, temaDeFecha, proximos, pascua, tercerDomingoDeAgosto, calendario };
