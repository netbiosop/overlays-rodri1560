// Insignias de un mensaje del chat de Twitch (EventSub channel.chat.message) y quién es quién.
const insignias = (e) => new Set((e?.badges || []).map((b) => b.set_id));
const esDueno = (e) => !!e && (e.chatter_user_id === e.broadcaster_user_id || insignias(e).has('broadcaster'));
const esMod = (b) => b.has('moderator') || b.has('lead_moderator');
const esSub = (b) => b.has('subscriber') || b.has('founder');
module.exports = { insignias, esDueno, esMod, esSub };
