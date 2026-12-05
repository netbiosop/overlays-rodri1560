// Lo que comparten los módulos que reaccionan a pagos (texto a voz, pedidos de música):
//  • si un aporte llega al monto mínimo (bits, pesos, dólares u otra moneda pasada a dólares)
//  • separar "!sr canción" del resto del mensaje: la música usa el pedido, la voz lee el resto
// Umbrales: { bits: { on, min }, ars: { on, min }, usd: { on, min } }

// Cheermotes de los bits ("Cheer100", "Kappa500"…): solo se quitan del texto, nunca del pedido
// (así "!sr Blink182" sigue siendo Blink182)
const sinCheermotes = (t) => String(t || '').replace(/\b[A-Za-z]+\d+\b/g, ' ').replace(/\s+/g, ' ').trim();

// Cheermotes conocidos de Twitch (para quitarlos también del pedido sin tocar nombres como "Blink182")
const CHEERMOTE = /\b(?:Cheer|BibleThump|cheerwhal|Corgo|uni|ShowLove|Party|SeemsGood|Pride|Kappa|FrankerZ|HeyGuys|DansGame|EleGiggle|TriHard|Kreygasm|4Head|SwiftRage|NotLikeThis|FailFish|VoHiYo|PJSalt|MrDestructoid|bday|RIPCheer|Shamrock|Streamlabs|Muxy|DoodleCheer|BitBoss|Anon)\d+\b/gi;

function separarPedido(mensaje, esBits = false) {
  const m = String(mensaje || '');
  const i = m.search(/!sr\b/i);
  const antes = i < 0 ? m : m.slice(0, i), pedido = i < 0 ? '' : m.slice(i).replace(/^!sr\b/i, '').trim();
  return { texto: esBits ? sinCheermotes(antes) : antes.replace(/\s+/g, ' ').trim(), pedido: (esBits ? pedido.replace(CHEERMOTE, ' ') : pedido).replace(/\s+/g, ' ').trim().slice(0, 200) };
}

// ¿El aporte llega al mínimo? (solo bits, Mercado Pago y PayPal)
function alcanza(entry, umbrales, toUsd) {
  const cur = String(entry.currency || '').toUpperCase();
  if (entry.source === 'bits') return umbrales.bits.on && entry.amount >= umbrales.bits.min;
  if (entry.source !== 'mercadopago' && entry.source !== 'paypal') return false;
  if (cur === 'ARS') return umbrales.ars.on && entry.amount >= umbrales.ars.min;
  let usd = cur === 'USD' ? entry.amount : null;
  try { if (usd == null) usd = toUsd(entry.amount, cur); } catch {}
  return umbrales.usd.on && usd != null && usd >= umbrales.usd.min;
}

// Aplica lo que manda el panel sobre los umbrales ({ bits: { on, min }, … })
function aplicarUmbrales(umbrales, cambios = {}) {
  for (const k of ['bits', 'ars', 'usd']) {
    const c = cambios[k];
    if (!c) continue;
    if ('on' in c) umbrales[k].on = !!c.on;
    if ('min' in c) umbrales[k].min = Math.max(k === 'bits' ? 1 : 0.01, Number(c.min) || umbrales[k].min);
  }
}

module.exports = { separarPedido, alcanza, aplicarUmbrales, sinCheermotes };
