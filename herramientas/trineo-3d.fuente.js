// 🎄 Trineo de Papá Noel en 3D (three.js) para el tren del hype navideño. Se arma junto con la botella de Año Nuevo:
// ver herramientas/temas-3d.fuente.js.
//
// window.Trineo3D.crear(canvas) → escena con: nivel(n, conAnimacion) · pose(giro, ladeo) · galope(velocidad) · dibujar(t)
// Todo mira hacia la izquierda de la pantalla (−X). El giro (en radianes) lo hace dar vuelta de verdad en 3D.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshStandardMaterial, MeshBasicMaterial, HemisphereLight, DirectionalLight, RepeatWrapping,
  SphereGeometry, CylinderGeometry, ConeGeometry, TorusGeometry, BoxGeometry, CapsuleGeometry, LatheGeometry, ExtrudeGeometry, TubeGeometry,
  Shape, Vector2, Vector3, CatmullRomCurve3, BufferGeometry, BufferAttribute, Points, PointsMaterial, AdditiveBlending, CanvasTexture,
  SRGBColorSpace, ACESFilmicToneMapping,
} from 'three';

// ---------- Materiales ----------
const M = {
  rojo: new MeshStandardMaterial({ color: 0xc8102e, roughness: 0.32, metalness: 0.15 }),
  rojoTela: new MeshStandardMaterial({ color: 0xd2141f, roughness: 0.85 }),
  oro: new MeshStandardMaterial({ color: 0xffc93a, roughness: 0.28, metalness: 1 }),
  blanco: new MeshStandardMaterial({ color: 0xf7f7f2, roughness: 0.95 }),
  negro: new MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 }),
  piel: new MeshStandardMaterial({ color: 0xf2c29b, roughness: 0.7 }),
  rosa: new MeshStandardMaterial({ color: 0xe88a7a, roughness: 0.7 }),
  pelo: new MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.9 }),
  pelaje: new MeshStandardMaterial({ color: 0x9a6534, roughness: 0.85 }),
  panza: new MeshStandardMaterial({ color: 0xd9b07a, roughness: 0.9 }),
  asta: new MeshStandardMaterial({ color: 0xe0c08a, roughness: 0.6 }),
  pezuna: new MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.6 }),
  arnes: new MeshStandardMaterial({ color: 0xa50d1c, roughness: 0.5 }),
  rienda: new MeshStandardMaterial({ color: 0x5a3418, roughness: 0.8 }),
  ojo: new MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.2 }),
  arpillera: new MeshStandardMaterial({ color: 0x9b6b3a, roughness: 1 }),
  verdeTela: new MeshStandardMaterial({ color: 0x1f8a46, roughness: 0.85 }),
  cojin: new MeshStandardMaterial({ color: 0x7a0812, roughness: 0.9 }),
  caramelo: new MeshStandardMaterial({ color: 0xb27846, roughness: 0.75 }),
  crema: new MeshStandardMaterial({ color: 0xf4ecdc, roughness: 0.85 }),
  hocico: new MeshStandardMaterial({ color: 0x1c1410, roughness: 0.25 }),
  iris: new MeshStandardMaterial({ color: 0x3a2210, roughness: 0.2 }),
  brillo: new MeshBasicMaterial({ color: 0xffffff }),
  plata: new MeshStandardMaterial({ color: 0xe8ecf1, roughness: 0.3, metalness: 0.35 }), // sin reflejos del entorno, el metal puro se vería negro
  bronce: new MeshStandardMaterial({ color: 0xc9902e, roughness: 0.35, metalness: 0.9 }),
  acebo: new MeshStandardMaterial({ color: 0x1d6b33, roughness: 0.5 }),
  baya: new MeshStandardMaterial({ color: 0xd81a2a, roughness: 0.3 }),
  guante: new MeshStandardMaterial({ color: 0x7a4422, roughness: 0.8 }),
  bastonB: new MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }),
};
// madera del trineo: tablas con veta (textura dibujada, no hace falta ningún archivo)
M.madera = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, map: (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#9c6230'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(${60 + Math.random() * 40},${30 + Math.random() * 20},10,${0.15 + Math.random() * 0.2})`; x.lineWidth = 1 + Math.random() * 2; const y = Math.random() * 256; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(80, y + 6, 170, y - 6, 256, y + 3); x.stroke(); }
  for (let y = 0; y < 256; y += 42) { x.fillStyle = 'rgba(40,20,5,.55)'; x.fillRect(0, y, 256, 3); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(0.45, 0.45); return t;
})() });
const REGALOS = [0x2fd36b, 0x3aa8ff, 0xffd23a, 0xff4d8d, 0xb45cff, 0xffffff].map((c) => new MeshStandardMaterial({ color: c, roughness: 0.45 }));
const BOLSAS = [M.arpillera, M.rojoTela, M.verdeTela, M.arpillera, M.rojoTela, M.verdeTela];

const malla = (geo, mat, x = 0, y = 0, z = 0) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); return m; };
// gira la pieza y la devuelve (para usar dentro de add(), que devuelve el padre y no la pieza)
const girado = (m, eje, ang) => { m.rotation[eje] = ang; return m; };
const tubo = (puntos, r, mat, seg = 32) => new Mesh(new TubeGeometry(new CatmullRomCurve3(puntos.map((p) => new Vector3(...p))), seg, r, 8, false), mat);
// cilindro entre dos puntos
function palo(a, b, r, mat, r2 = r) {
  const va = new Vector3(...a), vb = new Vector3(...b), largo = va.distanceTo(vb);
  const m = new Mesh(new CylinderGeometry(r2, r, largo, 10), mat);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  return m;
}

// ---------- Trineo ----------
function trineo() {
  const g = new Group();
  // perfil del costado (la punta enrulada adelante, el respaldo alto atrás), extruido a lo ancho
  const s = new Shape();
  s.moveTo(0.2, 0.5);
  s.bezierCurveTo(-0.35, 0.55, -0.7, 1.15, -0.32, 1.5);
  s.quadraticCurveTo(0.0, 1.66, 0.22, 1.36);
  s.lineTo(0.6, 1.05); s.lineTo(3.5, 1.05);                 // asiento largo: atrás de Papá Noel van las bolsas
  s.bezierCurveTo(3.72, 1.05, 3.78, 1.7, 3.88, 2.2);
  s.quadraticCurveTo(3.98, 2.46, 4.2, 2.3);
  s.lineTo(4.25, 1.0);
  s.quadraticCurveTo(4.25, 0.5, 3.75, 0.48);
  s.lineTo(0.2, 0.5);
  const cuerpo = new ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 4, curveSegments: 24 });
  cuerpo.translate(0, 0, -0.75);
  g.add(new Mesh(cuerpo, M.madera));
  // asiento acolchado
  g.add(malla(new BoxGeometry(2.9, 0.16, 1.45), M.cojin, 2.05, 1.12, 0));
  // ribete dorado en los dos costados + adornos
  for (const z of [-0.86, 0.86]) {
    g.add(tubo([[-0.32, 1.5, z], [0.0, 1.64, z], [0.22, 1.36, z], [0.6, 1.07, z], [2.6, 1.07, z], [3.5, 1.07, z], [3.8, 1.6, z], [3.9, 2.25, z], [4.2, 2.3, z]], 0.045, M.oro, 64));
    g.add(tubo([[0.3, 0.62, z], [2.0, 0.6, z], [3.7, 0.62, z]], 0.035, M.oro));
    const espiral = tubo([[1.6, 0.8, z], [1.75, 0.95, z], [1.95, 0.88, z], [1.9, 0.72, z], [1.72, 0.74, z]], 0.03, M.oro);
    g.add(espiral); const e2 = espiral.clone(); e2.position.x = 0.9; g.add(e2);
    g.add(malla(new SphereGeometry(0.09, 16, 12), M.oro, 2.7, 0.85, z));
    for (const [x, y, r] of [[3.75, 1.55, 0.2], [3.45, 0.85, 0.14], [1.2, 0.82, 0.12], [3.95, 1.0, 0.11]]) g.add(copo(x, y, z * 1.02, r)); // copos tallados
  }
  // acebo (hojas y bayas) en la punta de atrás, como adorno
  for (const z of [-0.7, 0.7]) {
    for (let k = 0; k < 3; k++) { const h = malla(new SphereGeometry(0.16, 10, 8), M.acebo, 4.05 + k * 0.08, 2.32 - k * 0.12, z * (1 - k * 0.15)); h.scale.set(1.6, 0.35, 0.7); h.rotation.z = -0.6 + k * 0.6; g.add(h); }
    for (let k = 0; k < 3; k++) g.add(malla(new SphereGeometry(0.06, 10, 8), M.baya, 4.08 + (k % 2) * 0.08, 2.4 - k * 0.05, z * 0.92 + k * 0.04));
  }
  // patines dorados con la punta enrulada y sus soportes
  for (const z of [-0.62, 0.62]) {
    g.add(tubo([[4.6, 0.32, z], [4.55, 0.06, z], [4.1, 0.0, z], [2.0, 0.0, z], [0.0, 0.0, z], [-0.6, 0.06, z], [-0.98, 0.35, z], [-0.95, 0.74, z], [-0.66, 0.82, z], [-0.55, 0.62, z]], 0.08, M.bronce, 80));
    for (const x of [0.6, 2.0, 3.4]) { // soportes con un rulo tallado
      g.add(palo([x, 0.0, z], [x + 0.1, 0.52, z], 0.05, M.bronce));
      g.add(tubo([[x + 0.05, 0.12, z], [x + 0.3, 0.18, z], [x + 0.32, 0.36, z], [x + 0.17, 0.38, z], [x + 0.16, 0.27, z]], 0.03, M.bronce));
    }
  }
  return g;
}

// copo de nieve tallado: 3 rayitas cruzadas con puntas
function copo(x, y, z, r) {
  const g = new Group(); g.position.set(x, y, z);
  for (let k = 0; k < 3; k++) { const b = malla(new BoxGeometry(r * 2, r * 0.16, 0.03), M.crema); b.rotation.z = (k * Math.PI) / 3; g.add(b);
    for (const sx of [-1, 1]) { const p = malla(new BoxGeometry(r * 0.5, r * 0.12, 0.03), M.crema, sx * r * 0.6, 0, 0); p.rotation.z = 0.8 * sx; b.add(p); } }
  return g;
}

// ---------- Papá Noel ----------
function papaNoel() {
  const g = new Group();
  const panza = malla(new SphereGeometry(0.62, 28, 22), M.rojoTela, 2.15, 1.72, 0); panza.scale.set(1, 1.08, 0.95); g.add(panza);
  g.add(malla(new CylinderGeometry(0.64, 0.64, 0.16, 28), M.negro, 2.15, 1.55, 0));
  g.add(malla(new BoxGeometry(0.06, 0.22, 0.26), M.oro, 1.53, 1.55, 0));
  g.add(girado(malla(new TorusGeometry(0.58, 0.1, 10, 28), M.blanco, 2.15, 1.18, 0), 'x', Math.PI / 2));
  const piel = malla(new SphereGeometry(0.62, 24, 18, Math.PI * 0.9, Math.PI * 0.2), M.blanco, 2.15, 1.72, 0); piel.scale.set(1.04, 1.12, 0.99); g.add(piel); // franja de piel al frente
  g.add(girado(malla(new TorusGeometry(0.3, 0.11, 10, 24), M.blanco, 2.1, 2.27, 0), 'x', Math.PI / 2));                                             // cuello de piel
  for (const z of [-0.24, 0.24]) {                                                  // piernas y botas
    g.add(palo([1.95, 1.22, z], [1.25, 1.2, z], 0.19, M.rojoTela));
    g.add(girado(malla(new TorusGeometry(0.19, 0.06, 8, 18), M.blanco, 1.3, 1.2, z), 'y', Math.PI / 2));
    const bota = malla(new CapsuleGeometry(0.16, 0.22, 6, 12), M.negro, 1.1, 1.02, z); bota.rotation.z = Math.PI / 2; g.add(bota);
  }
  for (const z of [-0.5, 0.5]) {                                                    // brazos con mitones, tomando las riendas
    g.add(palo([2.1, 2.1, z * 1.05], [1.45, 1.72, z * 0.75], 0.15, M.rojoTela));
    g.add(girado(malla(new TorusGeometry(0.15, 0.08, 8, 16), M.blanco, 1.5, 1.74, z * 0.76), 'y', Math.PI / 2.4));
    g.add(malla(new SphereGeometry(0.15, 14, 12), M.guante, 1.38, 1.7, z * 0.74));
  }
  const cara = new Group(); cara.position.set(2.08, 2.55, 0); cara.rotation.y = 0.75; g.add(cara); // mira a la cámara (tres cuartos)
  cara.add(malla(new SphereGeometry(0.36, 28, 22), M.piel));
  cara.add(malla(new SphereGeometry(0.075, 12, 10), M.rosa, -0.33, -0.02, 0));     // nariz
  for (const z of [-0.12, 0.12]) {
    cara.add(malla(new SphereGeometry(0.04, 10, 8), M.ojo, -0.3, 0.08, z));
    cara.add(malla(new SphereGeometry(0.07, 10, 8), M.rosa, -0.26, -0.06, z * 1.5));
    const ceja = malla(new CapsuleGeometry(0.03, 0.08, 4, 8), M.blanco, -0.29, 0.16, z); ceja.rotation.x = Math.PI / 2; cara.add(ceja);
    const bigote = malla(new SphereGeometry(0.11, 12, 10), M.blanco, -0.32, -0.1, z * 0.9); bigote.scale.set(0.7, 0.6, 1.4); cara.add(bigote);
  }
  const barba = malla(new SphereGeometry(0.38, 24, 18), M.blanco, -0.14, -0.32, 0); barba.scale.set(0.82, 1.15, 1.1); cara.add(barba);
  for (const [y, z] of [[-0.55, -0.14], [-0.6, 0.1], [-0.42, -0.3], [-0.42, 0.3]]) cara.add(malla(new SphereGeometry(0.15, 12, 10), M.blanco, -0.2, y, z)); // barba esponjosa
  for (const z of [-0.3, 0.3]) cara.add(malla(new SphereGeometry(0.1, 12, 10), M.blanco, 0.12, 0.02, z)); // pelo blanco a los costados
  // gorro: cono rojo inclinado hacia atrás, borde y pompón blancos
  const gorro = new Group(); gorro.position.set(0.04, 0.24, 0); gorro.rotation.z = -0.75; cara.add(gorro);
  gorro.add(malla(new ConeGeometry(0.33, 0.85, 24), M.rojoTela, 0, 0.42, 0));
  gorro.add(girado(malla(new TorusGeometry(0.31, 0.09, 12, 28), M.blanco, 0, 0.02, 0), 'x', Math.PI / 2));
  gorro.add(malla(new SphereGeometry(0.11, 14, 12), M.blanco, 0, 0.88, 0));
  return g;
}

// ---------- Bolsa de regalos (con regalos asomando) ----------
function bolsa(i) {
  const g = new Group();
  const perfil = [[0, 0], [0.42, 0.04], [0.56, 0.3], [0.54, 0.62], [0.34, 0.86], [0.16, 0.95], [0.19, 1.08], [0.06, 1.14]].map(([x, y]) => new Vector2(x, y));
  g.add(new Mesh(new LatheGeometry(perfil, 28), BOLSAS[i % BOLSAS.length]));
  g.add(girado(malla(new TorusGeometry(0.17, 0.04, 8, 20), M.oro, 0, 0.96, 0), 'x', Math.PI / 2));
  for (let k = 0; k < 3; k++) {                                                    // regalos con moño que asoman
    const r = malla(new BoxGeometry(0.2, 0.2, 0.2), REGALOS[(i * 2 + k) % REGALOS.length], (k - 1) * 0.13, 1.12 + (k % 2) * 0.06, ((k + i) % 3 - 1) * 0.08);
    r.rotation.set(0.3 * k, 0.5 * k + i, 0.2);
    r.add(malla(new BoxGeometry(0.21, 0.05, 0.21), M.oro)); r.add(malla(new BoxGeometry(0.05, 0.21, 0.21), M.oro));
    g.add(r);
  }
  g.scale.setScalar(0.78);
  return g;
}
// dónde va cada bolsa: atrás de Papá Noel, apiladas
const LUGARES = [[3.3, 1.95, -0.28], [3.3, 1.95, 0.4], [3.5, 2.6, 0.05], [3.15, 2.55, -0.55], [3.2, 2.55, 0.62], [3.4, 3.05, 0.0]];

// ---------- Reno ----------
function reno() {
  const g = new Group(), patas = [];
  const cuerpo = malla(new CapsuleGeometry(0.42, 1.2, 10, 20), M.caramelo, 0, 1.32, 0); cuerpo.rotation.z = Math.PI / 2; g.add(cuerpo);
  const pecho = malla(new SphereGeometry(0.38, 20, 16), M.crema, -0.55, 1.3, 0); pecho.scale.set(0.75, 1.05, 0.95); g.add(pecho);
  const panza = malla(new SphereGeometry(0.36, 18, 12), M.crema, 0.05, 1.08, 0); panza.scale.set(1.8, 0.5, 0.9); g.add(panza);
  g.add(malla(new SphereGeometry(0.16, 12, 10), M.crema, 0.95, 1.5, 0));            // colita
  // cuello y cabeza (con cara simpática: ojos grandes con brillo, hocico crema, nariz negra brillante)
  const cabeza = new Group(); cabeza.position.set(-0.62, 1.5, 0); g.add(cabeza);
  cabeza.add(palo([0, 0, 0], [-0.36, 0.62, 0], 0.25, M.caramelo, 0.2));
  const garganta = malla(new SphereGeometry(0.2, 14, 12), M.crema, -0.26, 0.32, 0); garganta.scale.set(0.6, 1.3, 0.85); cabeza.add(garganta);
  const craneo = malla(new SphereGeometry(0.31, 22, 18), M.caramelo, -0.46, 0.8, 0); craneo.scale.set(1.15, 0.95, 0.92); cabeza.add(craneo);
  const hocico = malla(new SphereGeometry(0.2, 18, 14), M.crema, -0.78, 0.7, 0); hocico.scale.set(1.25, 0.8, 0.9); cabeza.add(hocico);
  const nariz = malla(new SphereGeometry(0.085, 14, 12), M.hocico, -1.0, 0.74, 0); nariz.scale.set(0.8, 0.8, 1.15); cabeza.add(nariz);
  for (const z of [-0.17, 0.17]) {
    cabeza.add(malla(new SphereGeometry(0.09, 14, 12), M.crema, -0.66, 0.88, z));
    cabeza.add(malla(new SphereGeometry(0.065, 14, 12), M.iris, -0.71, 0.89, z * 1.08));
    cabeza.add(malla(new SphereGeometry(0.02, 8, 6), M.brillo, -0.76, 0.92, z * 1.1));
    const oreja = malla(new SphereGeometry(0.13, 12, 10), M.caramelo, -0.3, 0.98, z * 1.65); oreja.scale.set(0.55, 1.4, 0.35); oreja.rotation.x = z > 0 ? -0.9 : 0.9; cabeza.add(oreja);
    const dentro = malla(new SphereGeometry(0.09, 10, 8), M.crema, -0.33, 0.98, z * 1.72); dentro.scale.set(0.35, 1.2, 0.25); dentro.rotation.x = oreja.rotation.x; cabeza.add(dentro);
    // astas grandes con varias puntas
    const s = Math.sign(z);
    cabeza.add(tubo([[-0.42, 1.02, z], [-0.36, 1.35, z * 1.5], [-0.18, 1.7, z * 2.1], [0.05, 1.95, z * 2.5]], 0.045, M.asta));
    cabeza.add(tubo([[-0.36, 1.3, z * 1.45], [-0.6, 1.52, z * 1.7], [-0.68, 1.75, z * 1.8]], 0.034, M.asta));
    cabeza.add(tubo([[-0.22, 1.62, z * 2.0], [-0.38, 1.88, z * 2.3], [-0.4, 2.05, z * 2.4]], 0.03, M.asta));
    cabeza.add(tubo([[-0.06, 1.82, z * 2.3], [0.02, 2.1, z * 2.5 + s * 0.1]], 0.026, M.asta));
  }
  // collar rojo bordado con borde dorado, cascabeles plateados y un ramito de acebo
  const collar = malla(new TorusGeometry(0.33, 0.1, 12, 28), M.arnes, -0.78, 1.78, 0); collar.rotation.y = Math.PI / 2; collar.rotation.x = 0.5; g.add(collar);
  const borde = malla(new TorusGeometry(0.33, 0.035, 8, 28), M.oro, -0.8, 1.72, 0); borde.rotation.copy(collar.rotation); g.add(borde);
  for (const k of [-1, 0, 1]) g.add(malla(new SphereGeometry(0.085, 14, 12), M.plata, -1.0, 1.55 + Math.abs(k) * 0.12, k * 0.2));
  g.add(malla(new SphereGeometry(0.06, 10, 8), M.baya, -1.04, 1.78, 0.06));
  const hoja = malla(new SphereGeometry(0.1, 10, 8), M.acebo, -1.03, 1.8, -0.08); hoja.scale.set(0.4, 0.6, 1.4); g.add(hoja);
  const cincha = malla(new TorusGeometry(0.44, 0.05, 8, 24), M.arnes, -0.1, 1.32, 0); cincha.rotation.y = Math.PI / 2; g.add(cincha);
  // patas finas con mechón blanco arriba de la pezuña negra
  for (const [x, z, fase] of [[-0.5, -0.2, 0], [-0.5, 0.2, 0.5], [0.6, -0.2, 2.6], [0.6, 0.2, 3.1]]) {
    const cadera = new Group(); cadera.position.set(x, 1.15, z); g.add(cadera);
    cadera.add(palo([0, 0, 0], [0, -0.5, 0], 0.12, M.caramelo, 0.08));
    const rodilla = new Group(); rodilla.position.set(0, -0.5, 0); cadera.add(rodilla);
    rodilla.add(palo([0, 0, 0], [0, -0.46, 0], 0.07, M.caramelo, 0.055));
    rodilla.add(malla(new SphereGeometry(0.085, 10, 8), M.crema, 0, -0.47, 0));
    rodilla.add(malla(new CylinderGeometry(0.075, 0.09, 0.12, 10), M.hocico, 0, -0.56, 0));
    patas.push({ cadera, rodilla, fase });
  }
  return { g, patas, cabeza };
}

// rayas del bastón de caramelo (transparente / opaco)
function rayasTextura() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d');
  x.fillStyle = '#fff'; for (let i = 0; i < 64; i += 16) x.fillRect(i, 0, 8, 8);
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(6, 1); return t;
}

// ---------- Montaña de regalos (siempre) y bastón de caramelo ----------
function regalos() {
  const g = new Group();
  for (const [x, y, z, t, i, r] of [[3.35, 1.42, -0.42, 0.5, 0, 0.2], [3.3, 1.38, 0.4, 0.44, 1, -0.3], [3.15, 1.3, 0, 0.36, 2, 0.5], [3.45, 1.85, 0.05, 0.38, 3, -0.1]]) {
    const b = malla(new BoxGeometry(t, t, t), REGALOS[i], x, y, z); b.rotation.y = r;
    b.add(malla(new BoxGeometry(t * 1.02, t * 0.16, t * 1.02), M.oro)); b.add(malla(new BoxGeometry(t * 0.16, t * 1.02, t * 1.02), M.oro));
    const lazo = malla(new TorusGeometry(t * 0.16, t * 0.05, 8, 16), M.baya, 0, t * 0.55, 0); b.add(lazo);
    g.add(b);
  }
  // bastón de caramelo a rayas
  const curva = [[3.0, 1.2, 0.62], [3.0, 2.0, 0.62], [3.05, 2.3, 0.62], [3.25, 2.36, 0.62], [3.35, 2.2, 0.62]];
  g.add(tubo(curva, 0.05, M.bastonB, 40));
  const rayas = tubo(curva.map(([x, y, z]) => [x, y, z + 0.001]), 0.053, new MeshStandardMaterial({ color: 0xd8101e, roughness: 0.3, transparent: true, opacity: 0.85, alphaMap: rayasTextura() }), 40);
  g.add(rayas);
  return g;
}

// ---------- Brillos que deja el trineo ----------
function estrellita() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,230,140,.9)'); gr.addColorStop(1, 'rgba(255,200,60,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

function crear(canvas, opciones = {}) {
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' }); }
  catch { return null; } // sin WebGL (aceleración apagada en OBS): el overlay usa el trineo dibujado
  renderer.setPixelRatio(1);
  renderer.setSize(canvas.width, canvas.height, false);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.setClearColor(0x000000, 0);

  const escena = new Scene();
  // lente larga desde lejos: casi sin deformar cuando da vuelta (los renos de adelante no se agrandan de más)
  const camara = new PerspectiveCamera(12, canvas.width / canvas.height, 1, 80);
  camara.position.set(0, 3.6, 21); camara.lookAt(0, 1.95, 0);
  if (opciones.camaraDePrueba) { const [x, y, z, lx, ly, lz, fov] = opciones.camaraDePrueba; camara.position.set(x, y, z); camara.fov = fov; camara.updateProjectionMatrix(); camara.lookAt(lx, ly, lz); } // solo para mirar el modelo de cerca
  escena.add(new HemisphereLight(0xfff4e6, 0x1a2440, 1.4));
  const sol = new DirectionalLight(0xffffff, 2.2); sol.position.set(-4, 8, 9); escena.add(sol);
  const contra = new DirectionalLight(0x8fb8ff, 1.4); contra.position.set(5, 3, -8); escena.add(contra);

  // todo el equipo (renos + trineo) gira alrededor de su centro
  const equipo = new Group(); escena.add(equipo);
  const centro = new Group(); centro.position.set(0.4, 0, 0); equipo.add(centro); // así el centro del equipo queda en el medio
  centro.add(trineo()); centro.add(papaNoel());
  const bolsas = new Group(); centro.add(bolsas);
  const renos = [reno(), reno()];
  const lugarReno = [[-4.3, -0.66], [-4.3, 0.66]];
  renos.forEach((r, i) => { r.g.position.set(lugarReno[i][0], 0, lugarReno[i][1]); centro.add(r.g); });
  centro.add(regalos());
  // riendas: de las manos de Papá Noel a cada reno
  for (const [x, z] of lugarReno) {
    centro.add(tubo([[1.38, 1.7, z * 0.6], [-0.4, 1.5, z * 0.8], [x + 1.4, 1.45, z], [x + 0.6, 1.5, z], [x - 0.75, 1.75, z]], 0.024, M.rienda, 48));
  }
  for (const [x, z] of lugarReno) centro.add(palo([-0.4, 0.75, z * 0.8], [x + 0.7, 1.25, z], 0.035, M.bronce)); // varas de tiro

  // brillos: salen de atrás del trineo y se quedan atrás (parece estela aunque el trineo está quieto en su lienzo)
  const N = 70, pos = new Float32Array(N * 3), vida = new Float32Array(N), vel = [];
  const brillos = new Points(new BufferGeometry(), new PointsMaterial({ size: 0.22, map: estrellita(), transparent: true, depthWrite: false, blending: AdditiveBlending, color: 0xffe08a }));
  brillos.geometry.setAttribute('position', new BufferAttribute(pos, 3)); brillos.frustumCulled = false;
  for (let i = 0; i < N; i++) { vida[i] = Math.random(); vel.push(new Vector3()); }
  centro.add(brillos);

  let galope = 1, ultimo = 0, giro = 0, ladeo = 0, cayendo = [];
  brillos.material.opacity = 0.9;

  function nivel(n, conAnimacion) {
    const cuantas = Math.max(1, Math.min(LUGARES.length, n | 0));
    while (bolsas.children.length > cuantas) { // un tren nuevo vuelve a 1 bolsa: las que sobran se liberan
      const b = bolsas.children[bolsas.children.length - 1]; bolsas.remove(b);
      b.traverse((o) => o.geometry && o.geometry.dispose());
      cayendo = cayendo.filter((c) => c.b !== b);
    }
    while (bolsas.children.length < cuantas) {
      const i = bolsas.children.length, b = bolsa(i), [x, y, z] = LUGARES[i];
      b.position.set(x, y, z); b.rotation.y = i * 1.3;
      bolsas.add(b);
      if (conAnimacion) { b.position.y = y + 4; cayendo.push({ b, y, t0: -1 }); }
    }
  }
  // caída con rebote para la bolsa nueva
  const rebote = (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; };

  function dibujar(t) {
    const dt = Math.min(0.05, ultimo ? (t - ultimo) / 1000 : 0.016); ultimo = t;
    const s = t / 1000;
    equipo.rotation.y = giro; equipo.rotation.x = ladeo;
    // galope: patas en dos tiempos, cuerpo que sube y baja, cabeza que cabecea
    const fuerza = Math.min(1, galope);
    renos.forEach((r, i) => {
      const w = s * 9 * galope + i * 1.7;
      r.g.position.y = Math.abs(Math.sin(w)) * 0.12 * fuerza;
      r.cabeza.rotation.z = Math.sin(w) * 0.08 * fuerza;
      for (const p of r.patas) { p.cadera.rotation.z = Math.sin(w + p.fase) * 0.55 * fuerza; p.rodilla.rotation.z = Math.max(0, -Math.cos(w + p.fase)) * 0.9 * fuerza; }
    });
    centro.position.y = Math.sin(s * 2.2) * 0.06;
    // bolsas cayendo
    cayendo = cayendo.filter((c) => {
      if (c.t0 < 0) c.t0 = s;
      const k = Math.min(1, (s - c.t0) / 0.8);
      c.b.position.y = c.y + 4 * (1 - rebote(k));
      return k < 1;
    });
    // brillos
    for (let i = 0; i < N; i++) {
      vida[i] -= dt * 0.9;
      if (vida[i] <= 0) {
        vida[i] = 1; const z = (Math.random() - 0.5) * 1.4;
        pos[i * 3] = 4.1 + Math.random() * 0.3; pos[i * 3 + 1] = 0.05 + Math.random() * 0.4; pos[i * 3 + 2] = z;
        vel[i].set(2.5 + Math.random() * 3, 0.3 + Math.random() * 0.6, (Math.random() - 0.5) * 0.6);
      }
      pos[i * 3] += vel[i].x * dt * galope; pos[i * 3 + 1] += vel[i].y * dt; pos[i * 3 + 2] += vel[i].z * dt;
    }
    brillos.geometry.attributes.position.needsUpdate = true;
    renderer.render(escena, camara);
  }

  return {
    nivel,
    pose(g, l = 0) { giro = g; ladeo = l; },
    galope(v) { galope = v; },
    dibujar,
  };
}

window.Trineo3D = { crear };
