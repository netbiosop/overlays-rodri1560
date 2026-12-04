// !clip en el chat: cualquiera puede pedirlo. El primero crea el clip y durante 1 minuto se ignoran los demás !clip.
const ESPERA_MS = 60 * 1000;

function createClips({ twitch, enVivo }) {
  let ultimo = 0;

  async function alChat(e) {
    if (!/^!clip\b/i.test(String(e?.message?.text || '').trim())) return;
    const ahora = Date.now();
    if (ahora - ultimo < ESPERA_MS) return; // ya hay un clip de este minuto
    ultimo = ahora;
    const quien = e.chatter_user_name || e.chatter_user_login;
    const responder = (txt) => Promise.resolve(twitch.sendChat(txt, e.message_id)).catch(() => {});
    if (!enVivo()) { responder('🎬 Los clips solo se pueden crear con el stream en vivo.'); return; }
    try {
      const c = await twitch.crearClip();
      console.log(`[Clips] 🎬 Clip pedido por ${quien}: ${c.url}`);
      responder(`🎬 Clip de @${quien}: ${c.url}`);
    } catch (err) {
      const sinPermiso = /^40[13]/.test(err.message) || /scope/i.test(err.message);
      console.error(`[Clips] No se pudo crear el clip que pidió ${quien}: ${err.message}${sinPermiso ? ' · Falta el permiso de clips: en Configuración pulsa Desconectar y vuelve a Conectar con Twitch' : ''}`);
      responder('🎬 No pude crear el clip ahora, prueba en un minuto.');
    }
  }

  return { alChat };
}

module.exports = { createClips };
