// Vigilante de overlays (para el panel 🩺 Debug). No hace nada solo:
//  • Guarda los errores que tenga el overlay.
//  • Cuando tocas "Revisar" en el panel 🩺 Debug, responde que está vivo (y desde dónde: OBS o navegador).
//  • Cuando tocas "Recargar" en el panel, se recarga.
//  • Modo liviano (Podio y Metas → "Animaciones de fondo" apagado): en Metas, Top general, Podio y Reyes
//    frena las animaciones que se repiten sin fin (brillos, rayas, rebotes). Las que pasan una vez (un aporte nuevo) siguen.
//    En una fuente de OBS se puede forzar con ?animado=1 o ?liviano=1 al final de la dirección.
//  • Tema de temporada (inicio → 🎨 Estilo de los overlays): carga temas-dibujos.js, temas.js y temas.css y cambia en vivo.
//    En una fuente se puede forzar con ?tema=halloween (o el nombre de cualquiera, o ?tema=ninguno).
//  • 🎨 Paleta de colores: aplica los colores, letras y tamaño de letra elegidos (en general o para este overlay).
(() => {
  if (window.__latido) return; window.__latido = true;
  const pagina = location.pathname.replace(/\.html$/, '') || '/';
  // dentro de la vista previa de un panel (🎨 Paleta, 🧠 Trivia…): sin sonido y sin anotarse en 🩺 Debug
  let enVistaPrevia = false; try { enVistaPrevia = window.parent !== window && /-panel$/.test(window.parent.location.pathname); } catch {}
  if (enVistaPrevia) silenciar();
  function silenciar() {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { this.muted = true; return play.call(this); };
    if (window.speechSynthesis) speechSynthesis.speak = () => {};
    const conectar = AudioNode.prototype.connect; // Web Audio: todo pasa por un volumen en cero antes de los parlantes
    AudioNode.prototype.connect = function (destino, ...resto) {
      if (destino instanceof AudioDestinationNode) { const g = this.context.createGain(); g.gain.value = 0; conectar.call(g, destino); return conectar.call(this, g, ...resto); }
      return conectar.call(this, destino, ...resto);
    };
  }
  const id = Math.random().toString(36).slice(2, 10);
  const inicio = Date.now();
  const errores = [];

  const responder = (evento) => enVistaPrevia ? Promise.resolve() : fetch('/api/latido', {
    method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, pagina, url: location.pathname + location.search, desde: inicio, errores: errores.slice(-5), evento: evento || '' }),
  }).catch(() => {});

  const error = (t) => { errores.push({ at: Date.now(), t: String(t).slice(0, 200) }); if (errores.length > 20) errores.shift(); };
  window.addEventListener('error', (e) => { if (e.message) error(e.message + (e.filename ? ` (${e.filename.split('/').pop()}:${e.lineno})` : '')); }, true);
  window.addEventListener('unhandledrejection', (e) => error('promesa: ' + (e.reason?.message || e.reason)));

  // ---------- Modo liviano ----------
  const CON_LIVIANO = ['/metas', '/top-general', '/podio', '/reyes'];
  const q = new URLSearchParams(location.search);
  const forzado = q.has('animado') ? false : q.has('liviano') ? true : null;
  let liviano = false;
  const frenadas = new Set();
  const esInfinita = (a) => { try { return a.effect && a.effect.getComputedTiming().iterations === Infinity; } catch { return false; } };
  function frenar(a) { if (!liviano || !esInfinita(a)) return; a.pause(); a.currentTime = 0; frenadas.add(a); }
  function aplicarLiviano(si) {
    liviano = forzado ?? si;
    document.documentElement.classList.toggle('liviano', liviano);
    if (liviano) { for (const a of document.getAnimations()) frenar(a); }
    else { for (const a of frenadas) { try { a.play(); } catch {} } frenadas.clear(); }
  }
  if (CON_LIVIANO.includes(pagina)) {
    document.addEventListener('animationstart', () => { if (liviano) for (const a of document.getAnimations()) if (!frenadas.has(a)) frenar(a); }, true);
    if (forzado !== null) aplicarLiviano(forzado);
  }

  // ---------- Tema de temporada (los de src/temas.js) ----------
  // ?tema=halloween (o cualquiera de la lista que manda el servidor, o ninguno) fuerza el de esta fuente. Un nombre que no
  // existe (o ?tema=auto) se ignora y la fuente sigue el tema del inicio. ?navidad=1 / =0 sigue andando, de la 2.27
  const pedidoTema = q.get('tema') ?? (q.has('navidad') ? (q.get('navidad') !== '0' ? 'navidad' : 'ninguno') : null);
  let cargandoTema = null, ultimoTema = 'ninguno';
  const cargarScript = (src) => new Promise((listo, falla) => { const s = document.createElement('script'); s.src = src; s.onload = listo; s.onerror = falla; document.head.appendChild(s); });
  function aplicarTema(tema, validos = []) {
    ultimoTema = pedidoTema === 'ninguno' || validos.includes(pedidoTema) ? pedidoTema : tema || 'ninguno';
    if (window.Tema) return window.Tema.set(ultimoTema);
    if (ultimoTema === 'ninguno' || cargandoTema) return; // sin tema no se carga nada
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/temas.css'; document.head.appendChild(css);
    cargandoTema = cargarScript('/temas-dibujos.js').then(() => cargarScript('/temas.js'));
    cargandoTema.then(() => window.Tema && window.Tema.set(ultimoTema), () => { cargandoTema = null; }); // si falló, el próximo aviso lo reintenta
  }
  const aplicarEstilo = (j) => {
    if (CON_LIVIANO.includes(pagina)) aplicarLiviano(!j.animado);
    aplicarTema(j.tema, j.ids);
  };
  fetch('/api/estilo', { cache: 'no-store' }).then((r) => r.json()).then(aplicarEstilo).catch(() => { if (CON_LIVIANO.includes(pagina)) aplicarLiviano(true); aplicarTema('ninguno'); });

  // ---------- 🎨 Paleta de colores: lo general y lo de este overlay (lo que no se cambió queda de fábrica) ----------
  const COLOR_VAR = { principal: '--pal-principal', claro: '--pal-claro', oscuro: '--pal-oscuro', vino: '--pal-vino', texto: '--pal-texto', oro: '--pal-oro', plata: '--pal-plata' };
  const letrasCargadas = new Set();
  function cargarLetra(nombre) { // de Google Fonts (como las de siempre); sin internet queda la de respaldo
    if (!nombre || letrasCargadas.has(nombre)) return;
    letrasCargadas.add(nombre);
    const l = document.createElement('link'); l.rel = 'stylesheet';
    // sin pesos: varias de la lista solo tienen uno y Google rechaza el pedido si pides pesos que no existen
    l.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(nombre).replace(/%20/g, '+') + '&display=swap';
    document.head.appendChild(l);
  }
  function aplicarPaleta(j) {
    const p = { ...(j.general || {}), ...((j.overlays || {})[pagina] || {}) }, raiz = document.documentElement.style;
    // si cambias el principal y no tocas sus tonos claro/oscuro, salen de él (así no queda mezclado con el rojo de fábrica)
    if (p.principal) { p.claro ||= `color-mix(in srgb, ${p.principal} 65%, #fff)`; p.oscuro ||= `color-mix(in srgb, ${p.principal} 45%, #000)`; }
    p.vino = p.oscuro && `color-mix(in srgb, ${p.oscuro} 52%, #000)`; // el tono más oscuro de la marca (#4a0408) sale del oscuro
    for (const [campo, v] of Object.entries(COLOR_VAR)) { if (p[campo]) raiz.setProperty(v, p[campo]); else raiz.removeProperty(v); }
    for (const [campo, v] of [['letra_titulo', '--pal-f-titulo'], ['letra_texto', '--pal-f-texto']]) {
      if (p[campo]) { cargarLetra(p[campo]); raiz.setProperty(v, `'${p[campo]}'`); } else raiz.removeProperty(v);
    }
    if (p.escala) raiz.setProperty('--pal-escala', String(p.escala / 100)); else raiz.removeProperty('--pal-escala');
    dispatchEvent(new Event('paleta')); // para los overlays que ajustan el tamaño de los nombres a mano
    document.fonts?.ready.then(() => dispatchEvent(new Event('paleta')));
  }
  fetch('/api/paleta', { cache: 'no-store' }).then((r) => r.json()).then(aplicarPaleta).catch(() => {});

  try {
    new (window.EventoVivo || EventSource)('/events?overlay=1').onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      const p = m.payload || {};
      if (m.type === 'debug-revisar') responder();
      else if (m.type === 'estilo') aplicarEstilo(p);
      else if (m.type === 'paleta') aplicarPaleta(p);
      else if (m.type === 'recargar' && (!p.pagina || p.pagina === pagina)) responder('recargado desde el panel 🩺 Debug').finally(() => setTimeout(() => location.reload(), 300));
    };
  } catch {}
})();
