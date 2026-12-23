// Tren del hype con los temas de temporada (lo usa hype.html cuando hay un tema elegido en el inicio):
//   🎄 navidad: Papá Noel en su trineo tirado por renos; en la barra suma una bolsa de regalos por nivel
//   🎆 anionuevo: una botella de champán que da la vuelta, descorcha al frenar; en la barra suma una copa por nivel
// La entrada es la misma para los dos: una vuelta por la pantalla, frena en el centro y se estaciona en el lugar del
// trencito de la barra. En 3D con temas-3d.js (three.js); si la fuente de OBS no tiene WebGL, usa el dibujo (SVG) de abajo.
(() => {
  function reno(x, y, rudolph){
    return `<g transform="translate(${x} ${y})">
      <path d="M100 66 L120 90 M108 64 L128 84" stroke="#5a3418" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="72" cy="58" rx="50" ry="19" fill="#8b5a2b" stroke="#4a2a10" stroke-width="2"/>
      <ellipse cx="70" cy="66" rx="34" ry="8" fill="#c9965e" opacity=".7"/>
      <path d="M36 66 L20 90 M48 70 L40 96" stroke="#6b4020" stroke-width="7" stroke-linecap="round"/>
      <path d="M120 50 q12 -6 10 6" fill="#f3e6d0" stroke="#4a2a10" stroke-width="2"/>
      <path d="M34 50 Q24 40 22 26" stroke="#8b5a2b" stroke-width="15" stroke-linecap="round" fill="none"/>
      <ellipse cx="14" cy="24" rx="15" ry="9" fill="#8b5a2b" stroke="#4a2a10" stroke-width="2" transform="rotate(-12 14 24)"/>
      <path d="M22 16 L30 2 M27 8 L36 6 M16 15 L12 0 M14 7 L5 4" stroke="#d9b27c" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M26 18 q8 -2 9 4 q-6 2 -9 -4z" fill="#6b4020"/>
      <circle cx="14" cy="20" r="2.4" fill="#111"/>
      <circle cx="0" cy="27" r="${rudolph ? 6 : 4}" fill="${rudolph ? '#ff2a2a' : '#2a1a10'}"${rudolph ? ' class="nariz"' : ''}/>
      <path d="M40 46 Q42 62 40 76" stroke="#c8102e" stroke-width="7" fill="none"/>
      <circle cx="41" cy="78" r="5" fill="#ffd23a" stroke="#9a7400" stroke-width="1.5"/>
    </g>`;
  }
  function trineo(chico){
    const id = 'rudo' + (chico ? 'c' : 'g'); // un id distinto para el grande y el chico de la barra
    return `<defs><radialGradient id="${id}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff5050" stop-opacity=".9"/><stop offset="1" stop-color="#ff0000" stop-opacity="0"/></radialGradient></defs>
      <circle cx="6" cy="37" r="18" fill="url(#${id})" class="nariz"/>
      ${reno(132, 0, false)}${reno(6, 10, true)}
      <path d="M47 82 Q200 92 386 58 M173 72 Q280 82 386 58" stroke="#6b3a1e" stroke-width="2.5" fill="none"/>
      <path d="M286 114 Q258 112 262 128 Q268 138 292 133 L578 133 Q596 132 596 118" stroke="#ffd23a" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M330 112 L326 132 M440 112 L440 132 M540 112 L544 132" stroke="#ffd23a" stroke-width="5"/>
      <ellipse cx="528" cy="44" rx="40" ry="30" fill="#8a5a2c" stroke="#4a2a10" stroke-width="2"/>
      <rect x="500" y="10" width="22" height="20" fill="#2fd36b" stroke="#0b5f2a" stroke-width="2"/><rect x="509" y="10" width="4" height="20" fill="#ffd23a"/>
      <rect x="530" y="4" width="20" height="24" fill="#3aa8ff" stroke="#0b4f8a" stroke-width="2"/><rect x="538" y="4" width="4" height="24" fill="#fff"/>
      <ellipse cx="428" cy="50" rx="28" ry="26" fill="#d7141f" stroke="#7a0008" stroke-width="2"/>
      <rect x="401" y="56" width="54" height="7" fill="#1a1a1a"/><rect x="422" y="55" width="11" height="9" fill="#ffd23a"/>
      <path d="M404 44 Q392 52 386 58" stroke="#d7141f" stroke-width="10" stroke-linecap="round" fill="none"/><circle cx="385" cy="58" r="6" fill="#222"/>
      <circle cx="424" cy="17" r="13" fill="#f5c9a6"/>
      <path d="M410 18 Q412 40 425 44 Q438 40 438 18 Q430 26 424 25 Q416 26 410 18z" fill="#fff" stroke="#d8d8d8" stroke-width="1"/>
      <circle cx="419" cy="14" r="1.8" fill="#222"/><circle cx="416" cy="20" r="3" fill="#f29a8a"/>
      <path d="M410 8 Q420 -8 446 -2 Q456 2 452 14" fill="#d7141f" stroke="#7a0008" stroke-width="2"/>
      <rect x="407" y="4" width="32" height="8" rx="4" fill="#fff"/><circle cx="453" cy="15" r="5" fill="#fff"/>
      <path d="M300 64 Q296 110 336 114 L566 114 Q594 112 594 82 L594 56 Q570 66 540 68 L470 68 Q470 60 456 62 L350 64 Q320 62 300 64Z" fill="#c8102e" stroke="#6a0008" stroke-width="2.5"/>
      <path d="M306 70 Q306 104 340 106 L560 106" stroke="#ffd23a" stroke-width="3" fill="none"/>
      <path d="M340 86 q14 -12 28 0 q14 12 28 0 M520 86 q14 -12 28 0" stroke="#ffd23a" stroke-width="2.5" fill="none"/>`;
  }

  // botella dibujada (sin WebGL): acostada, el pico a la izquierda
  function botella(chico){
    const id = 'vid' + (chico ? 'c' : 'g');
    return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f8a57"/><stop offset=".45" stop-color="#0d4a2c"/><stop offset="1" stop-color="#062615"/></linearGradient></defs>
      <path d="M150 70 Q150 40 200 38 L250 36 Q300 22 330 22 L560 22 Q590 22 590 70 Q590 118 560 118 L330 118 Q300 118 250 104 L200 102 Q150 100 150 70Z" fill="url(#${id})" stroke="#031a0e" stroke-width="3"/>
      <path d="M340 32 L560 32" stroke="#ffffff" stroke-opacity=".35" stroke-width="6" stroke-linecap="round"/>
      <path d="M118 52 L210 46 L250 40 L250 100 L210 94 L118 88Z" fill="#ffc93a" stroke="#8a6400" stroke-width="2.5"/>
      <rect x="100" y="54" width="22" height="32" rx="6" fill="#c9a06a" stroke="#7a5a30" stroke-width="2"/>
      <rect x="380" y="34" width="120" height="72" rx="6" fill="#15120a" stroke="#e0b342" stroke-width="4"/>
      <text x="440" y="82" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="34" fill="#ffd23f">FELIZ</text>
      <path d="M372 30 L372 110 M508 30 L508 110" stroke="#ffc93a" stroke-width="5"/>`;
  }

  const MAX_VUELTA = 6;      // segundos: con canciones largas, el resto del tiempo flota en el centro
  const ESTACIONA_MS = 850;
  const MAX_OBJETOS = 6;     // bolsas o copas en la barra; después, "+N"
  const POSE_FINAL = 0.5;    // giro con que queda estacionado (y el de la barra): se ve de tres cuartos
  const FPS_BARRA = 30;
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---------- 3D: se carga solo con un tema elegido (son ~600 KB, el trineo y la botella juntos) ----------
  // Cada tema tiene dos lienzos (el grande de la entrada y el chico de la barra) y cada uno se crea UNA sola vez y se
  // reutiliza: los navegadores aguantan pocos contextos WebGL y los que se descartan no siempre se liberan.
  let cargando3d = null, sin3d = false;
  function cargar3d() {
    if (window.Trineo3D && window.Botella3D) return Promise.resolve(true);
    if (!cargando3d) {
      cargando3d = new Promise((ok) => {
        const s = document.createElement('script'); s.src = '/temas-3d.js';
        s.onload = () => ok(true);
        s.onerror = () => { cargando3d = null; ok(false); }; // el próximo intento lo vuelve a pedir
        document.head.appendChild(s);
      });
    }
    return cargando3d;
  }
  const lienzos = []; // todos, para cortar sus dibujos si se pierde el contexto
  // si la placa de video pierde el contexto (se reinicia el driver, OBS cambia de GPU…), queda el dibujo SVG
  function perderContexto() {
    if (sin3d) return;
    sin3d = true; for (const l of lienzos) l.vuelta++;
    for (const l of lienzos) l.lienzo?.parentNode?.classList.remove('en3d'); // el grande cuelga del vehículo y el chico de la barra
    window.dispatchEvent(new Event('tema')); // hype.html vuelve a pintar la barra (ahora dibujada)
  }
  function escena(cual, modelo, ancho, alto, clase) {
    if (sin3d || !modelo()) return null;
    if (!cual.escena) {
      cual.lienzo = document.createElement('canvas');
      cual.lienzo.className = clase; cual.lienzo.width = ancho; cual.lienzo.height = alto;
      cual.lienzo.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); perderContexto(); });
      cual.escena = modelo().crear(cual.lienzo);
      if (!cual.escena) { sin3d = true; return null; }
    }
    return cual.escena;
  }
  // dibuja mientras haga falta; cada arranque invalida al anterior (nunca quedan dos bucles)
  function animar(cual, fps, seguir) {
    const yo = ++cual.vuelta; let ultimo = 0;
    const paso = (t) => {
      if (yo !== cual.vuelta || !cual.escena) return;
      const estado = seguir();
      if (estado === 'parar') return;
      if (estado === 'esperar') { setTimeout(() => requestAnimationFrame(paso), 400); return; } // escondida: no gasta
      if (t - ultimo >= 1000 / fps - 1) { ultimo = t; cual.escena.dibujar(t); }
      requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }

  // ---------- La vuelta: posición en pantalla, tamaño y hacia dónde mira (giro: 0 = a la izquierda, π = a la derecha) ----------
  const VUELTA = [
    [0, 1900, -560, 0.4, 0],        // entra arriba a la derecha, por encima del título
    [0.3, -760, -540, 0.4, 0],
    [0.4, -820, -260, 0.42, Math.PI], // da la vuelta en la esquina izquierda (en 3D se ve de frente al girar)
    [0.66, 1300, 330, 0.45, Math.PI], // vuelve por abajo hacia la derecha
    [0.76, 1380, 120, 0.45, 0],       // gira otra vez
    [1, 0, 0, 1, POSE_FINAL],         // frena en el centro, grande, de tres cuartos (como en la imagen de modelo)
  ];
  const suave = (k) => k * k * (3 - 2 * k);
  const catmull = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  function enLaVuelta(k) {
    k = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; // arranca y frena suave
    let i = VUELTA.findIndex((p) => p[0] >= k); i = Math.max(1, i === -1 ? VUELTA.length - 1 : i);
    const a = VUELTA[Math.max(0, i - 2)], b = VUELTA[i - 1], c = VUELTA[i], d = VUELTA[Math.min(VUELTA.length - 1, i + 1)];
    const t = (k - b[0]) / (c[0] - b[0] || 1);
    return { dx: catmull(a[1], b[1], c[1], d[1], t), dy: catmull(a[2], b[2], c[2], d[2], t), s: catmull(a[3], b[3], c[3], d[3], t), giro: b[4] + (c[4] - b[4]) * suave(t) };
  }
  // en 3D el giro lo hace el modelo; dibujado, se da vuelta como una carta (espejo; de tres cuartos queda casi de costado)
  const espejo = (giro) => { const c = Math.cos(giro); return Math.abs(c) < 0.85 ? c / 0.85 : Math.sign(c); };
  const transformar = (p, en3d) => `translate(${p.dx}px, ${p.dy}px) scale(${p.s * (en3d ? 1 : espejo(p.giro))}, ${p.s})`;

  // El grande y el chico de la barra, medidos en pantalla (en px de 1920 × 1080: la fuente puede estar escalada)
  function medir(grandeEl, hud, escala) {
    const g = grandeEl.getBoundingClientRect();
    // la barra está escondida y aplastada (scaleY .02): se mide un instante sin transformación
    const transicion = hud.style.transition; hud.style.transition = 'none'; hud.style.transform = 'none';
    const c = hud.querySelector('#tren .loco').getBoundingClientRect();
    hud.style.transform = ''; void hud.offsetWidth; hud.style.transition = transicion;
    const centro = (r) => [(r.left + r.width / 2) / escala, (r.top + r.height / 2) / escala];
    const [gx, gy] = centro(g), [cx, cy] = centro(c);
    return { dx: cx - gx, dy: cy - gy, s: c.width / g.width };
  }

  // el lienzo 3D es más alto que la caja del tren (top -84px): todo gira y se achica desde el centro del lienzo,
  // así al estacionarse queda justo encima del de la barra
  const ORIGEN_3D = '50% 88px';
  const barraVisible = () => { const hud = document.getElementById('hud'); return hud && hud.classList.contains('on') && !document.body.classList.contains('dormido'); };

  // Un tema del tren: modelo 3D, dibujo SVG, subtítulo y lo que hace al frenar y al estacionarse
  // pausa: segundos que se queda en el centro antes de estacionarse (la botella descorcha ahí)
  function crearTema({ modelo, svg, subtitulo, alFrenar, alEstacionar, antesDeVolar, enLaBarra, pausa = 0, barraSinCancion = 6.4 }) {
    const grande = { lienzo: null, escena: null, vuelta: 0 }, chica = { lienzo: null, escena: null, vuelta: 0 };
    lienzos.push(grande, chica);

    async function entrada({ nivel, T, hasta, tg, intro, hud, escala, destello, confeti, chispas }) {
      const g = escena(grande, modelo, 1100, 344, 'tema3d'), en3d = !!g;
      for (const l of tg.querySelectorAll('canvas.tema3d')) if (l !== grande.lienzo) l.remove(); // el del otro tema
      if (en3d && grande.lienzo.parentNode !== tg) tg.appendChild(grande.lienzo);
      tg.classList.toggle('en3d', en3d);
      if (en3d) { antesDeVolar && antesDeVolar(g); g.nivel(nivel, false); g.pose(0); g.galope(1); animar(grande, 60, () => 'dibujar'); } // hasta guardar()
      tg.style.left = '410px'; tg.style.transform = ''; tg.style.transformOrigin = en3d ? ORIGEN_3D : '50% 50%';
      const parada = medir(en3d ? grande.lienzo : tg, hud, escala);
      // ladeo en las curvas; al final llega a 0 para que el grande y el chico queden iguales
      const poner = (p, k) => { tg.style.transform = transformar(p, en3d); if (en3d) g.pose(p.giro, Math.sin(p.giro * 2) * 0.12 * Math.min(1, (1 - k) * 8)); };
      poner(enLaVuelta(0), 0);
      await espera(hasta(T.entrada));
      destello(); intro.classList.add('titulo'); confeti(90);
      const vuelta = Math.min(MAX_VUELTA, Math.max(0.8, T.barra - 0.9 - T.entrada - pausa)) * 1000;
      await new Promise((listo) => {
        const t0 = performance.now();
        const paso = (t) => { const k = Math.min(1, (t - t0) / vuelta); poner(enLaVuelta(k), k); if (k < 1) requestAnimationFrame(paso); else listo(); };
        requestAnimationFrame(paso);
      });
      if (en3d) { g.galope(0.55); alFrenar && alFrenar(g, { chispas, confeti }); } else tg.classList.add('flota');
      await espera(hasta(T.barra - ESTACIONA_MS / 1000));
      // se estaciona: el título se va y baja y se achica hasta el lugar del de la barra
      tg.classList.remove('flota'); intro.classList.remove('titulo');
      if (en3d && alEstacionar) alEstacionar(g);
      await tg.animate([{ transform: transformar(enLaVuelta(1), en3d) }, { transform: `translate(${parada.dx}px, ${parada.dy}px) scale(${parada.s})` }],
        { duration: Math.min(ESTACIONA_MS, Math.max(300, hasta(T.barra))), easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' }).finished.catch(() => {});
      const loco = hud.querySelector('#tren .loco'); // no está si justo apagaron el tema durante la entrada
      if (loco) { const r = loco.getBoundingClientRect(); chispas((r.left + r.width / 2) / escala, (r.top + r.height / 2) / escala, 50, '#ffd23a'); }
    }

    // vuelve a dejar el grande fuera de la pantalla (como el tren) y deja de dibujarlo
    function guardar(tg) {
      grande.vuelta++;
      tg.getAnimations().forEach((a) => a.cancel()); tg.style.transform = ''; tg.style.transformOrigin = ''; tg.style.left = '2100px';
    }

    // la barra: suma un objeto por nivel (bolsa o copa; el nuevo cae con un rebote). true = la dibujó en 3D
    function pintarBarra(tren, nivel, nuevo) {
      const c = escena(chica, modelo, 576, 180, 'loco loco3d');
      if (!c) return false;
      if (chica.lienzo.parentNode !== tren) {
        soltarBarras();
        tren.innerHTML = '<span class="mas-mod"></span>';
        tren.prepend(chica.lienzo);
        c.galope(0.55); c.pose(POSE_FINAL); enLaBarra && enLaBarra(c);
        animar(chica, FPS_BARRA, () => (barraVisible() ? 'dibujar' : 'esperar'));
      }
      tren.classList.add('en3d');
      c.nivel(Math.min(nivel, MAX_OBJETOS), nuevo);
      tren.querySelector('.mas-mod').textContent = nivel > MAX_OBJETOS ? '+' + (nivel - MAX_OBJETOS) : '';
      return true;
    }
    function soltar() { chica.vuelta++; if (chica.lienzo) chica.lienzo.remove(); }

    return { dibujo: svg, entrada, guardar, pintarBarra, subtitulo, barraSinCancion, soltar };
  }
  // deja de dibujar las barras 3D de todos los temas (los lienzos quedan guardados para la próxima vez)
  function soltarBarras() {
    for (const t of Object.values(temas)) t.soltar();
    document.getElementById('tren')?.classList.remove('en3d');
  }

  // Golden Kappa y Tesoro conservan su aviso; el tren normal dice lo del tema
  const especial = (e) => e.tipo === 'golden_kappa' || e.tipo === 'treasure';
  const temas = {
    navidad: crearTema({
      modelo: () => window.Trineo3D, svg: trineo,
      subtitulo: (e, normal) => (especial(e) ? normal : '¡JO JO JO! · ¡SUBAN AL TRINEO! · NIVEL ' + e.nivel),
    }),
    anionuevo: crearTema({
      modelo: () => window.Botella3D, svg: botella,
      subtitulo: (e, normal) => (especial(e) ? normal : '¡FELIZ AÑO NUEVO! · ¡A BRINDAR! · NIVEL ' + e.nivel),
      antesDeVolar: (g) => g.vuelo(),
      alFrenar: (g, { confeti }) => { g.descorchar(); setTimeout(() => confeti(60), 450); }, // ¡pop!
      alEstacionar: (g) => g.barra(true),  // la botella va a su lugar y aparecen las copas
      enLaBarra: (c) => c.barra(false),
      pausa: 1.6, barraSinCancion: 7.2, // tiempo para que se vea el descorche en el centro
    }),
  };
  // temas: cada uno con su entrada y su barra · soltarBarras: deja de dibujar la barra 3D · cargar3d: trae los modelos
  window.HypeTemas = { temas, soltarBarras, cargar3d };
})();
