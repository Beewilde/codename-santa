// Codename: Santa — the low-poly 3D village that holds the whole site.
// Every building is a button: Post office = Join, Notice board = Wish Wall,
// House = Family, Igloo = My mission, Big tree with the parol = Countdown.
import * as THREE from 'three';

const C = {
  snow: 0xf2f6ff, snowShade: 0xd6e3f5, rock: 0x39446b, rock2: 0x2a3356,
  pine: 0x1f6e57, pine2: 0x2b8a67, red: 0xd42f3c, redDark: 0x9e1f2a,
  gold: 0xffc340, wood: 0xa86b43, woodDark: 0x5b3a28, ice: 0xd3e6ff, ink: 0x18203d, sky: 0x101a3a,
};

// ---------- small helpers ----------
const mats = {};
const mat = (color, emissive = 0, ei = 0) =>
  (mats[`${color}_${emissive}_${ei}`] ||= new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: ei, flatShading: true, roughness: 0.92, metalness: 0 }));
const glow = (color, ei = 1) => mat(color, color, ei);
function mesh(geo, material, x = 0, y = 0, z = 0, parent) {
  const o = new THREE.Mesh(geo, material); o.position.set(x, y, z); if (parent) parent.add(o); return o;
}
const hash = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
// Push vertices around a little so shapes look hand-cut. Same position => same push, so no cracks.
function jitter(geo, amt, keepY = false) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const kx = Math.round(x * 1000) / 1000 + 0, ky = Math.round(y * 1000) / 1000 + 0, kz = Math.round(z * 1000) / 1000 + 0;
    p.setXYZ(i, x + (hash(kx, ky, kz) - 0.5) * amt, keepY ? y : y + (hash(ky, kz, kx) - 0.5) * amt, z + (hash(kz, kx, ky) - 0.5) * amt);
  }
  p.needsUpdate = true; geo.computeVertexNormals(); return geo;
}
function prism(w, h, depth) { // triangular roof, gable faces +z
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); g.translate(0, 0, -depth / 2); return g;
}
function textPlane(lines, w, h, { bg = '#f4e2c0', fg = '#18203d', px = 256, font = 800 } = {}) {
  const c = document.createElement('canvas'); c.width = px * (w / h); c.height = px;
  const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  const fs = px / (lines.length + 0.9); x.font = `${font} ${fs}px "Bricolage Grotesque", system-ui, sans-serif`;
  lines.forEach((l, i) => x.fillText(l, c.width / 2, (c.height / (lines.length + 1)) * (i + 1)));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
}

// ---------- builders (also used to render the dock icons) ----------
function makePine(s = 1) {
  const g = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.5, 5), mat(C.woodDark), 0, 0.25, 0, g);
  [[0.9, 1.3, 0.9], [0.68, 1.1, 1.6], [0.45, 0.9, 2.2]].forEach(([r, h, y], i) => {
    mesh(new THREE.ConeGeometry(r, h, 6), mat(i % 2 ? C.pine2 : C.pine), 0, y, 0, g);
    mesh(new THREE.ConeGeometry(r * 0.55, h * 0.45, 6), mat(C.snow), 0, y + h * 0.3, 0, g);
  });
  g.scale.setScalar(s); return g;
}

function makeParol() {
  const g = new THREE.Group();
  const star = (R, r) => { const s = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r : R; i ? s.lineTo(Math.cos(a) * k, Math.sin(a) * k) : s.moveTo(Math.cos(a) * k, Math.sin(a) * k); } return s; };
  const big = mesh(new THREE.ExtrudeGeometry(star(1, 0.45), { depth: 0.22, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.08, bevelSegments: 1 }), glow(C.gold, 0.9), 0, 0, -0.11, g);
  mesh(new THREE.ExtrudeGeometry(star(0.5, 0.22), { depth: 0.1, bevelEnabled: false }), glow(C.red, 0.7), 0, 0, 0.27, g);
  mesh(new THREE.TorusGeometry(1.12, 0.06, 4, 10), glow(C.red, 0.6), 0, 0, 0, g);
  [-0.32, 0, 0.32].forEach((x, i) => { // tassel tails
    const len = 0.9 + (i === 1 ? 0.35 : 0);
    mesh(new THREE.BoxGeometry(0.06, len, 0.06), glow(C.gold, 0.6), x, -0.75 - len / 2, 0, g);
    mesh(new THREE.IcosahedronGeometry(0.1, 0), glow(C.red, 0.8), x, -0.75 - len, 0, g);
  });
  g.userData.big = big; return g;
}

function makeTree() {
  const g = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.4, 0.55, 1.4, 6), mat(C.woodDark), 0, 0.7, 0, g);
  const layers = [[3.2, 3, 2.4], [2.5, 2.7, 4], [1.8, 2.3, 5.5], [1.05, 1.8, 6.8]];
  layers.forEach(([r, h, y], i) => {
    mesh(jitter(new THREE.ConeGeometry(r, h, 8, 1), 0.16), mat(i % 2 ? C.pine2 : C.pine), 0, y, 0, g);
    mesh(new THREE.ConeGeometry(r * 0.5, h * 0.4, 8), mat(C.snow), 0, y + h * 0.32, 0, g);
  });
  const radiusAt = (y) => Math.max(0, ...layers.map(([r, h, yc]) => { const b = yc - h / 2; return y >= b && y <= b + h ? r * (1 - (y - b) / h) : 0; }));
  const cols = [C.red, C.gold, 0x8fc4ff, 0xff8fb1];
  const orn = [];
  for (let i = 0; i < 24; i++) {
    const t = (i + 0.5) / 24, y = 1.2 + t * 5.8, a = i * 2.39996, r = radiusAt(y) * 0.98;
    orn.push(mesh(new THREE.IcosahedronGeometry(0.15, 0), glow(cols[i % 4], 0.7), Math.cos(a) * r, y, Math.sin(a) * r, g));
  }
  const parol = makeParol(); parol.position.set(0, 8.5, 0); parol.scale.setScalar(0.85); g.add(parol);
  g.userData = { orn, parol };
  return g;
}

function makePost() {
  const g = new THREE.Group();
  mesh(new THREE.BoxGeometry(2.8, 2, 2.4), mat(C.red), 0, 1, 0, g);
  mesh(new THREE.BoxGeometry(3, 0.28, 2.6), mat(C.snow), 0, 0.14, 0, g);
  mesh(prism(3.5, 1.35, 2.9), mat(C.snow), 0, 2, 0, g);
  mesh(prism(3.1, 1.1, 2.45), mat(C.redDark), 0, 2, 0.03, g);
  mesh(new THREE.BoxGeometry(0.8, 1.25, 0.1), mat(C.woodDark), -0.5, 0.75, 1.22, g);
  mesh(new THREE.BoxGeometry(0.75, 0.6, 0.1), glow(C.gold, 0.9), 0.75, 1.15, 1.22, g);
  const sign = textPlane(['JOIN'], 1.6, 0.45, { bg: '#f4e2c0' }); sign.position.set(0, 2.35, 1.27); g.add(sign);
  // mailbox on a post
  mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 5), mat(C.woodDark), 1.95, 0.5, 1.3, g);
  mesh(new THREE.BoxGeometry(0.5, 0.42, 0.62), mat(C.red), 1.95, 1.15, 1.3, g);
  mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.62, 6, 1, false, 0, Math.PI), mat(C.red), 1.95, 1.36, 1.3, g).rotation.set(Math.PI / 2, 0, Math.PI / 2);
  // floating envelope
  const env = new THREE.Group(); env.position.set(0, 4.4, 0); g.add(env);
  mesh(new THREE.BoxGeometry(1.2, 0.8, 0.08), mat(0xffffff), 0, 0, 0, env);
  const flap = mesh(prism(1.2, 0.5, 0.04), mat(0xe9eef8), 0, 0.4, 0.06, env); flap.rotation.z = Math.PI;
  mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 7), glow(C.red, 0.4), 0, -0.05, 0.1, env).rotation.x = Math.PI / 2;
  g.userData = { float: env };
  return g;
}

function drawBoard(canvas, list = [], loading = false) {
  const x = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  x.fillStyle = '#c99a62'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${90 + (i % 50)},${55 + (i % 30)},25,${0.08 + (i % 7) * 0.02})`; x.fillRect(hash(i, 1, 2) * W, hash(2, i, 1) * H, 3, 3); }
  x.fillStyle = '#18203d'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '800 64px "Bricolage Grotesque", system-ui, sans-serif'; x.fillText('Wish Wall', W / 2, 58);
  if (loading) return;
  if (!list.length) { x.font = '600 40px "Bricolage Grotesque", system-ui, sans-serif'; x.fillText('No wishlists yet', W / 2, H / 2 + 20); return; }
  const show = list.slice(0, 12), cols = 4, cw = (W - 60) / cols, ch = 150;
  show.forEach((w, i) => {
    const cx = 30 + cw * (i % cols) + cw / 2, cy = 175 + ch * Math.floor(i / cols);
    x.save(); x.translate(cx, cy); x.rotate((hash(i, 3, 7) - 0.5) * 0.16);
    x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(-cw / 2 + 16, -52, cw - 24, 112);
    x.fillStyle = ['#fff9ec', '#ffe9ec', '#e9f3ff', '#eefcf2'][i % 4]; x.fillRect(-cw / 2 + 10, -58, cw - 20, 112);
    x.fillStyle = '#d42f3c'; x.beginPath(); x.arc(0, -46, 9, 0, 7); x.fill();
    x.fillStyle = '#18203d'; x.font = '700 27px "Bricolage Grotesque", system-ui, sans-serif';
    const words = String(w.codename).split(' '), half = Math.ceil(words.length / 2);
    [words.slice(0, half).join(' '), words.slice(half).join(' ')].filter(Boolean).forEach((l, k, a) => x.fillText(l, 0, -2 + (k - (a.length - 1) / 2) * 32, cw - 40));
    x.restore();
  });
  if (list.length > 12) { x.font = '700 30px "Bricolage Grotesque", system-ui, sans-serif'; x.fillText(`+${list.length - 12} more`, W - 120, H - 30); }
}
function makeBoard() {
  const g = new THREE.Group();
  [-2.05, 2.05].forEach((x) => mesh(new THREE.CylinderGeometry(0.15, 0.18, 3.6, 6), mat(C.woodDark), x, 1.8, 0, g));
  mesh(new THREE.BoxGeometry(4.5, 3, 0.22), mat(C.woodDark), 0, 2.15, 0, g);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 640; drawBoard(c, [], true);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  mesh(new THREE.PlaneGeometry(4.15, 2.6), new THREE.MeshBasicMaterial({ map: tex }), 0, 2.15, 0.12, g);
  mesh(prism(5.2, 0.75, 0.9), mat(C.snow), 0, 3.62, 0, g);
  mesh(prism(4.8, 0.55, 0.7), mat(C.woodDark), 0, 3.6, 0.02, g);
  g.userData = { canvas: c, tex };
  return g;
}

function makeHouse() {
  const g = new THREE.Group();
  mesh(new THREE.BoxGeometry(3.2, 2.2, 2.6), mat(C.wood), 0, 1.1, 0, g);
  mesh(new THREE.BoxGeometry(3.4, 0.28, 2.8), mat(C.snow), 0, 0.14, 0, g);
  mesh(prism(4, 1.6, 3.2), mat(C.snow), 0, 2.2, 0, g);
  mesh(prism(3.5, 1.3, 2.7), mat(C.woodDark), 0, 2.2, 0.04, g);
  mesh(new THREE.BoxGeometry(0.5, 1.2, 0.5), mat(0x8c4a35), 1, 3.2, -0.5, g);
  mesh(new THREE.BoxGeometry(0.62, 0.16, 0.62), mat(C.snow), 1, 3.82, -0.5, g);
  [-0.95, 0.95].forEach((x) => mesh(new THREE.BoxGeometry(0.7, 0.7, 0.1), glow(C.gold, 1), x, 1.35, 1.32, g));
  mesh(new THREE.BoxGeometry(0.75, 1.35, 0.1), mat(C.pine), 0, 0.8, 1.32, g);
  mesh(new THREE.TorusGeometry(0.2, 0.07, 4, 8), mat(C.pine2), 0, 1.75, 1.4, g);
  const cols = [C.red, C.gold, 0x8fc4ff, 0x7be3a8], bulbs = [];
  for (let i = 0; i < 11; i++) bulbs.push(mesh(new THREE.IcosahedronGeometry(0.08, 0), glow(cols[i % 4], 1), -1.75 + i * 0.35, 2.12, 1.45, g));
  const smoke = [];
  for (let i = 0; i < 4; i++) { const s = mesh(new THREE.IcosahedronGeometry(0.25, 0), new THREE.MeshStandardMaterial({ color: 0xe3ebf7, flatShading: true, transparent: true, opacity: 0 }), 1, 4, -0.5, g); smoke.push(s); }
  g.userData = { bulbs, smoke };
  return g;
}

function makeIgloo() {
  const g = new THREE.Group();
  mesh(jitter(new THREE.SphereGeometry(1.9, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0.08), mat(C.ice), 0, 0, 0, g);
  const tunnel = mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.4, 8, 1, false, -Math.PI / 2, Math.PI), mat(C.ice), 0, 0, 1.7, g);
  tunnel.rotation.x = -Math.PI / 2;
  mesh(new THREE.CircleGeometry(0.62, 8, 0, Math.PI), mat(C.ink), 0, 0.01, 2.42, g);
  const sign = textPlane(['MY MISSION'], 1.5, 0.36, { bg: '#18203d', fg: '#ffc340' }); sign.position.set(0, 1.12, 2.43); sign.rotation.x = -0.1; g.add(sign);
  // floating magnifying glass
  const mg = new THREE.Group(); mg.position.set(0, 3.4, 0); g.add(mg);
  mesh(new THREE.TorusGeometry(0.55, 0.12, 5, 10), mat(C.gold), 0, 0, 0, mg);
  mesh(new THREE.CircleGeometry(0.5, 10), new THREE.MeshStandardMaterial({ color: 0x9fd2ff, transparent: true, opacity: 0.55, flatShading: true, side: THREE.DoubleSide }), 0, 0, 0, mg);
  const handle = mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.8, 6), mat(C.woodDark), 0.55, -0.55, 0, mg); handle.rotation.z = Math.PI / 4;
  g.userData = { float: mg };
  return g;
}

function makeSnowman() {
  const g = new THREE.Group();
  [[0.7, 0.6], [0.5, 1.5], [0.36, 2.2]].forEach(([r, y]) => mesh(new THREE.IcosahedronGeometry(r, 1), mat(C.snow), 0, y, 0, g));
  mesh(new THREE.ConeGeometry(0.07, 0.45, 5), mat(0xff8a1f), 0, 2.2, 0.45, g).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.38, 7), mat(C.ink), 0, 2.65, 0, g);
  mesh(new THREE.TorusGeometry(0.42, 0.09, 4, 9), mat(C.red), 0, 1.85, 0, g).rotation.x = Math.PI / 2;
  return g;
}

function makeIsland(small) {
  const g = new THREE.Group();
  mesh(jitter(new THREE.CylinderGeometry(15, 14.2, 1.4, 22, 1), 0.35), mat(C.snow), 0, -0.7, 0, g);
  mesh(jitter(new THREE.CylinderGeometry(14.2, 12.8, 1.6, 22, 1), 0.6), mat(C.snowShade), 0, -2.1, 0, g);
  const under = mesh(jitter(new THREE.ConeGeometry(12.8, 10, 18, 3), 1.6), mat(C.rock), 0, -7.9, 0, g); under.rotation.x = Math.PI;
  for (let i = 0; i < 9; i++) { // snow mounds and rocks
    const a = i * 0.7 + 2.6, r = 10 + hash(i, 4, 4) * 3.5;
    const mound = mesh(new THREE.IcosahedronGeometry(1, 0), mat(i % 3 ? C.snow : C.snowShade), Math.sin(a) * r, 0, Math.cos(a) * r, g);
    mound.scale.set(1.4 + hash(i, 1, 1), 0.5, 1.2);
  }
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4, r = 13.2; mesh(new THREE.DodecahedronGeometry(0.5 + hash(i, 2, 2) * 0.4, 0), mat(C.rock2), Math.sin(a) * r, 0.1, Math.cos(a) * r, g); }
  return g;
}

// ---------- the village ----------
export async function createVillage({ canvas, labelsEl, onSelect, labels }) {
  const small = Math.min(innerWidth, innerHeight) < 600;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.sky); scene.fog = new THREE.Fog(C.sky, 45, 110);
  const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 400);

  scene.add(new THREE.HemisphereLight(0x9db6ff, 0x2a3a66, 1.5));
  const moon = new THREE.DirectionalLight(0xcfdcff, 1.7); moon.position.set(-12, 20, 10); scene.add(moon);
  const parolLight = new THREE.PointLight(0xffb84d, 60, 26); parolLight.position.set(0, 8.5, 1.5); scene.add(parolLight);

  // sky: stars, moon, falling snow
  const points = (n, fill, size, color, attenuate = true) => {
    const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) fill(a, i * 3, i);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const p = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, sizeAttenuation: attenuate, fog: attenuate, transparent: true, opacity: 0.95 }));
    scene.add(p); return p;
  };
  points(small ? 220 : 420, (a, i) => { const t = Math.random() * 6.283, u = 0.12 + Math.random() * 0.88, R = 150; a[i] = Math.cos(t) * R; a[i + 1] = u * 110 - 10; a[i + 2] = Math.sin(t) * R; }, 1.6, 0xffffff, false);
  mesh(new THREE.IcosahedronGeometry(6, 1), new THREE.MeshBasicMaterial({ color: 0xfff2c8, fog: false }), -60, 55, -120, scene);
  const SN = small ? 500 : 1100;
  const snow = points(SN, (a, i) => { a[i] = (Math.random() - 0.5) * 44; a[i + 1] = Math.random() * 26 - 2; a[i + 2] = (Math.random() - 0.5) * 44; }, 0.11, 0xffffff);

  // world root (everything that "builds in")
  const world = new THREE.Group(); scene.add(world);
  const island = makeIsland(small); world.add(island);
  const tree = makeTree(); world.add(tree);

  const R = 8.4;
  const SPOT_DEFS = [
    ['wall', makeBoard, -64], ['join', makePost, -21], ['family', makeHouse, 21], ['mission', makeIgloo, 64],
  ];
  const spots = { info: { key: 'info', group: tree, look: new THREE.Vector3(0, 5.6, 0), az: null, dist: small ? 25 : 14, h: small ? 1.5 : 0.8 } };
  const drop = [];
  SPOT_DEFS.forEach(([key, build, deg]) => {
    const g = build(), th = THREE.MathUtils.degToRad(deg);
    const face = th * 0.35; // turned partly toward the main view so fronts are readable
    g.position.set(Math.sin(th) * R, 0, Math.cos(th) * R); g.rotation.y = face; world.add(g);
    spots[key] = { key, group: g, look: new THREE.Vector3(g.position.x, key === 'wall' ? 2.3 : 1.9, g.position.z), az: face, dist: small ? 16 : 9, h: small ? 3.4 : 2.6 };
    drop.push(g);
  });
  Object.values(spots).forEach((s) => s.group.traverse((o) => { o.userData.spot = s.key; }));

  // decor
  const decor = [];
  [[-120, 12.2, 1.5], [-150, 11.5, 1.9], [175, 12, 1.7], [150, 11, 2.1], [120, 12.3, 1.4], [100, 13, 1.2], [-100, 13, 1.3], [-40, 13.4, 1.1], [40, 13.4, 1.2], [-165, 6.5, 1.6], [140, 6.8, 1.4]]
    .forEach(([deg, r, s]) => { const p = makePine(s), th = THREE.MathUtils.degToRad(deg); p.position.set(Math.sin(th) * r, 0, Math.cos(th) * r); world.add(p); decor.push(p); });
  const snowman = makeSnowman(); snowman.position.set(0, 0, 12.6); snowman.rotation.y = -0.3; world.add(snowman); decor.push(snowman);
  // The snowman is the admin's secret door (no label; also reachable from the Countdown panel)
  spots.admin = { key: 'admin', group: snowman, look: new THREE.Vector3(0, 1.6, 12.6), az: 0, dist: small ? 12 : 8, h: 2.2 };
  snowman.traverse((o) => { o.userData.spot = 'admin'; });

  // lanterns = one per family member, gifts under the tree = gifts bought
  const lanternGroup = new THREE.Group(); world.add(lanternGroup);
  const giftGroup = new THREE.Group(); world.add(giftGroup);
  const pops = []; // {obj, t0}
  function setMembers(n) {
    n = Math.min(n, 36);
    while (lanternGroup.children.length > n) lanternGroup.remove(lanternGroup.children.at(-1));
    for (let i = lanternGroup.children.length; i < n; i++) {
      const L = new THREE.Group(), th = THREE.MathUtils.degToRad(-160 + (i * 320) / 35);
      L.position.set(Math.sin(th) * 14, 0, Math.cos(th) * 14);
      mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.1, 5), mat(C.woodDark), 0, 0.55, 0, L);
      mesh(new THREE.OctahedronGeometry(0.2, 0), glow(C.gold, 1.2), 0, 1.25, 0, L);
      lanternGroup.add(L); pops.push({ obj: L, t0: performance.now() + i * 60 }); L.scale.setScalar(0.001);
    }
  }
  function setGifts(n) {
    n = Math.min(n, 30);
    const cols = [C.red, 0x2f7de1, C.gold, 0x2b8a67, 0xff8fb1, 0x8b5cf6];
    while (giftGroup.children.length > n) giftGroup.remove(giftGroup.children.at(-1));
    for (let i = giftGroup.children.length; i < n; i++) {
      const G = new THREE.Group(), a = i * 2.4 + 0.5, r = 1.6 + (i % 3) * 0.55, s = 0.42 + hash(i, 9, 9) * 0.25;
      G.position.set(Math.sin(a) * r, s / 2, Math.cos(a) * r); G.rotation.y = a;
      mesh(new THREE.BoxGeometry(s, s, s), mat(cols[i % cols.length]), 0, 0, 0, G);
      const rib = i % 2 ? 0xffffff : C.gold;
      mesh(new THREE.BoxGeometry(s * 1.02, s * 1.02, s * 0.2), mat(rib), 0, 0, 0, G);
      mesh(new THREE.BoxGeometry(s * 0.2, s * 1.02, s * 1.02), mat(rib), 0, 0, 0, G);
      giftGroup.add(G); pops.push({ obj: G, t0: performance.now() + i * 80 }); G.scale.setScalar(0.001);
    }
  }
  function setWall(list) { const b = spots.wall.group.userData; b.list = list; drawBoard(b.canvas, list); b.tex.needsUpdate = true; }
  document.fonts && document.fonts.ready.then(() => { const b = spots.wall.group.userData; drawBoard(b.canvas, b.list || [], !b.list); b.tex.needsUpdate = true; });

  // hint arrow
  const arrow = mesh(new THREE.ConeGeometry(0.35, 0.8, 4), glow(C.red, 0.5), 0, -50, 0, scene); arrow.rotation.x = Math.PI;
  let hintKey = null;

  // ---------- floating labels (real buttons, so they work with keyboard too) ----------
  const labelEls = {};
  Object.keys(spots).filter((k) => labels[k]).forEach((k) => {
    const b = document.createElement('button'); b.className = 'vlabel'; b.type = 'button'; b.textContent = labels[k];
    b.onclick = () => onSelect(k); labelsEl.appendChild(b); labelEls[k] = b;
  });
  const labelY = { info: 10.3, wall: 4.6, join: 5.4, family: 4.6, mission: 4.4 };

  // ---------- camera ----------
  const portrait = innerHeight > innerWidth * 1.2; // phones: pull back so the whole island fits the width
  const OVER = { az: 0, dist: portrait ? 54 : 34, h: portrait ? 24 : 15, look: new THREE.Vector3(0, portrait ? 3.5 : 2.6, 0) };
  const target = { az: 0, dist: OVER.dist, h: OVER.h, look: OVER.look.clone() };
  const cur = { az: -2.4, dist: 70, h: 48, look: new THREE.Vector3(0, 6, 0) };
  const inset = { x: 0, y: 0 }, insetCur = { x: 0, y: 0 };
  let focusKey = null, lastDrag = -1e9, overAz = 0;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function focus(key) {
    focusKey = key || null;
    if (!key) { Object.assign(target, { az: overAz, dist: OVER.dist, h: OVER.h }); target.look.copy(OVER.look); }
    else {
      const s = spots[key] || { az: null, dist: OVER.dist, h: OVER.h, look: OVER.look };
      target.az = s.az == null ? overAz : s.az; target.dist = s.dist; target.h = s.h; target.look.copy(s.look);
      if (s.az != null) overAz = s.az * 0.4;
      bounce(key);
    }
    labelsEl.classList.toggle('hide', !!key);
  }

  // ---------- input ----------
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  const pick = (e) => {
    const r = canvas.getBoundingClientRect();
    v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v2, cam);
    const hit = ray.intersectObjects(Object.values(spots).map((s) => s.group), true)[0];
    return hit ? hit.object.userData.spot : null;
  };
  let down = null, hover = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, az: target.az, moved: false }; });
  addEventListener('pointermove', (e) => {
    if (down && (e.buttons & 1 || e.pointerType !== 'mouse')) {
      const dx = e.clientX - down.x;
      if (Math.abs(dx) > 6) down.moved = true;
      if (down.moved && !focusKey) { target.az = overAz = down.az - dx * 0.006; lastDrag = performance.now(); }
      return;
    }
    if (e.pointerType === 'mouse' && e.target === canvas) { hover = pick(e); canvas.style.cursor = hover ? 'pointer' : 'grab'; }
  });
  addEventListener('pointerup', (e) => {
    if (down && !down.moved && e.target === canvas) onSelect(pick(e));
    down = null;
  });

  // ---------- animation ----------
  const bounces = {};
  function bounce(key) { bounces[key] = performance.now(); }
  const easeOutBack = (t) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);
  const easeOutBounce = (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; };
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const clamp01 = (t) => Math.min(1, Math.max(0, t));

  let introT0 = null, introDone = reduce;
  const builders = [island, tree, ...drop, ...decor];
  builders.forEach((o) => { o.userData.s0 = o.scale.x; if (!reduce) o.visible = false; });
  let letter = null; // envelope flight

  const size = () => {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  };
  size(); addEventListener('resize', size);
  let running = true; document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running) requestAnimationFrame(loop); });

  const tmp = new THREE.Vector3();
  let last = performance.now();
  function loop(now) {
    if (!running) return;
    requestAnimationFrame(loop);
    now = now || performance.now();
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;

    // intro build
    if (introT0 != null && !introDone) {
      const it = (now - introT0) / 1000;
      const ip = clamp01(it / 1.1);
      island.visible = true; island.scale.setScalar(Math.max(0.001, easeOutBack(ip))); island.rotation.y = (1 - ip) * -2.2;
      builders.slice(1).forEach((o, i) => {
        const p = clamp01((it - 0.55 - i * 0.09) / 0.8);
        o.visible = p > 0; if (o.userData.baseY == null) o.userData.baseY = o.position.y;
        o.position.y = o.userData.baseY + (1 - easeOutBounce(p)) * 9; o.scale.setScalar(Math.max(0.001, 0.4 + 0.6 * p) * (o.userData.s0 || 1));
      });
      const cp = easeInOut(clamp01(it / 3.4));
      cur.az = -2.4 + (overAz + 2.4) * cp; cur.dist = 70 + (OVER.dist - 70) * cp; cur.h = 48 + (OVER.h - 48) * cp;
      cur.look.set(0, 6 + (OVER.look.y - 6) * cp, 0);
      if (it > 3.4 + builders.length * 0.09) introDone = true;
    } else if (introDone) {
      if (!focusKey && now - lastDrag > 4000 && !reduce) { overAz += dt * 0.035 * Math.sin(t * 0.08 + 1); target.az = overAz; }
      const k = 1 - Math.pow(0.0025, dt);
      cur.az += wrap(target.az - cur.az) * k; cur.dist += (target.dist - cur.dist) * k; cur.h += (target.h - cur.h) * k; cur.look.lerp(target.look, k);
    }
    cam.position.set(cur.look.x + Math.sin(cur.az) * cur.dist, cur.look.y + cur.h, cur.look.z + Math.cos(cur.az) * cur.dist);
    cam.lookAt(cur.look);
    const ki = 1 - Math.pow(0.003, dt);
    insetCur.x += (inset.x - insetCur.x) * ki; insetCur.y += (inset.y - insetCur.y) * ki;
    const W = canvas.clientWidth, H = canvas.clientHeight;
    cam.setViewOffset(W, H, insetCur.x / 2, insetCur.y / 2, W, H); // shifts the picture without moving the camera

    // life
    const pd = tree.userData.parol; pd.rotation.y = Math.sin(t * 0.6) * 0.5; pd.position.y = 8.5 + Math.sin(t * 1.3) * 0.08;
    parolLight.intensity = 60 + Math.sin(t * 3) * 6;
    tree.userData.orn.forEach((o, i) => o.scale.setScalar(1 + 0.25 * Math.sin(t * 2.4 + i)));
    const post = spots.join.group.userData.float; if (!letter) { post.position.y = 4.4 + Math.sin(t * 1.6) * 0.18; post.rotation.y = Math.sin(t * 0.9) * 0.6; }
    const mg = spots.mission.group.userData.float; mg.position.y = 3.4 + Math.sin(t * 1.4 + 1) * 0.16; mg.rotation.y = t * 0.8;
    const hu = spots.family.group.userData;
    hu.bulbs.forEach((b, i) => b.scale.setScalar(0.8 + 0.4 * (Math.sin(t * 4 + i * 1.7) > 0)));
    if (!reduce) hu.smoke.forEach((m, i) => { const u = (t * 0.25 + i / 4) % 1; m.position.set(1 + u * 0.9, 4 + u * 2.6, -0.5 - u * 0.3); m.scale.setScalar(0.5 + u * 1.6); m.material.opacity = (1 - u) * 0.6; });
    snowman.rotation.y = -0.3 + Math.sin(t * 0.7) * 0.12;

    // hover lift + tap bounce
    Object.values(spots).forEach((s) => {
      if (!introDone) return;
      const g = s.group, want = hover === s.key && !focusKey ? 1.06 : 1;
      g.userData.sc = (g.userData.sc || 1) + (want - (g.userData.sc || 1)) * 0.2;
      let sy = g.userData.sc, sxz = g.userData.sc;
      const b0 = bounces[s.key];
      if (b0) { const bt = (now - b0) / 1000; if (bt < 0.7) { const w = Math.sin(bt * 22) * Math.exp(-bt * 6) * 0.14; sy *= 1 - w; sxz *= 1 + w * 0.6; } else delete bounces[s.key]; }
      g.scale.set(sxz, sy, sxz);
    });
    // pop-ins
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i], u = clamp01((now - p.t0) / 500); p.obj.scale.setScalar(Math.max(0.001, easeOutBack(u))); if (u >= 1) pops.splice(i, 1); }
    // hint arrow
    if (hintKey && introDone && !focusKey) { const s = spots[hintKey]; arrow.position.set(s.look.x, labelY[hintKey] + 0.9 + Math.abs(Math.sin(t * 3)) * 0.5, s.look.z); arrow.rotation.y = t * 2; }
    else arrow.position.y = -50;
    // envelope flight: post office -> wish wall
    if (letter) {
      const u = clamp01((now - letter.t0) / 1700), e = easeInOut(u);
      tmp.lerpVectors(letter.a, letter.b, e); tmp.y += Math.sin(e * Math.PI) * 5; post.position.copy(spots.join.group.worldToLocal(tmp.clone()));
      post.rotation.y = e * 12; post.scale.setScalar(1 - e * 0.7);
      if (u >= 1) { post.position.set(0, 4.4, 0); post.scale.setScalar(1); bounce('wall'); const done = letter.done; letter = null; done(); }
    }
    if (drawAnim) stepDraw(now);
    parolLight.intensity += flash * 140; flash = Math.max(0, flash - dt * 1.5);
    // snow
    if (!reduce) {
      const a = snow.geometry.attributes.position.array;
      for (let i = 0; i < SN; i++) { const j = i * 3; a[j + 1] -= dt * (0.9 + (i % 5) * 0.22); a[j] += Math.sin(t + i) * dt * 0.25; if (a[j + 1] < -2) a[j + 1] = 24; }
      snow.geometry.attributes.position.needsUpdate = true;
    }
    // labels
    if (introT0 != null) {
      Object.entries(labelEls).forEach(([k, el]) => {
        const s = spots[k]; tmp.set(s.look.x, labelY[k], s.look.z).project(cam);
        const vis = tmp.z < 1;
        el.style.transform = `translate(-50%,-100%) translate(${((tmp.x + 1) / 2) * W}px, ${((1 - tmp.y) / 2) * H}px)`;
        el.style.opacity = vis ? 1 : 0;
        el.classList.toggle('hot', hover === k || hintKey === k);
      });
    }
    renderer.render(scene, cam);
  }

  // ---------- the draw show ----------
  // Lanterns (one per person) lift off, swirl around the parol, settle into ONE ring
  // and a gold line closes the loop. The ring order is random decoration:
  // it never shows the real pairs, so it's safe to run in front of everyone.
  let drawAnim = null, flash = 0;
  const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3();
  function playDraw(caption = () => {}) {
    return new Promise((resolve) => {
      const L = lanternGroup.children.slice();
      if (reduce || L.length < 2) { caption(''); resolve(); return; }
      const n = L.length, perm = [...Array(n).keys()].sort(() => Math.random() - 0.5);
      const inv = []; perm.forEach((k, i) => { inv[k] = i; });
      // the loop: one glowing beam per link (thick enough to see on a TV)
      const line = new THREE.Group(), beamMat = new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true }), beamGeo = new THREE.BoxGeometry(0.16, 0.16, 1);
      for (let k = 0; k < n; k++) { const b = new THREE.Mesh(beamGeo, beamMat); b.visible = false; line.add(b); }
      line.userData = { beamMat, beamGeo }; scene.add(line);
      drawAnim = {
        t0: performance.now(), L, n, perm, inv, line, resolve, caption, stage: -1,
        home: L.map((o) => o.position.clone()),
        orbit: L.map(() => ({ r: 3 + Math.random() * 6, h: 6 + Math.random() * 5, a: Math.random() * 6.283, w: (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 1.6) })),
        saved: { az: target.az, dist: target.dist, h: target.h, look: target.look.clone() },
      };
      Object.assign(target, { dist: portrait ? 44 : 28, h: portrait ? 22 : 15 }); target.look.set(0, 7.5, 0);
    });
  }
  function stepDraw(now) {
    const D = drawAnim, s = (now - D.t0) / 1000;
    const stage = s < 1.2 ? 0 : s < 4.4 ? 1 : s < 7.6 ? 2 : s < 9.4 ? 3 : 4;
    if (stage !== D.stage) {
      D.stage = stage;
      D.caption(['Lifting a lantern for everyone…', 'Shuffling the family…', 'Closing the secret loop…', 'Sending out the missions…', ''][stage]);
      if (stage === 4) {
        D.L.forEach((o, i) => { o.position.copy(D.home[i]); o.rotation.y = 0; });
        scene.remove(D.line); D.line.userData.beamGeo.dispose(); D.line.userData.beamMat.dispose();
        D.L.forEach((o) => o.scale.setScalar(1));
        target.az = D.saved.az; target.dist = D.saved.dist; target.h = D.saved.h; target.look.copy(D.saved.look);
        bounce('mission'); drawAnim = null; D.resolve(); return;
      }
    }
    const ring = (k, out) => { const a = (k / D.n) * Math.PI * 2 + s * 0.4; return out.set(Math.cos(a) * 7, 9.2 + Math.sin(a * 3 + s * 2) * 0.15, Math.sin(a) * 5.8); };
    D.L.forEach((o, i) => {
      const h = D.home[i], ob = D.orbit[i];
      const lifted = tA.set(h.x, h.y + 6, h.z);
      const orb = tB.set(Math.cos(ob.a + ob.w * s) * ob.r, ob.h + Math.sin(s * 2 + i) * 0.6, Math.sin(ob.a + ob.w * s) * ob.r);
      const rg = ring(D.perm[i], tC);
      if (stage === 0) o.position.lerpVectors(h, lifted, easeInOut(clamp01((s - i * 0.03) / 1)));
      else if (stage === 1) o.position.lerpVectors(lifted, orb, easeInOut(clamp01((s - 1.2) / 0.9)));
      else if (stage === 2) o.position.lerpVectors(orb, rg, easeInOut(clamp01((s - 4.4) / 1.2)));
      else { const u = easeInOut(clamp01((s - 7.6 - i * 0.04) / 1.3)); o.position.lerpVectors(rg, h, u); o.position.y += Math.sin(u * Math.PI) * 3; }
      o.rotation.y = s * 3;
      const big = stage < 3 ? clamp01(s / 0.8) : 1 - clamp01((s - 8.4) / 0.9);
      o.scale.setScalar(1 + big * 1.4);
    });
    // gold loop, drawn lantern to lantern
    const grow = stage === 2 ? clamp01((s - 5.6) / 1.3) * D.n : stage === 3 ? D.n : 0;
    D.line.children.forEach((b, k) => {
      const lift = new THREE.Vector3(0, 1.25 * D.L[0].scale.y, 0); // lantern head height
      const a = D.L[D.inv[k]].position.clone().add(lift), c = D.L[D.inv[(k + 1) % D.n]].position.clone().add(lift);
      const part = clamp01(grow - k); b.visible = part > 0;
      if (!b.visible) return;
      c.lerpVectors(a, c, part);
      b.position.lerpVectors(a, c, 0.5); b.lookAt(c); b.scale.z = Math.max(0.001, a.distanceTo(c));
    });
    if (stage === 2 && s > 7 && !D.flashed) { D.flashed = true; flash = 1; }
    if (stage === 3) D.line.userData.beamMat.opacity = 1 - clamp01((s - 7.6) / 0.6);
  }

  // ---------- 3D icons for the dock, rendered from the same models ----------
  function renderIcons() {
    const out = {}, S = 192;
    const r2 = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r2.setSize(S, S); r2.setPixelRatio(1); r2.outputColorSpace = THREE.SRGBColorSpace; r2.setClearColor(0x000000, 0);
    const builds = { join: makePost, wall: makeBoard, family: makeHouse, mission: makeIgloo, info: makeTree, admin: makeSnowman };
    for (const [k, fn] of Object.entries(builds)) {
      const sc = new THREE.Scene();
      sc.add(new THREE.HemisphereLight(0xdfe8ff, 0x52608c, 2.2));
      const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(4, 8, 6); sc.add(d);
      const o = fn(); sc.add(o);
      if (k === 'wall') { drawBoard(o.userData.canvas, [{ codename: 'Snowy Penguin' }, { codename: 'Frosty Mango' }, { codename: 'Midnight Reindeer' }, { codename: 'Jolly Bibingka' }]); o.userData.tex.needsUpdate = true; }
      const box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3()), rad = box.getSize(new THREE.Vector3()).length() / 2;
      const ic = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
      ic.position.copy(c).add(new THREE.Vector3(0.75, 0.55, 1.25).normalize().multiplyScalar(rad / Math.sin(THREE.MathUtils.degToRad(15)) * 0.92));
      ic.lookAt(c);
      r2.render(sc, ic); out[k] = r2.domElement.toDataURL('image/png');
    }
    r2.dispose(); r2.forceContextLoss();
    return out;
  }
  let icons = {};
  try { icons = renderIcons(); } catch (e) { console.warn('icons', e); }

  requestAnimationFrame(loop);

  return {
    icons,
    start() { introT0 = performance.now(); if (reduce) builders.forEach((o) => { o.visible = true; }); },
    get introLength() { return reduce ? 0 : 3400; },
    focus, setWall, setMembers, setGifts,
    setInset(x, y) { inset.x = x; inset.y = y; },
    hint(k) { hintKey = k; },
    playDraw,
    bounce,
    sendLetter() {
      return new Promise((done) => {
        if (reduce) return done();
        const a = spots.join.group.localToWorld(new THREE.Vector3(0, 4.4, 0)), b = spots.wall.group.localToWorld(new THREE.Vector3(0, 2.2, 0.4));
        letter = { a, b, t0: performance.now(), done };
      });
    },
  };
}
