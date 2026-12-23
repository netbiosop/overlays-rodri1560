// Tiempo para el reloj por raids y follows de Twitch. Las tarifas viven en rates.raids y rates.follows
// (se cambian en el panel del reloj y en el de mods); el cálculo lo hace el motor como con las demás tarifas.
// No usan la lista de ids del motor (la de donaciones, con tope de 3000): miles de follows borrarían pagos viejos
// de esa lista y, al reiniciar, Mercado Pago los volvería a sumar.
const HORA_MS = 3600 * 1000;
const ESPERA_RAID_MS = 30 * 60 * 1000; // el mismo canal no suma dos raids seguidos (viewbots que hacen raid cada rato)
const MAX_FOLLOWS_VISTOS = 10000; // va en subaton.json, que se guarda en cada aporte

function crearTiempoExtra({ store, engine, ahora = Date.now }) {
  const follows = []; // cuándo sumó cada follow de la última hora (para el tope)
  const ultimoRaid = new Map(); // canal → cuándo sumó su último raid
  if (!Array.isArray(store.data.followsVistos)) store.data.followsVistos = []; // archivo viejo o dañado
  const vistos = new Set(store.data.followsVistos);
  let avisoTope = 0;

  function raid(e) {
    if (!store.data.rates.raids.enabled) return null; // apagado: ni siquiera se anota en el historial
    const canal = String(e.from_broadcaster_user_id || ''), t = ahora();
    if (ultimoRaid.has(canal) && t - ultimoRaid.get(canal) < ESPERA_RAID_MS) return null;
    const entry = engine.contribute({ source: 'raids', user: e.from_broadcaster_user_name || e.from_broadcaster_user_login || '', amount: Number(e.viewers) || 0 });
    if (entry.seconds > 0) ultimoRaid.set(canal, t);
    return entry;
  }

  // cada persona suma una sola vez, aunque deje de seguir y vuelva
  function recordar(id) {
    vistos.add(id);
    const lista = store.data.followsVistos;
    lista.push(id);
    if (lista.length > MAX_FOLLOWS_VISTOS) vistos.delete(lista.shift());
  }

  function follow(e) {
    const r = store.data.rates.follows;
    if (!r.enabled) return null;
    const id = String(e.user_id || '');
    if (!id) return null;
    if (vistos.has(id)) return { duplicate: true };
    const t = ahora();
    while (follows.length && t - follows[0] > HORA_MS) follows.shift();
    const tope = Number(r.maxPerHour) || 0;
    if (tope && follows.length >= tope) {
      // un bot de follows sumaría horas: pasado el tope no suma, y se avisa una sola vez por hora
      if (t - avisoTope > HORA_MS) { avisoTope = t; engine.logNote(`Follows: se llegó al tope de ${tope} por hora; los siguientes no suman tiempo`); }
      return null;
    }
    recordar(id); // aunque no sume (descanso, reloj en 0): así un follow/unfollow repetido nunca suma
    const entry = engine.contribute({ source: 'follows', user: e.user_name || e.user_login || '' }); // guarda los datos (y followsVistos)
    follows.push(t); // cuenta para el tope aunque no sume (en descanso un bot igual llenaría el historial)
    return entry;
  }

  function alExtra(type, e) {
    if (type === 'channel.raid') return raid(e);
    if (type === 'channel.follow') return follow(e);
    return null;
  }

  return { nombre: 'Tiempo por raids y follows', alExtra };
}

module.exports = { crearTiempoExtra };
