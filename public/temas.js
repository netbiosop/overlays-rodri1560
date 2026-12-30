// Temas de temporada de los overlays (se eligen en el inicio → 🎨 Estilo de los overlays, uno a la vez, o
// "Automático" según la fecha, con el calendario de src/temas.js):
//   🎄 navidad: nieve suave, guirnalda de luces de colores y gorrito de Santa
//   🎆 anionuevo: fuegos artificiales chiquitos, guirnalda dorada y plateada y gorrito de fiesta
//   y los de cada fecha (💘 San Valentín, 🎭 Carnaval, 🐰 Pascua, ☘️ San Patricio, 🇦🇷 Fiestas Patrias, 🎈 Día del Niño,
//   🌸 Primavera, 🎃 Halloween, 💀 Día de Muertos): cada uno con su accesorio, sus partículas, su guirnalda y sus colores
// Lo carga latido.js, después de temas-dibujos.js (o se fuerza con ?tema=halloween, ?tema=ninguno… en la dirección de la fuente).
// No toca el diseño de cada overlay: dibuja en una capa encima, siguiendo la caja principal de cada uno,
// y solo mientras esa caja se ve (el tren del hype, los créditos o la ruleta no se decoran cuando están escondidos).
(() => {
  if (window.Tema) return;
  const pagina = location.pathname.replace(/\.html$/, '') || '/';
  // caja: donde caen las partículas y que decide si se ve · gorro: elemento que lleva el gorrito
  // luces: elemento con guirnalda · lucesModo: 'sobre' (encima de su borde de arriba, para líneas) o 'abajo' (cuelga del
  //   borde de abajo); sin modo va arriba de la caja si hay lugar y si no, abajo (para no tapar títulos ni números)
  const CONF = {
    '/overlay': { caja: '#card', gorro: '#card', luces: '#card', lucesModo: 'abajo' },
    '/metas': { caja: '#wrap', gorro: '.m-titulo', luces: '.m-linea', lucesModo: 'sobre' },
    '/podio': { caja: '#card', gorro: '.m-titulo', luces: '#card' },
    '/top-general': { caja: '#wrap', gorro: '.m-titulo', luces: '.m-linea', lucesModo: 'sobre' },
    '/reyes': { caja: '#wrap', gorro: '.m-titulo', luces: '#tronos', lucesModo: 'abajo' },
    '/codigo-tarjeta': { caja: '#card', gorro: '.m-chapa', luces: '#card' },
    '/metacola': { caja: '#wrap', gorro: '#title', luces: '#bar', lucesModo: 'sobre' }, // abajo taparía el %
    '/codigo-cinta': { caja: '#cinta', gorro: '#pin', sinParticulas: true },
    '/hype': { caja: '#hud', luces: '#hud', lucesModo: 'sobre' },
    '/voz': { caja: '#b', gorro: '#b', luces: '#b' },
    '/musica': { caja: '#card', gorro: '#img', luces: '#card' },
    '/ruleta': { caja: '#wrap', gorro: '#titulo' },
    '/creditos': { caja: '#fondo', gorro: '#rollo .titulo', gorroMax: 96, luces: '#fondo', lucesModo: 'sobre' },
    '/trivia': { caja: '#tarjeta', gorro: '#logo', gorroMax: 70, luces: '#tarjeta', lucesModo: 'sobre' },
  };
  const conf = CONF[pagina];
  const raiz = document.documentElement;
  const NS = 'http://www.w3.org/2000/svg';

  // Gorritos (también los usan los patitos para dibujarlos en su lienzo)
  const SANTA = `<svg xmlns="${NS}" viewBox="0 0 100 90"><path d="M14 70 C18 40 40 12 70 10 C84 9 94 22 92 40 C88 30 80 26 72 30 C60 36 54 52 52 70 Z" fill="#d7141f" stroke="#7a0008" stroke-width="3"/><path d="M30 34 C42 20 56 14 70 14" fill="none" stroke="#ff5560" stroke-width="5" stroke-linecap="round" opacity=".6"/><rect x="6" y="62" width="60" height="20" rx="10" fill="#fff" stroke="#c9ccd3" stroke-width="2"/><circle cx="90" cy="46" r="10" fill="#fff" stroke="#c9ccd3" stroke-width="2"/></svg>`;
  // cono de fiesta a rayas negro y dorado, con borde brillante y pompón de flecos
  const FIESTA = `<svg xmlns="${NS}" viewBox="0 0 100 90"><defs><clipPath id="cono"><path d="M18 80 L52 6 L86 80 Z"/></clipPath><linearGradient id="oro" x1="0" x2="1"><stop offset="0" stop-color="#fff1a8"/><stop offset=".5" stop-color="#ffc72c"/><stop offset="1" stop-color="#b8860b"/></linearGradient></defs><g clip-path="url(#cono)"><rect x="0" y="0" width="100" height="90" fill="#141414"/><path d="M-10 70 L60 0 L72 0 L2 70Z M10 90 L90 10 L100 10 L100 22 L32 90Z M40 90 L100 30 L100 44 L54 90Z" fill="url(#oro)"/></g><path d="M18 80 L52 6 L86 80 Z" fill="none" stroke="#6b5200" stroke-width="2.5"/><rect x="12" y="74" width="80" height="12" rx="6" fill="url(#oro)" stroke="#6b5200" stroke-width="2"/><g stroke="#ffd23f" stroke-width="3" stroke-linecap="round"><path d="M52 8 L44 -2 M52 8 L52 -4 M52 8 L60 -2 M52 8 L40 4 M52 8 L64 4"/></g><circle cx="52" cy="7" r="5" fill="#fff6c8"/></svg>`;
  const imagen = (svg) => { const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); return i; };
  const VARIANTES = {
    navidad: { gorro: imagen(SANTA), focos: ['#ff2b3a', '#2fd36b', '#ffd23f', '#3aa8ff'], cable: '#1d3b1f', particulas: nieve },
    anionuevo: { gorro: imagen(FIESTA), focos: ['#ffd23f', '#e9edf2', '#ffb02e', '#fff6d6'], cable: '#4a3c12', particulas: fuegos },
  };
  const CHISPAS = ['#ffd23f', '#ffffff', '#ff4d6d', '#5ab8ff', '#c77dff', '#7dffb0'];

  // Temas de cada fecha: dibujos y colores en temas-dibujos.js (lo carga latido.js antes que este)
  const { ACCESORIOS = {}, DE_CADA_FECHA = {} } = window.TemaDibujos || {};
  for (const [id, t] of Object.entries(DE_CADA_FECHA)) {
    VARIANTES[id] = { cable: '#2a2a2a', ...t, gorro: imagen(ACCESORIOS[id]), particulas: dibujarPiezas,
      tandas: t.tandas.map((c) => ({ ...c, img: c.img && c.img.map(imagen), confeti: c.confeti === true ? t.focos : c.confeti })) };
  }

  let tema = 'ninguno', v = null, capa = null, lienzo = null, ctx = null, gorro = null, luces = null, ancho = 0, copos = [], vivo = false, ultimo = 0;
  let chispas = [], destellos = [], proximoFuego = 0;
  const $ = (sel) => (sel ? document.querySelector(sel) : null);

  function armar() {
    if (capa || !conf) return;
    capa = document.createElement('div');
    capa.id = 'tema-capa';
    if (!conf.sinParticulas) { lienzo = document.createElement('canvas'); ctx = lienzo.getContext('2d'); capa.appendChild(lienzo); }
    if (conf.luces) { luces = document.createElementNS(NS, 'svg'); luces.setAttribute('class', 'tema-luces'); capa.appendChild(luces); }
    if (conf.gorro) { gorro = document.createElement('img'); gorro.className = 'tema-gorro'; gorro.alt = ''; capa.appendChild(gorro); }
    document.documentElement.appendChild(capa); // fuera del body: algunos overlays lo escalan (la cinta) y movería la capa
  }

  // ¿La caja se ve? (tamaño, display, visibility y opacidad de ella y de quienes la contienen)
  function seVe(el) {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return false;
    }
    return true;
  }

  // Guirnalda: un cable que cuelga entre ganchos y focos que titilan (los colores son del tema)
  // (o banderines de colores, o papel picado en Día de Muertos)
  function armarLuces(w) {
    ancho = w;
    const tipo = v.guirnalda || 'luces', paso = tipo === 'luces' ? 26 : 22, n = Math.max(2, Math.floor(w / paso)), sep = w / n, colores = v.focos;
    let d = 'M0 3', focos = '';
    for (let i = 0; i < n; i++) {
      const x0 = i * sep, x1 = x0 + sep;
      d += tipo === 'luces' ? ` Q${x0 + sep / 2} 12 ${x1} 3` : ` L${x1} 3`;
      const fx = x0 + sep / 2, c = colores[i % colores.length];
      if (tipo === 'banderines') focos += `<path d="M${x0 + 1.5} 3 L${x1 - 1.5} 3 L${fx} 19 Z" fill="${c}" stroke="rgba(0,0,0,.25)" stroke-width=".8"/>`;
      else if (tipo === 'papel') focos += `<path d="M${x0 + 1} 3 L${x1 - 1} 3 L${x1 - 1} 17 L${x1 - 4} 20 L${fx} 17 L${x0 + 4} 20 L${x0 + 1} 17 Z" fill="${c}" opacity=".92"/><circle cx="${fx}" cy="9" r="2.2" fill="rgba(0,0,0,.35)"/><path d="M${fx - 5} 14 L${fx - 3} 12 L${fx - 1} 14 M${fx + 1} 14 L${fx + 3} 12 L${fx + 5} 14" stroke="rgba(0,0,0,.35)" stroke-width="1.3" fill="none"/>`;
      else focos += `<g class="foco" style="animation-delay:${(i % 4) * 0.35 + (i % 3) * 0.2}s"><rect x="${fx - 2.5}" y="6" width="5" height="4" rx="1" fill="#2a2a2a"/><ellipse cx="${fx}" cy="14.5" rx="4" ry="5.5" fill="${c}" style="--c:${c}"/></g>`;
    }
    luces.setAttribute('viewBox', `0 0 ${w} 22`);
    luces.setAttribute('width', w); luces.setAttribute('height', 22);
    luces.innerHTML = `<path d="${d}" fill="none" stroke="${v.cable}" stroke-width="2"/>${focos}`;
  }

  function nuevoCopo(r, arriba) {
    return { x: r.left + Math.random() * r.width, y: arriba ? r.top - 4 : r.top + Math.random() * r.height, rad: 0.8 + Math.random() * 2, vy: 0.25 + Math.random() * 0.55, fase: Math.random() * 6.28, a: 0.55 + Math.random() * 0.4 };
  }

  // El lienzo mide lo mismo que la caja (no toda la pantalla) y se dibuja a 30 cuadros por segundo
  function ajustarLienzo(r) {
    const w = Math.ceil(r.width), h = Math.ceil(r.height);
    if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; reiniciarParticulas(); }
    lienzo.style.transform = `translate(${Math.round(r.left)}px, ${Math.round(r.top)}px)`;
    return [w, h];
  }
  // Lo que hacen todas las partículas al empezar un cuadro: medir el lienzo, el tiempo que pasó y borrar.
  // seguir = true: no hace falta redibujar (devuelve ancho 0)
  function empezarCuadro(r, t, seguir) {
    const [w, h] = ajustarLienzo(r);
    const dt = Math.min(3, (t - ultimo) / 16.7 || 1); ultimo = t;
    if (seguir) return [0, 0, 0];
    ctx.globalAlpha = 1; ctx.clearRect(0, 0, w, h);
    return [w, h, dt];
  }
  function nieve(r, t, liviano) {
    const [w, h, dt] = empezarCuadro(r, t);
    const cuantos = Math.max(8, Math.min(70, Math.round((w * h) / 9000)));
    const caja = { left: 0, top: 0, width: w, height: h, right: w, bottom: h };
    while (copos.length < cuantos) copos.push(nuevoCopo(caja, false));
    copos.length = cuantos;
    ctx.fillStyle = '#fff';
    for (const c of copos) {
      if (!liviano) { c.y += c.vy * dt; c.fase += 0.02 * dt; c.x += Math.sin(c.fase) * 0.3 * dt; }
      if (c.y - c.rad > h || c.x < -6 || c.x > w + 6) Object.assign(c, nuevoCopo(caja, true));
      ctx.globalAlpha = c.a; ctx.beginPath(); ctx.arc(c.x, c.y, c.rad, 0, 6.283); ctx.fill();
    }
  }

  // 🎆 Fuegos artificiales chiquitos: estallidos de chispas que caen y se apagan, más unos destellos quietos
  function estallido(w, h) {
    const x = w * (0.12 + Math.random() * 0.76), y = h * (0.15 + Math.random() * 0.45);
    const color = CHISPAS[Math.floor(Math.random() * CHISPAS.length)], n = 18 + Math.floor(Math.random() * 14), fuerza = Math.min(w, h) * (0.012 + Math.random() * 0.01);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + Math.random() * 0.2, vel = fuerza * (0.6 + Math.random() * 0.5);
      chispas.push({ x, y, vx: Math.cos(a) * vel, vy: Math.sin(a) * vel, vida: 1, color, rad: 1 + Math.random() * 1.3 });
    }
  }
  function fuegos(r, t, liviano) {
    const [w, h, dt] = empezarCuadro(r, t);
    // destellos quietos (siempre, también en modo liviano)
    const cuantos = Math.max(6, Math.min(40, Math.round((w * h) / 14000)));
    while (destellos.length < cuantos) destellos.push({ x: Math.random() * w, y: Math.random() * h, fase: Math.random() * 6.28, rad: 0.8 + Math.random() * 1.4 });
    destellos.length = cuantos;
    for (const c of destellos) {
      if (!liviano) c.fase += 0.06 * dt;
      ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(c.fase)); ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.arc(c.x, c.y, c.rad, 0, 6.283); ctx.fill();
    }
    if (liviano) return;
    // un estallido cada 1 a 2,5 s (más seguido en cajas grandes)
    if (t >= proximoFuego) { estallido(w, h); proximoFuego = t + (1000 + Math.random() * 1500) / Math.min(2.5, Math.max(1, (w * h) / 250000)); }
    chispas = chispas.filter((c) => c.vida > 0);
    for (const c of chispas) {
      c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 0.035 * dt; c.vx *= 0.985; c.vida -= 0.016 * dt;
      ctx.globalAlpha = Math.max(0, c.vida); ctx.strokeStyle = c.color; ctx.lineWidth = c.rad;
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x - c.vx * 2.2, c.y - c.vy * 2.2); ctx.stroke();
    }
  }

  // Temas de cada fecha: tandas de imágenes o papelitos que bajan, suben o vuelan de costado (y niebla en Halloween)
  const TOPE_PIEZAS = 70; // en total, aunque la caja sea de pantalla completa (créditos, trivia)
  let piezasVivas = [], quieto = false;
  function nuevaPieza(tanda, w, h, entrando) {
    const [t0, t1] = tanda.tam, [v0, v1] = tanda.vel, tam = t0 + Math.random() * (t1 - t0), vel = v0 + Math.random() * (v1 - v0);
    const p = { tanda, tam, vel, fase: Math.random() * 6.28, giro: (Math.random() - 0.5) * 0.06, ang: Math.random() * 6.28,
      img: tanda.img && tanda.img[Math.floor(Math.random() * tanda.img.length)], color: tanda.confeti && tanda.confeti[Math.floor(Math.random() * tanda.confeti.length)] };
    if (tanda.dir === 'vuela') { p.izq = Math.random() < 0.5; p.x = entrando ? (p.izq ? w + tam : -tam) : Math.random() * w; p.y = h * (0.1 + Math.random() * 0.7); }
    else { p.x = Math.random() * w; p.y = entrando ? (tanda.dir === 'sube' ? h + tam : -tam) : Math.random() * h; }
    return p;
  }
  // Cada SVG se pasa a un lienzo una sola vez por tamaño (dibujar un SVG cada cuadro cuesta unas 3 veces más)
  const pasados = new WeakMap();
  function pasado(img, tam) {
    if (!img.complete || !img.naturalWidth) return null;
    const ancho = Math.max(2, Math.round(tam / 2) * 2), alto = Math.max(2, Math.round(ancho * img.naturalHeight / img.naturalWidth));
    let porTam = pasados.get(img); if (!porTam) pasados.set(img, porTam = new Map());
    let c = porTam.get(ancho);
    if (!c) { c = document.createElement('canvas'); c.width = ancho; c.height = alto; c.getContext('2d').drawImage(img, 0, 0, ancho, alto); porTam.set(ancho, c); }
    return c;
  }
  function dibujarPiezas(r, t, liviano) {
    const [w, h, dt] = empezarCuadro(r, t, liviano && quieto);
    if (!w) return; // modo liviano y ya está dibujado: no cambia nada
    if (v.niebla) { const g = ctx.createLinearGradient(0, h * 0.55, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, v.niebla); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
    if (!piezasVivas.length) {
      const cuantas = v.tandas.map((c) => Math.max(1, Math.min(60, Math.round(c.cada * (w * h) / 10000))));
      const k = Math.min(1, TOPE_PIEZAS / cuantas.reduce((a, b) => a + b, 0));
      v.tandas.forEach((c, i) => { for (let j = 0; j < Math.max(1, Math.round(cuantas[i] * k)); j++) piezasVivas.push(nuevaPieza(c, w, h, false)); });
    }
    quieto = liviano;
    for (const p of piezasVivas) {
      const c = p.tanda;
      if (!liviano) {
        p.fase += 0.03 * dt; p.ang += p.giro * dt;
        if (c.dir === 'vuela') { p.x += (p.izq ? -1 : 1) * p.vel * 1.6 * dt; p.y += Math.sin(p.fase * 2) * 0.6 * dt; }
        else { p.y += (c.dir === 'sube' ? -1 : 1) * p.vel * dt; p.x += Math.sin(p.fase) * 0.35 * dt; }
      }
      const fuera = c.dir === 'vuela' ? (p.x < -p.tam * 2 || p.x > w + p.tam * 2) : c.dir === 'sube' ? p.y < -p.tam * 2 : p.y > h + p.tam * 2;
      if (fuera) Object.assign(p, nuevaPieza(c, w, h, true));
      ctx.save(); ctx.translate(p.x, p.y); ctx.globalAlpha = c.dir === 'sube' ? 0.85 : 0.9;
      if (p.img) {
        if (c.dir === 'vuela') { const aleteo = liviano ? 1 : 0.65 + 0.35 * Math.abs(Math.sin(p.fase * 6)); ctx.scale(p.izq ? -1 : 1, aleteo); }
        else ctx.rotate(c.dir === 'sube' ? Math.sin(p.fase) * 0.25 : p.ang);
        const b = pasado(p.img, p.tam);
        if (b) ctx.drawImage(b, -b.width / 2, -b.height / 2);
      } else { ctx.rotate(p.ang); ctx.scale(1, liviano ? 1 : Math.abs(Math.cos(p.fase * 3)) * 0.8 + 0.2); ctx.fillStyle = p.color; ctx.fillRect(-p.tam / 2, -p.tam / 4, p.tam, p.tam / 2); }
      ctx.restore();
    }
  }

  // Guirnalda: 'sobre' el borde de arriba (líneas), 'arriba' de la caja si hay lugar, o colgando del borde de abajo
  function ubicarLuces(H) {
    const el = $(conf.luces), r = el && el.getBoundingClientRect();
    if (!r || r.width <= 20) { luces.style.display = 'none'; return; }
    const w = Math.round(r.width);
    if (Math.abs(w - ancho) > 2) armarLuces(w);
    const modo = conf.lucesModo || (r.top - 20 >= 0 ? 'arriba' : 'abajo');
    const y = { sobre: Math.max(0, r.top - 5), arriba: r.top - 20, abajo: Math.min(H - 22, r.bottom - 3) }[modo];
    luces.style.display = '';
    luces.style.transform = `translate(${Math.round(r.left)}px, ${Math.round(y)}px)`;
  }

  // Gorrito en la esquina de arriba a la izquierda del elemento, inclinado. Si el elemento salió de la pantalla
  // (el título de los créditos al subir), el gorro se va con él.
  function ubicarGorro(H) {
    const el = $(conf.gorro), r = el && el.getBoundingClientRect();
    const tam = r ? Math.max(22, Math.min(conf.gorroMax || 46, r.height * 0.9)) : 0;
    if (!r || r.width <= 4 || r.bottom < tam * 0.3 || r.top > H) { gorro.style.display = 'none'; return; }
    gorro.style.display = '';
    gorro.style.width = tam + 'px';
    gorro.style.transform = `translate(${Math.max(0, Math.round(r.left - tam * 0.35))}px, ${Math.max(0, Math.round(r.top - tam * 0.6))}px) rotate(-18deg)`;
  }

  function reiniciarParticulas() { copos = []; chispas = []; destellos = []; piezasVivas = []; quieto = false; }

  let ultimoDibujo = 0;
  function cuadro(t) {
    if (!v) { vivo = false; return; }
    let espera = 0; // 0 = el próximo cuadro; si no, milisegundos
    try {
      const caja = $(conf.caja);
      const visible = seVe(caja);
      capa.style.display = visible ? '' : 'none';
      if (!visible) espera = 300; // escondida: revisa 3 veces por segundo y no dibuja
      else if (t - ultimoDibujo >= 32) { // 30 cuadros por segundo alcanzan
        ultimoDibujo = t;
        const liviano = raiz.classList.contains('liviano');
        if (lienzo) v.particulas(caja.getBoundingClientRect(), t, liviano);
        if (luces) ubicarLuces(innerHeight);
        if (gorro) ubicarGorro(innerHeight);
        if (liviano) espera = 250; // modo liviano: todo quieto, solo se acomoda 4 veces por segundo
      }
    } catch (e) { console.error('[Tema]', e); espera = 1000; }
    if (espera) setTimeout(() => requestAnimationFrame(cuadro), espera); else requestAnimationFrame(cuadro);
  }

  // tema: 'ninguno' o uno de VARIANTES
  function set(nuevo) {
    nuevo = Object.hasOwn(VARIANTES, nuevo) ? nuevo : 'ninguno';
    for (const t of Object.keys(VARIANTES)) raiz.classList.toggle(t, t === nuevo);
    if (nuevo === tema) return;
    tema = nuevo; v = VARIANTES[nuevo] || null;
    // los temas de cada fecha pintan los detalles de la marca con sus colores (temas.css: html.tema-acentos)
    raiz.classList.toggle('tema-acentos', !!v?.acentos);
    if (v?.acentos) { ['--tema-a', '--tema-b', '--tema-c'].forEach((k, i) => raiz.style.setProperty(k, v.acentos[i])); raiz.style.setProperty('--tema-giro', v.giro + 'deg'); }
    window.dispatchEvent(new Event('tema')); // los patitos y el tren del hype se redibujan con el tema nuevo
    if (!conf) return; // los patitos solo usan el gorro (window.Tema.gorro)
    armar();
    capa.style.display = v ? '' : 'none';
    if (!v) return;
    ancho = 0; reiniciarParticulas();           // la guirnalda y las partículas se rehacen con los colores nuevos
    if (gorro) gorro.src = v.gorro.src;
    if (!vivo) { vivo = true; ultimo = performance.now(); requestAnimationFrame(cuadro); }
  }

  window.Tema = { set, get tema() { return tema; }, get gorro() { return v && v.gorro; } };
})();
