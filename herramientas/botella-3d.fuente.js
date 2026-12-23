// 🎆 Botella de champán en 3D (three.js) para el tren del hype de Año Nuevo. Se arma junto con el trineo:
// ver herramientas/temas-3d.fuente.js.
//
// window.Botella3D.crear(canvas) → escena con: nivel(n, conAnimacion) · pose(giro, ladeo) · galope(velocidad) · dibujar(t)
//   · descorchar()  → se para, salta el corcho y sale espuma con brillos dorados
//   · barra(animar) → la botella va a su lugar de la barra (a la izquierda) y aparecen las copas (una por nivel)
// Volando, la botella va acostada con el pico hacia la izquierda (−X) y gira sobre sí misma.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshStandardMaterial, MeshBasicMaterial, HemisphereLight, DirectionalLight,
  LatheGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, Vector2, BufferGeometry, BufferAttribute, Points, PointsMaterial,
  AdditiveBlending, CanvasTexture, Vector3, SRGBColorSpace, ACESFilmicToneMapping, DoubleSide,
} from 'three';

const perfil = (pts) => pts.map(([x, y]) => new Vector2(x, y));
const malla = (geo, mat, x = 0, y = 0, z = 0) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); return m; };

function etiqueta() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#15120a'); g.addColorStop(1, '#2a2210');
  x.fillStyle = g; x.fillRect(0, 0, 512, 256);
  x.strokeStyle = '#e0b342'; x.lineWidth = 6; x.strokeRect(14, 14, 484, 228); x.lineWidth = 2; x.strokeRect(26, 26, 460, 204);
  // el año que empieza (igual que la cuenta regresiva: en diciembre, el que viene)
  const hoy = new Date(), ano = hoy.getMonth() === 11 ? hoy.getFullYear() + 1 : hoy.getFullYear();
  x.fillStyle = '#ffd23f'; x.textAlign = 'center'; x.font = 'bold 96px Georgia, serif'; x.fillText(String(ano), 256, 140);
  x.font = 'bold 34px Georgia, serif'; x.fillStyle = '#f3e3b0'; x.fillText('FELIZ AÑO NUEVO', 256, 196);
  for (const [px, py] of [[60, 70], [452, 70], [60, 186], [452, 186]]) { x.beginPath(); x.arc(px, py, 7, 0, 6.283); x.fill(); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

function materiales() {
  return {
    vidrio: new MeshStandardMaterial({ color: 0x0d4a2c, roughness: 0.08, metalness: 0.35, emissive: 0x021208 }),
    oro: new MeshStandardMaterial({ color: 0xffc93a, roughness: 0.32, metalness: 0.85 }),
    papel: new MeshStandardMaterial({ map: etiqueta(), roughness: 0.6 }),
    corcho: new MeshStandardMaterial({ color: 0xc9a06a, roughness: 0.9 }),
    copa: new MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.28, side: DoubleSide, depthWrite: false }),
    vino: new MeshStandardMaterial({ color: 0xffd65a, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.85, emissive: 0x5a3c00 }),
    burbuja: new MeshBasicMaterial({ color: 0xfff6d0, transparent: true, opacity: 0.8 }),
  };
}

// ---------- La botella (de pie: la base en y=0, el pico arriba) ----------
function botella(M) {
  const g = new Group();
  g.add(new Mesh(new LatheGeometry(perfil([[0, 0], [0.5, 0.0], [0.56, 0.06], [0.58, 0.3], [0.58, 2.2], [0.54, 2.55], [0.38, 2.95], [0.24, 3.2], [0.21, 3.5], [0.21, 3.86], [0.25, 3.92], [0.25, 4.0], [0, 4.0]]), 40), M.vidrio));
  // etiqueta alrededor del cuerpo y collarín dorado
  const et = new Mesh(new CylinderGeometry(0.595, 0.595, 0.95, 40, 1, true, -Math.PI * 0.62, Math.PI * 1.24), M.papel); et.position.y = 1.45; et.rotation.y = Math.PI / 2; g.add(et);
  g.add(malla(new CylinderGeometry(0.6, 0.6, 0.08, 40, 1, true), M.oro, 0, 1.96, 0));
  g.add(malla(new CylinderGeometry(0.6, 0.6, 0.08, 40, 1, true), M.oro, 0, 0.94, 0));
  // papel dorado del pico, un poco arrugado
  const foil = perfil([[0.4, 2.85], [0.27, 3.15], [0.235, 3.5], [0.235, 3.88], [0.27, 3.94], [0.27, 4.05], [0.12, 4.1]]);
  g.add(new Mesh(new LatheGeometry(foil, 18), M.oro));
  const anillo = malla(new TorusGeometry(0.25, 0.035, 8, 24), M.oro, 0, 3.55, 0); anillo.rotation.x = Math.PI / 2; g.add(anillo); // anillo del cuello
  // corcho con su jaulita de alambre (sale volando al descorchar)
  const corcho = new Group(); corcho.position.y = 4.05; g.add(corcho);
  corcho.add(malla(new CylinderGeometry(0.2, 0.22, 0.32, 20), M.corcho, 0, 0.12, 0));
  const tapa = malla(new SphereGeometry(0.26, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.corcho, 0, 0.26, 0); tapa.scale.y = 0.6; corcho.add(tapa);
  corcho.add(malla(new CylinderGeometry(0.27, 0.27, 0.04, 20), M.oro, 0, 0.29, 0));
  return { g, corcho };
}

// ---------- Copa de champán (flauta) con burbujas ----------
function copa(M) {
  const g = new Group();
  g.add(new Mesh(new LatheGeometry(perfil([[0, 0], [0.34, 0], [0.36, 0.03], [0.06, 0.08], [0.045, 0.2], [0.04, 0.8], [0.08, 0.9], [0.2, 1.05], [0.25, 1.4], [0.27, 1.85], [0.28, 1.95]]), 28), M.copa));
  g.add(new Mesh(new LatheGeometry(perfil([[0, 0.92], [0.07, 0.94], [0.18, 1.07], [0.225, 1.4], [0.24, 1.66], [0, 1.66]]), 24), M.vino));
  const burbujas = [];
  for (let i = 0; i < 5; i++) { const b = malla(new SphereGeometry(0.025, 6, 4), M.burbuja, (Math.random() - 0.5) * 0.18, 1.0 + Math.random() * 0.6, (Math.random() - 0.5) * 0.18); g.add(b); burbujas.push(b); }
  g.scale.setScalar(1.15);
  return { g, burbujas };
}

function estrellita() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,236,170,.9)'); gr.addColorStop(1, 'rgba(255,210,80,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

const MAX_COPAS = 6;
const LUGAR_BOTELLA = -5.2;               // en la barra: la botella a la izquierda y las copas a su derecha
const ALTO = 2.1;                         // altura del centro de la botella (el medio del cuadro)
const lugarCopa = (i) => -3.0 + i * 1.45;
const rebote = (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; };
const suave = (k) => k * k * (3 - 2 * k);

function crear(canvas) {
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' }); }
  catch { return null; } // sin WebGL: el overlay usa la botella dibujada
  renderer.setPixelRatio(1);
  renderer.setSize(canvas.width, canvas.height, false);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
  renderer.setClearColor(0x000000, 0);
  const M = materiales();

  const escena = new Scene();
  const camara = new PerspectiveCamera(12, canvas.width / canvas.height, 1, 80);
  camara.position.set(0, 3.2, 21); camara.lookAt(0, 2.15, 0);
  escena.add(new HemisphereLight(0xfff4e0, 0x10141f, 1.3));
  const sol = new DirectionalLight(0xffffff, 2.6); sol.position.set(-5, 8, 9); escena.add(sol);
  const contra = new DirectionalLight(0xffd27a, 1.8); contra.position.set(6, 4, -7); escena.add(contra);
  const brilloLado = new DirectionalLight(0xbfd6ff, 1.2); brilloLado.position.set(8, 1, 6); escena.add(brilloLado);

  // la botella vive dentro de: lugar (dónde está) → giro (hacia dónde mira) → acostada (volando o de pie) → vuelta (gira sobre sí)
  const lugar = new Group(); escena.add(lugar);
  const giroG = new Group(); lugar.add(giroG);
  const acostada = new Group(); giroG.add(acostada);
  const vuelta = new Group(); acostada.add(vuelta);
  const { g: bot, corcho } = botella(M); bot.position.y = -2.0; vuelta.add(bot); // el centro de la botella en el centro del giro
  const copas = new Group(); escena.add(copas);
  const hayCopas = [];

  // espuma y brillos que salen del pico al descorchar
  const N = 160, pos = new Float32Array(N * 3), vel = Array.from({ length: N }, () => [0, 0, 0]), vida = new Float32Array(N);
  const espuma = new Points(new BufferGeometry(), new PointsMaterial({ size: 0.42, map: estrellita(), transparent: true, depthWrite: false, blending: AdditiveBlending, color: 0xfff0c0 }));
  espuma.geometry.setAttribute('position', new BufferAttribute(pos, 3)); espuma.frustumCulled = false; escena.add(espuma); // se mueve: no recortarla por su caja vieja
  for (let i = 0; i < N; i++) pos[i * 3 + 1] = -99;

  let estado = 'vuelo', galope = 1, ultimo = 0, giro = 0, ladeo = 0, tVuelta = 0;
  let pasoDescorche = -1, corchoVel = null, aBarra = -1, desdeX = 0, desdeZ = 0, cayendo = [];

  function nivel(n, conAnimacion) {
    const cuantas = Math.max(1, Math.min(MAX_COPAS, n | 0));
    while (hayCopas.length > cuantas) { const c = hayCopas.pop(); copas.remove(c.g); c.g.traverse((o) => o.geometry && o.geometry.dispose()); cayendo = cayendo.filter((x) => x.c !== c); }
    while (hayCopas.length < cuantas) {
      const c = copa(M), i = hayCopas.length; c.g.position.set(lugarCopa(i), 0, 0); c.g.rotation.y = i * 0.7; copas.add(c.g); hayCopas.push(c);
      if (conAnimacion) { c.g.position.y = 4; cayendo.push({ c, t0: -1 }); }
    }
    copas.visible = estado === 'barra';
  }
  function descorchar() {
    if (pasoDescorche >= 0) return;
    pasoDescorche = 0; corchoVel = null;
  }
  // la botella pasa a su lugar en la barra (a la izquierda, de pie) y aparecen las copas
  function barra(animar) {
    estado = 'barra'; copas.visible = true;
    if (!animar || !corchoVel) corcho.visible = false; // en la barra ya está abierta (si el corcho va volando, termina su vuelo)
    if (animar) { aBarra = 0; desdeX = lugar.position.x; desdeZ = acostada.rotation.z; } else { aBarra = 1; lugar.position.x = LUGAR_BOTELLA; acostada.rotation.z = 0; }
  }
  function vuelo() {
    estado = 'vuelo'; copas.visible = false; corcho.visible = true; corcho.position.set(0, 4.05, 0); corcho.rotation.set(0, 0, 0);
    pasoDescorche = -1; aBarra = -1; lugar.position.set(0, ALTO, 0); acostada.rotation.z = Math.PI / 2; vuelta.rotation.y = 0;
    for (let i = 0; i < N; i++) pos[i * 3 + 1] = -99;
  }
  vuelo();

  function chorro(dt, fuerza) {
    // sale del pico: punta de la botella en coordenadas del mundo
    bot.updateWorldMatrix(true, false);
    const pico = bot.localToWorld(new Vector3(0, 4.05, 0));
    for (let i = 0; i < N; i++) {
      if (vida[i] <= 0 && Math.random() < fuerza) {
        vida[i] = 1; pos[i * 3] = pico.x; pos[i * 3 + 1] = pico.y; pos[i * 3 + 2] = pico.z;
        vel[i] = [(Math.random() - 0.5) * 2.6 - 0.5, 1.2 + Math.random() * 2.2, (Math.random() - 0.5) * 2.0]; // sale y se derrama
      }
    }
  }

  function dibujar(t) {
    const dt = Math.min(0.05, ultimo ? (t - ultimo) / 1000 : 0.016); ultimo = t;
    const s = t / 1000;
    giroG.rotation.y = giro; giroG.rotation.x = ladeo;
    if (estado === 'vuelo' && pasoDescorche < 0) { tVuelta += dt * 4 * galope; vuelta.rotation.y = tVuelta; lugar.position.y = ALTO + Math.sin(s * 3) * 0.08; }
    // descorche: se endereza, salta el corcho y sale la espuma
    if (pasoDescorche >= 0) {
      pasoDescorche += dt;
      const k = Math.min(1, pasoDescorche / 0.45);
      if (estado === 'vuelo') { // se endereza y queda inclinada, con el pico arriba a la izquierda
        acostada.rotation.z = (Math.PI / 2) * (1 - suave(k)) + 0.35 * suave(k);
        vuelta.rotation.y += (Math.round(vuelta.rotation.y / (Math.PI * 2)) * Math.PI * 2 - vuelta.rotation.y) * Math.min(1, dt * 8);
        lugar.position.y = ALTO;
      }
      if (pasoDescorche > 0.45 && !corchoVel) corchoVel = [-3, 5.5, 1.5];
      if (corchoVel) {
        corcho.position.x += corchoVel[0] * dt; corcho.position.y += corchoVel[1] * dt; corcho.position.z += corchoVel[2] * dt;
        corchoVel[1] -= 12 * dt; corcho.rotation.z += dt * 14;
        if (pasoDescorche < 1.6) chorro(dt, 0.35); else if (pasoDescorche < 3) chorro(dt, 0.05);
        if (corcho.position.y < -12) corcho.visible = false;
      }
    }
    if (aBarra >= 0 && aBarra < 1) { // a su lugar de la barra
      aBarra = Math.min(1, aBarra + dt / 0.45); const k = suave(aBarra);
      lugar.position.x = desdeX + (LUGAR_BOTELLA - desdeX) * k; acostada.rotation.z = desdeZ * (1 - k); vuelta.rotation.y *= 1 - k;
    }
    if (estado === 'barra') { lugar.position.y = ALTO; if (aBarra >= 1) vuelta.rotation.y = Math.sin(s * 0.8) * 0.15; }
    // copas: la nueva cae con un rebote; las burbujas suben
    cayendo = cayendo.filter((x) => { if (x.t0 < 0) x.t0 = s; const k = Math.min(1, (s - x.t0) / 0.8); x.c.g.position.y = 4 * (1 - rebote(k)); return k < 1; });
    for (const c of hayCopas) for (const b of c.burbujas) { b.position.y += dt * 0.35; if (b.position.y > 1.62) b.position.y = 0.98; }
    // espuma
    let quedan = false;
    for (let i = 0; i < N; i++) {
      if (vida[i] <= 0) continue; quedan = true;
      vida[i] -= dt * 0.75; vel[i][1] -= 4.5 * dt;
      pos[i * 3] += vel[i][0] * dt; pos[i * 3 + 1] += vel[i][1] * dt; pos[i * 3 + 2] += vel[i][2] * dt;
      if (vida[i] <= 0) pos[i * 3 + 1] = -99;
    }
    if (quedan || pasoDescorche >= 0) espuma.geometry.attributes.position.needsUpdate = true;
    renderer.render(escena, camara);
  }

  return {
    nivel, descorchar, barra, vuelo,
    pose(nuevoGiro, nuevoLadeo = 0) { giro = nuevoGiro; ladeo = nuevoLadeo; },
    galope(v) { galope = v; },
    dibujar,
  };
}

window.Botella3D = { crear };
