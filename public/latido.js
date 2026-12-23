// Vigilante de overlays (para el panel 🩺 Debug). No hace nada solo:
//  • Guarda los errores que tenga el overlay.
//  • Cuando tocas "Revisar" en el panel 🩺 Debug, responde que está vivo (y desde dónde: OBS o navegador).
//  • Cuando tocas "Recargar" en el panel, se recarga.
//  • Modo liviano (Podio y Metas → "Animaciones de fondo" apagado): en Metas, Top general, Podio y Reyes
//    frena las animaciones que se repiten sin fin (brillos, rayas, rebotes). Las que pasan una vez (un aporte nuevo) siguen.
//    En una fuente de OBS se puede forzar con ?animado=1 o ?liviano=1 al final de la dirección.
//  • Tema de temporada (inicio → 🎨 Estilo de los overlays): carga temas.js/.css y cambia en vivo (Navidad, Año Nuevo).
//    En una fuente se puede forzar con ?tema=navidad, ?tema=anionuevo o ?tema=ninguno.
(() => {
  if (window.__latido) return; window.__latido = true;
  const pagina = location.pathname.replace(/\.html$/, '') || '/';
  const id = Math.random().toString(36).slice(2, 10);
  const inicio = Date.now();
  const errores = [];

  const responder = (evento) => fetch('/api/latido', {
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

  // ---------- Tema de temporada (navidad / anionuevo) ----------
  // ?tema=navidad|anionuevo|ninguno fuerza el de esta fuente (?navidad=1 / =0 sigue andando, de la 2.27)
  const TEMAS = ['ninguno', 'navidad', 'anionuevo'];
  const temaForzado = TEMAS.includes(q.get('tema')) ? q.get('tema') : q.has('navidad') ? (q.get('navidad') !== '0' ? 'navidad' : 'ninguno') : null;
  let cargandoTema = null, ultimoTema = 'ninguno';
  function aplicarTema(tema) {
    ultimoTema = temaForzado ?? tema ?? 'ninguno';
    if (window.Tema) return window.Tema.set(ultimoTema);
    if (ultimoTema === 'ninguno' || cargandoTema) return; // sin tema no se carga nada
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/temas.css'; document.head.appendChild(css);
    cargandoTema = new Promise((listo, falla) => { const s = document.createElement('script'); s.src = '/temas.js'; s.onload = listo; s.onerror = falla; document.head.appendChild(s); });
    cargandoTema.then(() => window.Tema && window.Tema.set(ultimoTema), () => { cargandoTema = null; }); // si falló, el próximo aviso lo reintenta
  }
  const aplicarEstilo = (j) => {
    if (CON_LIVIANO.includes(pagina)) aplicarLiviano(!j.animado);
    aplicarTema(j.tema);
  };
  fetch('/api/estilo', { cache: 'no-store' }).then((r) => r.json()).then(aplicarEstilo).catch(() => { if (CON_LIVIANO.includes(pagina)) aplicarLiviano(true); aplicarTema('ninguno'); });

  try {
    new (window.EventoVivo || EventSource)('/events?overlay=1').onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      const p = m.payload || {};
      if (m.type === 'debug-revisar') responder();
      else if (m.type === 'estilo') aplicarEstilo(p);
      else if (m.type === 'recargar' && (!p.pagina || p.pagina === pagina)) responder('recargado desde el panel 🩺 Debug').finally(() => setTimeout(() => location.reload(), 300));
    };
  } catch {}
})();
