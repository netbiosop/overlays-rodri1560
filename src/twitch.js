// Twitch EventSub por WebSocket: recibe Bits, Subs nuevas, resubs, subs regaladas
// y los mensajes del chat (para los comandos de mods), sin abrir puertos ni túneles.
// Usa el WebSocket que trae Node.js 22+

const EVENTSUB_URL = 'wss://eventsub.wss.twitch.tv/ws';
const SCOPES = ['bits:read', 'channel:read:subscriptions', 'user:read:chat', 'user:write:chat', 'channel:read:hype_train', 'clips:edit',
  // 2.24: texto a voz con puntos del canal, moderación automática y créditos (seguidores y raids)
  'channel:read:redemptions', 'channel:manage:redemptions', 'moderator:manage:chat_messages', 'moderator:manage:banned_users', 'moderator:read:followers'];
// Todo lo que el reloj escucha de Twitch, en una sola tabla. grupo:
//   base   bits, subs y estado del stream (si fallan todos y el chat, no se puede usar Twitch)
//   chat   mensajes del chat (comandos, bot, sorteos, moderación…)
//   hype   Hype Train (versión 2)
//   extra  canjes de puntos, raids y seguidores (2.24); si falta el permiso, solo esa función queda sin datos
// En "base", si channel.bits.use falla se prueba channel.cheer (solo cheers del chat, sin Power-ups).
const yo = (id) => ({ broadcaster_user_id: id });
const SUSCRIPCIONES = [
  { type: 'channel.bits.use', grupo: 'base', alternativa: 'channel.cheer' },
  { type: 'channel.subscribe', grupo: 'base' },
  { type: 'channel.subscription.gift', grupo: 'base' },
  { type: 'channel.subscription.message', grupo: 'base' },
  { type: 'stream.online', grupo: 'base' },
  { type: 'stream.offline', grupo: 'base' },
  { type: 'channel.chat.message', grupo: 'chat', condicion: (id) => ({ broadcaster_user_id: id, user_id: id }) },
  { type: 'channel.hype_train.begin', version: '2', grupo: 'hype' },
  { type: 'channel.hype_train.progress', version: '2', grupo: 'hype' },
  { type: 'channel.hype_train.end', version: '2', grupo: 'hype' },
  { type: 'channel.channel_points_custom_reward_redemption.add', grupo: 'extra' },
  { type: 'channel.raid', grupo: 'extra', condicion: (id) => ({ to_broadcaster_user_id: id }) },
  { type: 'channel.follow', version: '2', grupo: 'extra', condicion: (id) => ({ broadcaster_user_id: id, moderator_user_id: id }) },
];
const EXTRA = new Set(SUSCRIPCIONES.filter((x) => x.grupo === 'extra').map((x) => x.type));
const tierNum = (t) => ({ '1000': 1, '2000': 2, '3000': 3 }[String(t)] || 1);

class TwitchClient {
  constructor({ store, onContribution, onChat, onStream, onStatus, onHype, onExtra, redirectUri }) {
    this.store = store;
    this.onStream = onStream || (() => {});
    this.checkedLive = false;
    this.onContribution = onContribution;
    this.onChat = onChat || (() => {});
    this.onHype = onHype || (() => {});
    this.onExtra = onExtra || (() => {});
    this.subsCache = new Map(); // nivel de sub por usuario (10 min)
    this.hypeOk = false;
    this.chatOk = false;
    this.onStatus = onStatus || (() => {});
    this.redirectUri = redirectUri;
    this.status = 'desconectado';
    this.detail = '';
    this.ws = null;
    this.pendingWs = null;
    this.stopped = true;
    this.backoff = 1000;
    this.seen = new Set();
  }

  get s() {
    return this.store.data.secrets.twitch;
  }

  setStatus(status, detail = '') {
    this.status = status;
    this.detail = detail;
    this.onStatus();
  }

  info() {
    return { status: this.status, detail: this.detail, login: this.s.login, hasApp: !!(this.s.clientId && this.s.clientSecret), redirectUri: this.redirectUri };
  }

  // ---------- OAuth ----------
  authUrl(state) {
    const q = new URLSearchParams({
      client_id: this.s.clientId,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: SCOPES.join(' '),
      state,
      force_verify: 'true',
    });
    return `https://id.twitch.tv/oauth2/authorize?${q}`;
  }

  async exchangeCode(code) {
    const r = await fetch('https://id.twitch.tv/oauth2/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: this.s.clientId,
        client_secret: this.s.clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: this.redirectUri,
      }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.message || `Error ${r.status}`);
    this.s.accessToken = j.access_token;
    this.s.refreshToken = j.refresh_token;
    const me = await this.helix('GET', '/users');
    this.s.userId = me.data[0].id;
    this.s.login = me.data[0].login;
    this.store.save();
    this.start();
  }

  async refresh() {
    if (!this.s.refreshToken) throw new Error('No hay refresh token, vuelve a conectar Twitch');
    const r = await fetch('https://id.twitch.tv/oauth2/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: this.s.clientId,
        client_secret: this.s.clientSecret,
        grant_type: 'refresh_token',
        refresh_token: this.s.refreshToken,
      }),
    });
    const j = await r.json();
    if (!r.ok) {
      this.s.accessToken = '';
      this.store.save();
      throw new Error('La sesión de Twitch expiró, vuelve a conectar (' + (j.message || r.status) + ')');
    }
    this.s.accessToken = j.access_token;
    this.s.refreshToken = j.refresh_token || this.s.refreshToken;
    this.store.save();
  }

  async helix(method, path, body, retry = true) {
    const r = await fetch('https://api.twitch.tv/helix' + path, {
      method,
      headers: {
        'Client-Id': this.s.clientId,
        Authorization: 'Bearer ' + this.s.accessToken,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 401 && retry) {
      await this.refresh();
      return this.helix(method, path, body, false);
    }
    const text = await r.text();
    const j = text ? JSON.parse(text) : {};
    if (!r.ok) throw new Error(`${r.status} ${j.message || text}`);
    return j;
  }

  // Nivel de sub de alguien en tu canal: 0 (no es sub), 1, 2 o 3. Se recuerda 10 min para no preguntar a cada rato.
  // Nivel de sub de alguien en tu canal: 0 (no es sub), 1, 2 o 3. Se recuerda 10 min para no preguntar a cada rato.
  // fresco: pregunta a Twitch aunque se haya consultado hace poco ("activar bot", botón Actualizar)
  async nivelSub(userId, fresco = false) {
    return (await this.nivelesSub([userId], fresco))[userId] || 0;
  }

  // Si todavía no se sabe (Twitch sin conectar) dice que no: así el panel avisa que hay que conectar/reconectar
  tienePermiso(scope) { return !!this.permisos && this.permisos.includes(scope); }

  // Nivel de sub de varios a la vez (hasta 100 por consulta): { userId: nivel }
  async nivelesSub(ids, fresco = false) {
    const out = {};
    if (!this.s.accessToken || !this.s.userId) return out;
    const faltan = [];
    for (const id of new Set(ids.filter(Boolean))) {
      const c = this.subsCache.get(id);
      if (c && !fresco && Date.now() - c.at < 10 * 60000) out[id] = c.nivel; else { out[id] = 0; faltan.push(id); }
    }
    for (let i = 0; i < faltan.length; i += 100) {
      const lote = faltan.slice(i, i + 100);
      let j = { data: [] };
      try { j = await this.helix('GET', `/subscriptions?broadcaster_id=${this.s.userId}&` + lote.map((id) => 'user_id=' + encodeURIComponent(id)).join('&')); }
      catch (err) { if (!/^404/.test(err.message)) throw err; } // 404 = ninguno es sub
      for (const x of j.data || []) out[x.user_id] = Math.round(Number(x.tier) / 1000) || 0;
      for (const id of lote) this.subsCache.set(id, { nivel: out[id], at: Date.now() });
    }
    return out;
  }

  // ---------- Moderación (necesita moderator:manage:chat_messages y moderator:manage:banned_users) ----------
  async borrarMensaje(messageId) {
    await this.helix('DELETE', `/moderation/chat?broadcaster_id=${this.s.userId}&moderator_id=${this.s.userId}&message_id=${encodeURIComponent(messageId)}`);
  }
  async timeout(userId, segundos, motivo) {
    await this.helix('POST', `/moderation/bans?broadcaster_id=${this.s.userId}&moderator_id=${this.s.userId}`, { data: { user_id: userId, duration: Math.max(1, Math.min(1209600, Math.round(segundos))), reason: String(motivo || '').slice(0, 500) } });
  }

  // ---------- Puntos del canal (recompensa propia del reloj; necesita channel:manage:redemptions) ----------
  async crearRecompensa({ titulo, costo, mensaje }) {
    const j = await this.helix('POST', `/channel_points/custom_rewards?broadcaster_id=${this.s.userId}`, { title: titulo, cost: costo, prompt: mensaje, is_user_input_required: true, is_enabled: true, background_color: '#9147FF' });
    return j.data?.[0]?.id;
  }
  async cambiarRecompensa(id, campos) {
    const j = await this.helix('PATCH', `/channel_points/custom_rewards?broadcaster_id=${this.s.userId}&id=${encodeURIComponent(id)}`, campos);
    return j.data?.[0];
  }
  async cerrarCanje(rewardId, canjeId, devolver) {
    await this.helix('PATCH', `/channel_points/custom_rewards/redemptions?broadcaster_id=${this.s.userId}&reward_id=${encodeURIComponent(rewardId)}&id=${encodeURIComponent(canjeId)}`, { status: devolver ? 'CANCELED' : 'FULFILLED' });
  }

  // Crea un clip de lo último que pasó en el stream. Devuelve { id, url }.
  async crearClip() {
    if (!this.s.accessToken || !this.s.userId) throw new Error('Twitch no está conectado');
    const j = await this.helix('POST', `/clips?broadcaster_id=${this.s.userId}`);
    const c = (j.data || [])[0];
    if (!c || !c.id) throw new Error('Twitch no devolvió el clip');
    return { id: c.id, url: `https://clips.twitch.tv/${c.id}`, editar: c.edit_url };
  }

  // El que más bits dio en el canal desde siempre (ranking oficial de Twitch). null si no se pudo.
  async topBitsHistorico() {
    if (!this.s.accessToken || !this.s.userId) return null;
    const j = await this.helix('GET', '/bits/leaderboard?count=1&period=all');
    const x = (j.data || [])[0];
    return x ? { name: x.user_name || x.user_login, total: Number(x.score) || 0 } : null;
  }

  async sendChat(message, replyTo) {
    if (!this.chatOk) return false;
    try {
      const r = await this.helix('POST', '/chat/messages', {
        broadcaster_id: this.s.userId,
        sender_id: this.s.userId,
        message: message.slice(0, 450),
        ...(replyTo ? { reply_parent_message_id: replyTo } : {}),
      });
      const enviado = r.data?.[0];
      if (enviado && enviado.is_sent === false) { console.error('[Twitch] El chat no aceptó el mensaje:', enviado.drop_reason?.message || 'sin motivo'); return false; }
      return true;
    } catch (err) {
      console.error('[Twitch] No se pudo escribir en el chat:', err.message);
      return false;
    }
  }

  disconnect() {
    this.stop();
    Object.assign(this.s, { accessToken: '', refreshToken: '', userId: '', login: '' });
    this.store.save();
    this.setStatus('desconectado');
  }

  // ---------- EventSub WebSocket ----------
  start() {
    if (!this.s.accessToken || !this.s.userId) {
      this.setStatus('desconectado');
      return;
    }
    this.stop();
    this.stopped = false;
    this.setStatus('conectando');
    this.connect(EVENTSUB_URL, false);
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.reconnectTimer);
    clearTimeout(this.watchdog);
    for (const ws of [this.ws, this.pendingWs]) {
      try { ws?.close(); } catch {}
    }
    this.ws = null;
    this.pendingWs = null;
  }

  connect(url, isReconnect) {
    const ws = new WebSocket(url);
    if (isReconnect) this.pendingWs = ws;
    else this.ws = ws;

    ws.addEventListener('message', (e) => {
      let msg;
      try { msg = JSON.parse(e.data); } catch { return; }
      this.onMessage(ws, msg, isReconnect).catch((err) => {
        console.error('[Twitch]', err.message);
        this.setStatus('error', err.message);
      });
    });
    ws.addEventListener('close', () => {
      if (ws === this.ws && !this.stopped) {
        this.setStatus('reconectando');
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(() => this.connect(EVENTSUB_URL, false), this.backoff);
        this.backoff = Math.min(this.backoff * 2, 60000);
      }
    });
    ws.addEventListener('error', () => console.error('[Twitch] Error en la conexión con Twitch'));
  }

  armWatchdog(ws) {
    if (ws !== this.ws) return;
    clearTimeout(this.watchdog);
    this.watchdog = setTimeout(() => {
      console.warn('[Twitch] Sin mensajes de Twitch, reconectando…');
      this.ws = null;
      try { ws.close(); } catch {}
      if (!this.stopped) this.connect(EVENTSUB_URL, false);
    }, ((this.keepalive || 10) + 10) * 1000);
  }

  async onMessage(ws, msg, isReconnect) {
    const type = msg.metadata?.message_type;
    // Hora de Twitch: cada mensaje trae cuándo lo mandó Twitch. Con eso se calcula cuánto está corrido el reloj de esta PC
    const ts = Date.parse(msg.metadata?.message_timestamp || '');
    if (ts) {
      (this.muestras ||= []).push(ts - Date.now());
      if (this.muestras.length > 15) this.muestras.shift();
      const orden = [...this.muestras].sort((a, b) => a - b);
      this.desfase = orden[Math.floor(orden.length / 2)];
      if (!this.avisoHora && this.muestras.length >= 3 && Math.abs(this.desfase) > 3000) {
        this.avisoHora = true;
        console.warn(`⚠️ La hora de esta PC está ${Math.round(Math.abs(this.desfase) / 1000)} s ${this.desfase > 0 ? 'atrasada' : 'adelantada'} respecto de Twitch. El Hype Train se corrige solo, pero conviene sincronizar la hora de Windows (Configuración → Hora e idioma → Sincronizar ahora).`);
      }
    }
    if (type === 'session_welcome') {
      this.keepalive = msg.payload.session.keepalive_timeout_seconds || 10;
      if (isReconnect) {
        const old = this.ws;
        this.ws = ws;
        this.pendingWs = null;
        try { old?.close(); } catch {}
      } else {
        await this.subscribeAll(msg.payload.session.id);
      }
      this.backoff = 1000;
      this.armWatchdog(ws);
      return;
    }
    this.armWatchdog(ws);

    if (type === 'notification') {
      const id = msg.metadata.message_id;
      if (this.seen.has(id)) return;
      this.seen.add(id);
      if (this.seen.size > 2000) this.seen = new Set([...this.seen].slice(-1000));
      this.handle(msg.payload.subscription.type, msg.payload.event, id);
    } else if (type === 'session_reconnect') {
      this.connect(msg.payload.session.reconnect_url, true);
    } else if (type === 'revocation') {
      const t = msg.payload.subscription.type;
      console.warn('[Twitch] Twitch revocó la suscripción', t, msg.payload.subscription.status);
      this.setStatus('error', `Twitch revocó ${t}. Vuelve a conectar.`);
    }
  }

  async suscribir(type, version, condicion, sessionId) {
    await this.helix('POST', '/eventsub/subscriptions', { type, version, condition: condicion, transport: { method: 'websocket', session_id: sessionId } });
  }

  async subscribeAll(sessionId) {
    const fallaron = { base: [], chat: [], hype: [], extra: [] };
    for (const x of SUSCRIPCIONES) {
      const cond = (x.condicion || yo)(this.s.userId);
      try { await this.suscribir(x.type, x.version || '1', cond, sessionId); }
      catch (err) {
        if (x.alternativa) {
          try { await this.suscribir(x.alternativa, '1', cond, sessionId); console.warn(`[Twitch] Bits: usando ${x.alternativa} (solo cheers en el chat, sin Power-ups)`); continue; } catch {}
        }
        fallaron[x.grupo].push(x.type);
        const log = x.grupo === 'extra' ? console.warn : console.error;
        log(`[Twitch] No se pudo escuchar ${x.type}${x.grupo === 'base' ? '' : ' (¿falta reconectar Twitch?)'}:`, err.message);
      }
    }
    this.chatOk = !fallaron.chat.length;
    this.hypeOk = !fallaron.hype.length;
    const failed = fallaron.base;
    if (failed.length === SUSCRIPCIONES.filter((x) => x.grupo === 'base').length && !this.chatOk) throw new Error('No se pudo escuchar ningún evento de Twitch. ¿Tu canal es afiliado/partner?');
    const notes = [];
    if (failed.length) notes.push(`Sin acceso a: ${failed.join(', ')}`);
    if (!this.chatOk) notes.push('Comandos de chat desactivados: pulsa Desconectar y vuelve a Conectar con Twitch');
    if (!this.hypeOk) notes.push('Hype Train sin permiso: pulsa Desconectar y vuelve a Conectar con Twitch');
    // !clip necesita el permiso de clips (agregado en la 2.23.0): las conexiones anteriores no lo tienen
    try {
      const v = await (await fetch('https://id.twitch.tv/oauth2/validate', { headers: { Authorization: 'OAuth ' + this.s.accessToken } })).json();
      this.permisos = Array.isArray(v.scopes) ? v.scopes : null;
      this.clipsOk = !!this.permisos && this.permisos.includes('clips:edit');
      const faltan = this.permisos ? SCOPES.filter((x) => !this.permisos.includes(x)) : [];
      if (faltan.length) notes.push('Faltan permisos nuevos (clips, voz con puntos, moderación, seguidores): pulsa Desconectar y vuelve a Conectar con Twitch');
    } catch {}
    this.setStatus('conectado', notes.join(' · '));
    // Al abrir el programa: ¿el stream ya está en vivo?
    if (!this.checkedLive) {
      this.checkedLive = true;
      try {
        const r = await this.helix('GET', '/streams?user_id=' + this.s.userId);
        this.onStream(!!r.data?.length, true);
      } catch (err) {
        console.error('[Twitch] No se pudo consultar si estás en vivo:', err.message);
      }
    }
    console.log(`[Twitch] Conectado como ${this.s.login}, escuchando Bits, Subs${this.hypeOk ? ', Hype Train' : ''}${this.chatOk ? ' y comandos del chat' : ''}`);
  }

  handle(type, e, id) {
    if (type === 'channel.chat.message') return this.onChat(e);
    if (type === 'stream.online') return this.onStream(true, false);
    if (type === 'stream.offline') return this.onStream(false, false);
    if (type.startsWith('channel.hype_train.')) return this.onHype(type.split('.').pop(), e, this.desfase || 0);
    if (EXTRA.has(type)) { try { this.onExtra(type, e); } catch (err) { console.error('[Twitch]', type, err.message); } return; }
    const user = e.is_anonymous ? 'Anónimo' : e.user_name || e.user_login || 'Alguien';
    switch (type) {
      case 'channel.bits.use': {
        // type: 'cheer' (en el chat), 'power_up' (efectos, emotes gigantes, etc.) o 'combo'
        const how = e.type === 'power_up' ? 'Power-up' : e.type === 'combo' ? 'Combo' : null;
        this.onContribution({ source: 'bits', id, amount: e.bits, user, login: e.is_anonymous ? '' : e.user_login || '', kind: how, message: e.message?.text || '' });
        break;
      }
      case 'channel.cheer':
        this.onContribution({ source: 'bits', id, amount: e.bits, user, login: e.is_anonymous ? '' : e.user_login || '', message: e.message });
        break;
      case 'channel.subscribe':
        // Las subs regaladas también llegan aquí una por una: se cuentan en channel.subscription.gift
        if (e.is_gift) return;
        this.onContribution({ source: 'subs', kind: 'new', id, tier: tierNum(e.tier), count: 1, user });
        break;
      case 'channel.subscription.gift':
        this.onContribution({ source: 'subs', kind: 'gift', id, tier: tierNum(e.tier), count: e.total || 1, user, regaladasTotal: e.is_anonymous ? null : e.cumulative_total });
        break;
      case 'channel.subscription.message':
        this.onContribution({ source: 'subs', kind: 'resub', id, tier: tierNum(e.tier), count: 1, user, months: e.cumulative_months });
        break;
    }
  }
}

module.exports = { TwitchClient };
