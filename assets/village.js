// Codename: Santa — the low-poly 3D village that holds the whole site.
// Every building is a button: Post office = Join, Notice board = Wish Wall,
// House = Family, Igloo = My mission, Big tree with the parol = Countdown, Snowman = Admin.
// Controls: drag to rotate/tilt, pinch or scroll to zoom, double-tap to reset, arrow keys and +/-.
import * as THREE from 'three';

const C = {
  snow: 0xdfe8fb, snowShade: 0xc3d1ee, rock: 0x343d68, rock2: 0x262d52,
  pine: 0x17694f, pine2: 0x239063, red: 0xe02c3c, redDark: 0xa01c2b,
  gold: 0xffc340, wood: 0xb06a3f, woodDark: 0x5b3a28, ice: 0xcfe2ff, ink: 0x18203d,
};

// ---------- small helpers ----------
const mats = {};
const mat = (color, emissive = 0, ei = 0) =>
  (mats[`${color}_${emissive}_${ei}`] ||= new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: ei, flatShading: true, roughness: 0.85, metalness: 0 }));
const glow = (color, ei = 2.2) => mat(color, color, ei);
// Light-emitting surfaces (windows, bulbs). Values above 1 make the bloom pass pick them up.
const lamp = (color, k = 2.6) => (mats[`lamp_${color}_${k}`] ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) }));
function mesh(geo, material, x = 0, y = 0, z = 0, parent) {
  const o = new THREE.Mesh(geo, material); o.position.set(x, y, z); if (parent) parent.add(o); return o;
}
const hash = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
// Push vertices around a little so shapes look hand-cut. Same position => same push, so no cracks.
function jitter(geo, amt) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const kx = Math.round(x * 1000) / 1000 + 0, ky = Math.round(y * 1000) / 1000 + 0, kz = Math.round(z * 1000) / 1000 + 0;
    p.setXYZ(i, x + (hash(kx, ky, kz) - 0.5) * amt, y + (hash(ky, kz, kx) - 0.5) * amt, z + (hash(kz, kx, ky) - 0.5) * amt);
  }
  p.needsUpdate = true; geo.computeVertexNormals(); return geo;
}
function prism(w, h, depth) { // triangular roof, gable faces +z
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); g.translate(0, 0, -depth / 2); return g;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function textPlane(lines, w, h, { bg = '#f4e2c0', fg = '#18203d', px = 256 } = {}) {
  const t = canvasTex(px * (w / h), px, (x, W, H) => {
    x.fillStyle = bg; x.fillRect(0, 0, W, H); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `800 ${px / (lines.length + 0.9)}px "Bricolage Grotesque", system-ui, sans-serif`;
    lines.forEach((l, i) => x.fillText(l, W / 2, (H / (lines.length + 1)) * (i + 1)));
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
}
const dotTex = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
const stripeTex = canvasTex(64, 256, (x, W, H) => { x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#e02c3c'; for (let y = -64; y < H + 64; y += 48) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y + 32); x.lineTo(W, y + 54); x.lineTo(0, y + 22); x.fill(); } });
stripeTex.wrapS = stripeTex.wrapT = THREE.RepeatWrapping;

// ---------- builders (also used to render the dock icons) ----------
function makePine(s = 1) {
  const g = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.5, 5), mat(C.woodDark), 0, 0.25, 0, g);
  [[0.9, 1.3, 0.9], [0.68, 1.1, 1.6], [0.45, 0.9, 2.2]].forEach(([r, h, y], i) => {
    mesh(new THREE.ConeGeometry(r, h, 6), mat(i % 2 ? C.pine2 : C.pine), 0, y, 0, g);
    mesh(new THREE.ConeGeometry(r * 0.55, h * 0.45, 6), mat(0xf4f8ff), 0, y + h * 0.3, 0, g);
  });
  g.scale.setScalar(s); g.userData.pine = true; return g;
}

function makeParol() {
  const g = new THREE.Group();
  const star = (R, r) => { const s = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r : R; i ? s.lineTo(Math.cos(a) * k, Math.sin(a) * k) : s.moveTo(Math.cos(a) * k, Math.sin(a) * k); } return s; };
  mesh(new THREE.ExtrudeGeometry(star(1, 0.45), { depth: 0.22, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.08, bevelSegments: 1 }), glow(C.gold, 2.6), 0, 0, -0.11, g);
  mesh(new THREE.ExtrudeGeometry(star(0.5, 0.22), { depth: 0.1, bevelEnabled: false }), glow(C.red, 2.4), 0, 0, 0.27, g);
  mesh(new THREE.TorusGeometry(1.12, 0.06, 4, 10), glow(C.red, 2), 0, 0, 0, g);
  [-0.32, 0, 0.32].forEach((x, i) => {
    const len = 0.9 + (i === 1 ? 0.35 : 0);
    mesh(new THREE.BoxGeometry(0.06, len, 0.06), glow(C.gold, 1.6), x, -0.75 - len / 2, 0, g);
    mesh(new THREE.IcosahedronGeometry(0.1, 0), glow(C.red, 2.4), x, -0.75 - len, 0, g);
  });
  return g;
}

function makeTree() {
  const g = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.4, 0.55, 1.4, 6), mat(C.woodDark), 0, 0.7, 0, g);
  const layers = [[3.2, 3, 2.4], [2.5, 2.7, 4], [1.8, 2.3, 5.5], [1.05, 1.8, 6.8]];
  layers.forEach(([r, h, y], i) => {
    mesh(jitter(new THREE.ConeGeometry(r, h, 8, 1), 0.16), mat(i % 2 ? C.pine2 : C.pine), 0, y, 0, g);
    mesh(new THREE.ConeGeometry(r * 0.5, h * 0.4, 8), mat(0xf4f8ff), 0, y + h * 0.32, 0, g);
  });
  const radiusAt = (y) => Math.max(0, ...layers.map(([r, h, yc]) => { const b = yc - h / 2; return y >= b && y <= b + h ? r * (1 - (y - b) / h) : 0; }));
  const cols = [0xff3346, 0xffc340, 0x6fb8ff, 0xff7ad9, 0x7dffb2];
  const orn = [];
  for (let i = 0; i < 30; i++) {
    const t = (i + 0.5) / 30, y = 1.2 + t * 5.8, a = i * 2.39996, r = radiusAt(y) * 0.98;
    const o = mesh(new THREE.IcosahedronGeometry(0.15, 0), lamp(cols[i % 5], 2.2), Math.cos(a) * r, y, Math.sin(a) * r, g);
    o.userData.base = o.material; o.userData.dim = lamp(cols[i % 5], 0.7); orn.push(o);
  }
  const garland = []; // spiral of tiny warm lights
  for (let i = 0; i < 70; i++) {
    const t = i / 70, y = 1.1 + t * 6.2, a = t * Math.PI * 9, r = radiusAt(y) + 0.03;
    garland.push(mesh(new THREE.IcosahedronGeometry(0.055, 0), lamp(0xfff1c2, 3), Math.cos(a) * r, y, Math.sin(a) * r, g));
  }
  const parol = makeParol(); parol.position.set(0, 8.5, 0); parol.scale.setScalar(0.85); g.add(parol);
  g.userData = { orn, garland, parol };
  return g;
}

function makePost() {
  const g = new THREE.Group();
  mesh(new THREE.BoxGeometry(2.8, 2, 2.4), mat(C.red), 0, 1, 0, g);
  mesh(new THREE.BoxGeometry(3, 0.28, 2.6), mat(C.snow), 0, 0.14, 0, g);
  mesh(prism(3.5, 1.35, 2.9), mat(0xf4f8ff), 0, 2, 0, g);
  mesh(prism(3.1, 1.1, 2.45), mat(C.redDark), 0, 2, 0.03, g);
  mesh(new THREE.BoxGeometry(0.8, 1.25, 0.1), mat(C.woodDark), -0.5, 0.75, 1.22, g);
  mesh(new THREE.BoxGeometry(0.75, 0.6, 0.1), lamp(0xffb54a, 2.4), 0.75, 1.15, 1.22, g);
  mesh(new THREE.TorusGeometry(0.22, 0.07, 4, 8), mat(C.pine2), -0.5, 1.15, 1.3, g);
  mesh(new THREE.IcosahedronGeometry(0.06, 0), lamp(C.red, 3), -0.5, 0.93, 1.34, g);
  const sign = textPlane(['JOIN'], 1.6, 0.45); sign.position.set(0, 2.35, 1.27); g.add(sign);
  mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 5), mat(C.woodDark), 1.95, 0.5, 1.3, g);
  mesh(new THREE.BoxGeometry(0.5, 0.42, 0.62), mat(C.red), 1.95, 1.15, 1.3, g);
  mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.62, 6, 1, false, 0, Math.PI), mat(C.red), 1.95, 1.36, 1.3, g).rotation.set(Math.PI / 2, 0, Math.PI / 2);
  const env = new THREE.Group(); env.position.set(0, 4.4, 0); g.add(env);
  mesh(new THREE.BoxGeometry(1.2, 0.8, 0.08), mat(0xffffff), 0, 0, 0, env);
  const flap = mesh(prism(1.2, 0.5, 0.04), mat(0xe9eef8), 0, 0.4, 0.06, env); flap.rotation.z = Math.PI;
  mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 7), glow(C.red, 1.2), 0, -0.05, 0.1, env).rotation.x = Math.PI / 2;
  g.userData = { float: env };
  return g;
}

// sealed = number of sealed letters while registration is open (no codenames yet), or null
function drawBoard(canvas, list = [], loading = false, sealed = null) {
  const x = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  x.fillStyle = '#c99a62'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${90 + (i % 50)},${55 + (i % 30)},25,${0.08 + (i % 7) * 0.02})`; x.fillRect(hash(i, 1, 2) * W, hash(2, i, 1) * H, 3, 3); }
  x.fillStyle = '#18203d'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '800 64px "Bricolage Grotesque", system-ui, sans-serif'; x.fillText('Wish Wall', W / 2, 58);
  if (loading) return;
  if (sealed != null) { drawSealed(x, W, H, sealed); return; }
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
// While registration is open the board only shows sealed envelopes, never codenames
function drawSealed(x, W, H, n) {
  x.font = '600 30px "Bricolage Grotesque", system-ui, sans-serif'; x.fillStyle = '#3a2a1a';
  x.fillText(n ? `${n} sealed letter${n === 1 ? '' : 's'} · codenames go up when registration closes` : 'Sealed until registration closes', W / 2, 112);
  const show = Math.min(n, 12), cols = 4, cw = (W - 60) / cols, ch = 150;
  for (let i = 0; i < show; i++) {
    const cx = 30 + cw * (i % cols) + cw / 2, cy = 215 + ch * Math.floor(i / cols), w = cw - 44, h = 100;
    x.save(); x.translate(cx, cy); x.rotate((hash(i, 5, 3) - 0.5) * 0.14);
    x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(-w / 2 + 6, -h / 2 + 6, w, h);
    x.fillStyle = '#fff7e8'; x.fillRect(-w / 2, -h / 2, w, h);
    x.lineWidth = 6; x.setLineDash([14, 10]); x.strokeStyle = '#d42f3c'; x.strokeRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
    x.setLineDash([]); x.lineWidth = 3; x.strokeStyle = '#c9b48a';
    x.beginPath(); x.moveTo(-w / 2 + 6, -h / 2 + 6); x.lineTo(0, 8); x.lineTo(w / 2 - 6, -h / 2 + 6); x.stroke();
    x.fillStyle = '#c8202e'; x.beginPath(); x.arc(0, 8, 17, 0, 7); x.fill();
    x.fillStyle = '#ffc340'; x.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 4.5 : 11; x.lineTo(Math.cos(a) * r, 8 + Math.sin(a) * r); }
    x.fill(); x.restore();
  }
  if (n > 12) { x.font = '700 30px "Bricolage Grotesque", system-ui, sans-serif'; x.fillStyle = '#18203d'; x.fillText(`+${n - 12} more`, W - 120, H - 30); }
}
function makeBoard() {
  const g = new THREE.Group();
  [-2.05, 2.05].forEach((x) => mesh(new THREE.CylinderGeometry(0.15, 0.18, 3.6, 6), mat(C.woodDark), x, 1.8, 0, g));
  mesh(new THREE.BoxGeometry(4.5, 3, 0.22), mat(C.woodDark), 0, 2.15, 0, g);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 640; drawBoard(c, [], true);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  mesh(new THREE.PlaneGeometry(4.15, 2.6), new THREE.MeshBasicMaterial({ map: tex }), 0, 2.15, 0.12, g);
  mesh(prism(5.2, 0.75, 0.9), mat(0xf4f8ff), 0, 3.62, 0, g);
  mesh(prism(4.8, 0.55, 0.7), mat(C.woodDark), 0, 3.6, 0.02, g);
  [-1.6, 1.6].forEach((x) => { mesh(new THREE.BoxGeometry(0.06, 0.06, 0.4), mat(C.ink), x, 3.55, 0.3, g); mesh(new THREE.IcosahedronGeometry(0.11, 0), lamp(0xffd9a0, 3), x, 3.48, 0.5, g); });
  const cols = [0xff3346, 0xffc340, 0x7dffb2, 0x6fb8ff];
  for (let i = 0; i < 13; i++) { const x = -2.1 + i * 0.35; mesh(new THREE.IcosahedronGeometry(0.07, 0), lamp(cols[i % 4], 2.6), x, 3.62 - Math.sin((i / 12) * Math.PI) * 0.18, 0.14, g); }
  g.userData = { canvas: c, tex };
  return g;
}

function makeHouse() {
  const g = new THREE.Group();
  mesh(new THREE.BoxGeometry(3.2, 2.2, 2.6), mat(C.wood), 0, 1.1, 0, g);
  mesh(new THREE.BoxGeometry(3.4, 0.28, 2.8), mat(C.snow), 0, 0.14, 0, g);
  mesh(prism(4, 1.6, 3.2), mat(0xf4f8ff), 0, 2.2, 0, g);
  mesh(prism(3.5, 1.3, 2.7), mat(C.woodDark), 0, 2.2, 0.04, g);
  mesh(new THREE.BoxGeometry(0.5, 1.2, 0.5), mat(0x8c4a35), 1, 3.2, -0.5, g);
  mesh(new THREE.BoxGeometry(0.62, 0.16, 0.62), mat(0xf4f8ff), 1, 3.82, -0.5, g);
  [-0.95, 0.95].forEach((x) => {
    mesh(new THREE.BoxGeometry(0.7, 0.7, 0.1), lamp(0xffb54a, 2.4), x, 1.35, 1.32, g);
    mesh(new THREE.BoxGeometry(0.08, 0.72, 0.12), mat(C.woodDark), x, 1.35, 1.34, g);
    mesh(new THREE.BoxGeometry(0.72, 0.08, 0.12), mat(C.woodDark), x, 1.35, 1.34, g);
  });
  mesh(new THREE.BoxGeometry(0.75, 1.35, 0.1), mat(C.pine), 0, 0.8, 1.32, g);
  mesh(new THREE.TorusGeometry(0.2, 0.07, 4, 8), mat(C.pine2), 0, 1.75, 1.4, g);
  mesh(new THREE.IcosahedronGeometry(0.06, 0), lamp(C.red, 3), 0, 1.53, 1.45, g);
  const cols = [0xff3346, 0xffc340, 0x6fb8ff, 0x7dffb2], bulbs = [];
  for (let i = 0; i < 13; i++) {
    const x = -1.95 + i * 0.325, sag = Math.sin((i / 12) * Math.PI) * 0.12;
    const b = mesh(new THREE.IcosahedronGeometry(0.08, 0), lamp(cols[i % 4], 3), x, 2.12 - sag, 1.5, g);
    b.userData.on = b.material; b.userData.off = lamp(cols[i % 4], 0.6); bulbs.push(b);
  }
  const smoke = [];
  for (let i = 0; i < 4; i++) smoke.push(mesh(new THREE.IcosahedronGeometry(0.25, 0), new THREE.MeshStandardMaterial({ color: 0xc9d3ea, flatShading: true, transparent: true, opacity: 0 }), 1, 4, -0.5, g));
  g.userData = { bulbs, smoke };
  return g;
}

function makeIgloo() {
  const g = new THREE.Group();
  mesh(jitter(new THREE.SphereGeometry(1.9, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0.08), mat(C.ice), 0, 0, 0, g);
  const tunnel = mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.4, 8, 1, false, -Math.PI / 2, Math.PI), mat(C.ice), 0, 0, 1.7, g);
  tunnel.rotation.x = -Math.PI / 2;
  mesh(new THREE.CircleGeometry(0.62, 8, 0, Math.PI), lamp(0xff9a3c, 1.8), 0, 0.01, 2.42, g); // warm glow inside
  const sign = textPlane(['MY MISSION'], 1.5, 0.36, { bg: '#18203d', fg: '#ffc340' }); sign.position.set(0, 1.12, 2.43); sign.rotation.x = -0.1; g.add(sign);
  const mg = new THREE.Group(); mg.position.set(0, 3.4, 0); g.add(mg);
  mesh(new THREE.TorusGeometry(0.55, 0.12, 5, 10), glow(C.gold, 0.6), 0, 0, 0, mg);
  mesh(new THREE.CircleGeometry(0.5, 10), new THREE.MeshStandardMaterial({ color: 0x9fd2ff, emissive: 0x3f8cff, emissiveIntensity: 0.6, transparent: true, opacity: 0.6, flatShading: true, side: THREE.DoubleSide }), 0, 0, 0, mg);
  const handle = mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.8, 6), mat(C.woodDark), 0.55, -0.55, 0, mg); handle.rotation.z = Math.PI / 4;
  g.userData = { float: mg };
  return g;
}

function makeSnowman() {
  const g = new THREE.Group();
  [[0.7, 0.6], [0.5, 1.5], [0.36, 2.2]].forEach(([r, y]) => mesh(new THREE.IcosahedronGeometry(r, 1), mat(0xf4f8ff), 0, y, 0, g));
  mesh(new THREE.ConeGeometry(0.07, 0.45, 5), mat(0xff8a1f), 0, 2.2, 0.45, g).rotation.x = Math.PI / 2;
  [-0.13, 0.13].forEach((x) => mesh(new THREE.IcosahedronGeometry(0.05, 0), mat(C.ink), x, 2.33, 0.32, g));
  [1.35, 1.6].forEach((y) => mesh(new THREE.IcosahedronGeometry(0.05, 0), mat(C.ink), 0, y, 0.49, g));
  mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.38, 7), mat(C.ink), 0, 2.65, 0, g);
  mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 8), mat(C.ink), 0, 2.47, 0, g);
  mesh(new THREE.TorusGeometry(0.42, 0.09, 4, 9), mat(C.red), 0, 1.85, 0, g).rotation.x = Math.PI / 2;
  return g;
}

function makeCandyCane() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ map: stripeTex, flatShading: true, roughness: 0.6 });
  mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.6, 6), m, 0, 0.8, 0, g);
  mesh(new THREE.TorusGeometry(0.26, 0.11, 5, 8, Math.PI), m, -0.26, 1.6, 0, g);
  return g;
}

function makeIsland() {
  const g = new THREE.Group();
  mesh(jitter(new THREE.CylinderGeometry(15, 14.2, 1.4, 22, 1), 0.35), mat(C.snow), 0, -0.7, 0, g);
  mesh(jitter(new THREE.CylinderGeometry(14.2, 12.8, 1.6, 22, 1), 0.6), mat(C.snowShade), 0, -2.1, 0, g);
  const under = mesh(jitter(new THREE.ConeGeometry(12.8, 10, 18, 3), 1.6), mat(C.rock), 0, -7.9, 0, g); under.rotation.x = Math.PI;
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 2.6, r = 10 + hash(i, 4, 4) * 3.5;
    const mound = mesh(new THREE.IcosahedronGeometry(1, 0), mat(i % 3 ? C.snow : C.snowShade), Math.sin(a) * r, 0, Math.cos(a) * r, g);
    mound.scale.set(1.4 + hash(i, 1, 1), 0.5, 1.2);
  }
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4; mesh(new THREE.DodecahedronGeometry(0.5 + hash(i, 2, 2) * 0.4, 0), mat(C.rock2), Math.sin(a) * 13.2, 0.1, Math.cos(a) * 13.2, g); }
  for (let i = 0; i < 8; i++) { // stepping-stone path from the front edge up to the tree
    const z = 13.6 - i * 1.25, x = Math.sin(i * 0.9) * 0.6;
    const st = mesh(new THREE.DodecahedronGeometry(0.42, 0), mat(0x8e9bc4), x, -0.12, z, g); st.scale.set(1.2, 0.3, 0.9); st.rotation.y = i;
  }
  return g;
}

// ---------- the village ----------
export async function createVillage({ canvas, labelsEl, onSelect, labels }) {
  const small = Math.min(innerWidth, innerHeight) < 600;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x1c2460, 55, 150);
  const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 600);

  // ----- sky: gradient dome + aurora + stars + moon -----
  const skyU = { top: { value: new THREE.Color(0x050a24) }, mid: { value: new THREE.Color(0x14205e) }, hor: { value: new THREE.Color(0x4a2f7a) } };
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 hor; varying vec3 vP;
      void main(){ float y = vP.y; vec3 c = y > 0.12 ? mix(mid, top, smoothstep(0.12, 0.75, y)) : mix(hor, mid, smoothstep(-0.15, 0.12, y));
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  })));
  const aurora = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { t: { value: 0 } },
    vertexShader: `uniform float t; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position;
      p.y += sin(p.x * 0.02 + t * 0.25) * 10.0 + sin(p.x * 0.05 - t * 0.4) * 4.0; p.z += cos(p.x * 0.015 + t * 0.2) * 20.0;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float t; varying vec2 vUv;
      void main(){ float band = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
      float rays = 0.55 + 0.45 * sin(vUv.x * 60.0 + t * 0.8 + sin(vUv.x * 13.0 - t) * 2.0);
      float edge = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
      vec3 c = mix(vec3(0.15, 1.0, 0.62), vec3(1.0, 0.35, 0.85), smoothstep(0.35, 1.0, vUv.y));
      gl_FragColor = vec4(c * band * rays * edge * 0.55, 1.0);
      #include <colorspace_fragment>
      }`,
  });
  [[-120, 38, -260, 0.1], [90, 50, -280, -0.14]].forEach(([x, y, z, r]) => { const a = mesh(new THREE.PlaneGeometry(320, 55, 80, 1), aurora, x, y, z, scene); a.rotation.z = r; });
  const pts = (n, fill, size, color, { attenuate = true, map = dotTex, fog = attenuate } = {}) => {
    const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) fill(a, i * 3, i);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const p = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, sizeAttenuation: attenuate, fog, map, transparent: true, depthWrite: false, opacity: 1 }));
    scene.add(p); return p;
  };
  const starSets = [0, 1].map((k) => pts(small ? 160 : 300, (a, i) => { const t = Math.random() * 6.283, u = 0.1 + Math.random() * 0.9, R = 300; a[i] = Math.cos(t) * R; a[i + 1] = u * 220 - 10; a[i + 2] = Math.sin(t) * R; }, k ? 3.2 : 2.2, new THREE.Color(0xffffff).multiplyScalar(k ? 2.2 : 1.4), { attenuate: false }));
  mesh(new THREE.IcosahedronGeometry(9, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2c8).multiplyScalar(1.6), fog: false }), -110, 110, -250, scene);
  const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0x9fb8ff, transparent: true, opacity: 0.35, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  moonGlow.position.set(-110, 110, -250); moonGlow.scale.setScalar(70); scene.add(moonGlow);
  const SN = small ? 600 : 1300;
  const snow = pts(SN, (a, i) => { a[i] = (Math.random() - 0.5) * 50; a[i + 1] = Math.random() * 28 - 2; a[i + 2] = (Math.random() - 0.5) * 50; }, 0.2, 0xffffff);
  const glitter = [0, 1, 2].map(() => pts(small ? 90 : 160, (a, i) => { const r = Math.sqrt(Math.random()) * 14, t = Math.random() * 6.283; a[i] = Math.cos(t) * r; a[i + 1] = 0.05; a[i + 2] = Math.sin(t) * r; }, 0.09, new THREE.Color(0xdfefff).multiplyScalar(2.5)));

  // ----- lights: cool moon, warm pools by every door -----
  scene.add(new THREE.HemisphereLight(0x8a9cff, 0x2b2f66, 1.0));
  const moon = new THREE.DirectionalLight(0xb9c8ff, 1.0); moon.position.set(-12, 20, 10); scene.add(moon);
  const parolLight = new THREE.PointLight(0xffb84d, 30, 22); parolLight.position.set(0, 8.5, 1.5); scene.add(parolLight);

  // ----- world -----
  const world = new THREE.Group(); scene.add(world);
  const island = makeIsland(); world.add(island);
  const tree = makeTree(); world.add(tree);
  const treeGlow = new THREE.PointLight(0xff8a5c, 10, 8); treeGlow.position.set(0, 2.5, 3.5); world.add(treeGlow);

  const R = 8.4;
  const SPOT_DEFS = [['wall', makeBoard, -64], ['join', makePost, -21], ['family', makeHouse, 21], ['mission', makeIgloo, 64]];
  const spots = { info: { key: 'info', group: tree, look: new THREE.Vector3(0, 5.6, 0), az: null, dist: small ? 25 : 14, h: small ? 1.5 : 0.8 } };
  const drop = [], warmLights = [];
  SPOT_DEFS.forEach(([key, build, deg]) => {
    const g = build(), th = THREE.MathUtils.degToRad(deg), face = th * 0.35; // turned partly toward the main view
    g.position.set(Math.sin(th) * R, 0, Math.cos(th) * R); g.rotation.y = face; world.add(g);
    spots[key] = { key, group: g, look: new THREE.Vector3(g.position.x, key === 'wall' ? 2.3 : 1.9, g.position.z), az: face, dist: small ? 16 : 9, h: small ? 3.4 : 2.6 };
    const L = new THREE.PointLight(key === 'wall' ? 0xffd9a0 : 0xff9a3c, key === 'mission' ? 5 : 8, 6);
    L.position.set(g.position.x + Math.sin(face) * 2.4, 1.4, g.position.z + Math.cos(face) * 2.4); world.add(L); warmLights.push(L);
    drop.push(g);
  });

  const decor = [], pines = [];
  [[-120, 12.2, 1.5], [-150, 11.5, 1.9], [175, 12, 1.7], [150, 11, 2.1], [120, 12.3, 1.4], [100, 13, 1.2], [-100, 13, 1.3], [-40, 13.4, 1.1], [40, 13.4, 1.2], [-165, 6.5, 1.6], [140, 6.8, 1.4]]
    .forEach(([deg, r, s]) => { const p = makePine(s), th = THREE.MathUtils.degToRad(deg); p.position.set(Math.sin(th) * r, 0, Math.cos(th) * r); world.add(p); decor.push(p); pines.push(p); });
  const snowman = makeSnowman(); snowman.position.set(0, 0, 12.6); snowman.rotation.y = -0.3; world.add(snowman); decor.push(snowman);
  // The snowman is the admin's secret door (no label; also reachable from the Countdown panel)
  spots.admin = { key: 'admin', group: snowman, look: new THREE.Vector3(0, 1.6, 12.6), az: 0, dist: small ? 12 : 8, h: 2.2 };
  [[-1.6, 10.5], [1.7, 10.2], [-1.3, 6.6], [1.4, 6.4]].forEach(([x, z], i) => { const c = makeCandyCane(); c.position.set(x, 0, z); c.rotation.y = i % 2 ? Math.PI : 0; world.add(c); decor.push(c); });
  Object.values(spots).forEach((s) => s.group.traverse((o) => { o.userData.spot = s.key; }));
  pines.forEach((p) => p.traverse((o) => { o.userData.pineRoot = p; }));

  // ----- fairy lights around the rim (one InstancedMesh, twinkling) -----
  const RIM_POSTS = 20, PER = 6, rimN = RIM_POSTS * PER;
  const rim = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), rimN);
  const rimCols = [0xff3346, 0xffc340, 0x7dffb2, 0x6fb8ff, 0xff7ad9].map((c) => new THREE.Color(c));
  const rimBase = [], dm = new THREE.Object3D(), wirePts = [];
  const postMat = new THREE.MeshStandardMaterial({ map: stripeTex, flatShading: true });
  for (let p = 0; p < RIM_POSTS; p++) {
    const a0 = (p / RIM_POSTS) * Math.PI * 2, a1 = ((p + 1) / RIM_POSTS) * Math.PI * 2, r = 14.75;
    mesh(new THREE.CylinderGeometry(0.06, 0.07, 1, 5), postMat, Math.sin(a0) * r, 0.5, Math.cos(a0) * r, island);
    for (let k = 0; k <= PER; k++) {
      const u = k / PER, a = a0 + (a1 - a0) * u, y = 0.95 - Math.sin(u * Math.PI) * 0.35;
      wirePts.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r));
      if (k < PER) { const i = p * PER + k; dm.position.set(Math.sin(a) * r, y - 0.08, Math.cos(a) * r); dm.updateMatrix(); rim.setMatrixAt(i, dm.matrix); rimBase.push(rimCols[i % rimCols.length].clone()); rim.setColorAt(i, rimBase[i]); }
    }
  }
  island.add(rim);
  island.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wirePts), new THREE.LineBasicMaterial({ color: 0x1b2440 })));

  // lanterns = one per family member, gifts under the tree = gifts bought
  const lanternGroup = new THREE.Group(); world.add(lanternGroup);
  const giftGroup = new THREE.Group(); world.add(giftGroup);
  const pops = [];
  function setMembers(n) {
    n = Math.min(n, 36);
    while (lanternGroup.children.length > n) lanternGroup.remove(lanternGroup.children.at(-1));
    for (let i = lanternGroup.children.length; i < n; i++) {
      const L = new THREE.Group(), th = THREE.MathUtils.degToRad(-160 + (i * 320) / 35);
      L.position.set(Math.sin(th) * 14, 0, Math.cos(th) * 14);
      mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.1, 5), mat(C.woodDark), 0, 0.55, 0, L);
      mesh(new THREE.OctahedronGeometry(0.2, 0), lamp(0xffc85a, 3.2), 0, 1.25, 0, L);
      mesh(new THREE.ConeGeometry(0.2, 0.18, 4), mat(C.red), 0, 1.5, 0, L);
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
  function setWall(list, sealed = null) { const b = spots.wall.group.userData; b.list = list; b.sealed = sealed; drawBoard(b.canvas, list, false, sealed); b.tex.needsUpdate = true; }
  document.fonts && document.fonts.ready.then(() => { const b = spots.wall.group.userData; drawBoard(b.canvas, b.list || [], !b.list, b.sealed); b.tex.needsUpdate = true; });

  // ----- particles: sparkles, snow puffs (additive points) -----
  const PMAX = 700;
  const pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 3);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const pPts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.32, map: dotTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pPts.frustumCulled = false; scene.add(pPts);
  const P = Array.from({ length: PMAX }, () => ({ life: 0, max: 1, v: new THREE.Vector3(), p: new THREE.Vector3(), c: new THREE.Color(), g: 0 }));
  let pIdx = 0;
  function emit(origin, n, { speed = 3, up = 2, colors = [0xffd36b, 0xffffff], life = [0.6, 1.3], gravity = -3, k = 2 } = {}) {
    if (reduce) return;
    for (let i = 0; i < n; i++) {
      const q = P[pIdx]; pIdx = (pIdx + 1) % PMAX;
      q.p.copy(origin); const th = Math.random() * 6.283, ph = Math.acos(Math.random() * 2 - 1), s = speed * (0.3 + Math.random() * 0.7);
      q.v.set(Math.sin(ph) * Math.cos(th) * s, Math.abs(Math.cos(ph)) * s * 0.6 + up * Math.random(), Math.sin(ph) * Math.sin(th) * s);
      q.max = q.life = life[0] + Math.random() * (life[1] - life[0]); q.g = gravity;
      q.c.set(colors[i % colors.length]).multiplyScalar(k);
    }
  }
  function stepParticles(dt) {
    for (let i = 0; i < PMAX; i++) {
      const q = P[i];
      if (q.life > 0) {
        q.life -= dt; q.v.y += q.g * dt; q.v.multiplyScalar(1 - 1.6 * dt); q.p.addScaledVector(q.v, dt); const f = Math.max(0, q.life / q.max);
        pPos[i * 3] = q.p.x; pPos[i * 3 + 1] = q.p.y; pPos[i * 3 + 2] = q.p.z; pCol[i * 3] = q.c.r * f; pCol[i * 3 + 1] = q.c.g * f; pCol[i * 3 + 2] = q.c.b * f;
      } else pPos[i * 3 + 1] = -999;
    }
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
  }

  const arrow = mesh(new THREE.ConeGeometry(0.35, 0.8, 4), glow(C.red, 1.6), 0, -50, 0, scene); arrow.rotation.x = Math.PI;
  let hintKey = null;

  // ---------- floating labels (real buttons, so they work with keyboard too) ----------
  const labelEls = {};
  Object.keys(spots).filter((k) => labels[k]).forEach((k) => {
    const b = document.createElement('button'); b.className = 'vlabel'; b.type = 'button'; b.textContent = labels[k];
    b.onclick = () => onSelect(k); labelsEl.appendChild(b); labelEls[k] = b;
  });
  const labelY = { info: 10.3, wall: 4.6, join: 5.4, family: 4.6, mission: 4.4, admin: 3.2 };

  // ---------- camera ----------
  const portrait = innerHeight > innerWidth * 1.2;
  const OVER = { az: 0, dist: portrait ? 54 : 34, h: portrait ? 24 : 15, look: new THREE.Vector3(0, portrait ? 3.5 : 2.6, 0) };
  const target = { az: 0, dist: OVER.dist, h: OVER.h, look: OVER.look.clone() };
  const cur = { az: -2.4, dist: 90, h: 60, look: new THREE.Vector3(0, 6, 0) };
  const inset = { x: 0, y: 0 }, insetCur = { x: 0, y: 0 };
  // user controls on top of the framing: zoom factor, tilt, and orbit offset (when a building is in focus)
  const ctl = { zoom: 1, zoomT: 1, tilt: 0, tiltT: 0, azOff: 0, azOffT: 0, vel: 0 };
  let focusKey = null, lastInteract = -1e9, overAz = 0;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const zoomRange = () => (focusKey ? [0.55, 1.5] : [0.5, 1.6]);
  function resetView() { ctl.zoomT = 1; ctl.tiltT = 0; ctl.azOffT = 0; ctl.vel = 0; }
  function focus(key) {
    focusKey = key || null; resetView();
    if (!key) { Object.assign(target, { az: overAz, dist: OVER.dist, h: OVER.h }); target.look.copy(OVER.look); }
    else {
      const s = spots[key] || { az: null, dist: OVER.dist, h: OVER.h, look: OVER.look };
      target.az = s.az == null ? overAz : s.az; target.dist = s.dist; target.h = s.h; target.look.copy(s.look);
      if (s.az != null) overAz = s.az * 0.4;
      bounce(key);
    }
    labelsEl.classList.toggle('hide', !!key);
  }
  function rotateBy(da) {
    if (focusKey) ctl.azOffT = clamp(ctl.azOffT + da, -1.2, 1.2);
    else { overAz += da; target.az = overAz; }
  }
  function zoomBy(f) { const [a, b] = zoomRange(); ctl.zoomT = clamp(ctl.zoomT * f, a, b); lastInteract = performance.now(); }

  // ---------- input: drag = orbit + tilt, pinch/wheel = zoom, tap = select, double-tap = reset ----------
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  const castAt = (e, objs) => {
    const r = canvas.getBoundingClientRect();
    v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v2, cam);
    return ray.intersectObjects(objs, true)[0];
  };
  const spotGroups = Object.values(spots).map((s) => s.group);
  const pick = (e) => { const h = castAt(e, spotGroups); return h ? h.object.userData.spot : null; };
  const pointers = new Map();
  let drag = null, pinch0 = null, lastTap = 0, hover = null;
  canvas.addEventListener('pointerdown', (e) => {
    try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, ts: e.timeStamp, moved: false };
    else if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: ctl.zoomT }; if (drag) drag.moved = true; }
    ctl.vel = 0; lastInteract = performance.now(); canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2 && pinch0) {
      const [a, b] = [...pointers.values()]; const [lo, hi] = zoomRange();
      ctl.zoomT = clamp(pinch0.z * pinch0.d / (Math.hypot(a.x - b.x, a.y - b.y) || 1), lo, hi); lastInteract = performance.now(); return;
    }
    if (drag && pointers.size === 1) {
      const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly, dts = Math.max(8, e.timeStamp - drag.ts);
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 7) drag.moved = true;
      if (drag.moved && introDone && !drawAnim) {
        rotateBy(-dx * 0.0065);
        ctl.tiltT = clamp(ctl.tiltT + dy * 0.0028, -0.22, 0.6);
        ctl.vel = clamp(ctl.vel * 0.5 + ((-dx * 0.0065) / (dts / 1000)) * 0.5, -5, 5);
      }
      drag.lx = e.clientX; drag.ly = e.clientY; drag.ts = e.timeStamp; lastInteract = performance.now();
      return;
    }
    if (e.pointerType === 'mouse') { hover = pick(e); canvas.style.cursor = hover ? 'pointer' : 'grab'; }
  });
  const endPointer = (e) => {
    const tap = drag && !drag.moved && pointers.size === 1 && e.type === 'pointerup';
    pointers.delete(e.pointerId); if (pointers.size < 2) pinch0 = null;
    if (pointers.size === 0) { if (drag && !drag.moved) ctl.vel = 0; drag = null; canvas.style.cursor = hover ? 'pointer' : 'grab'; }
    if (tap && introDone && !drawAnim) {
      const now = performance.now();
      if (now - lastTap < 320) { resetView(); lastTap = 0; return; }
      lastTap = now; handleTap(e);
    }
  };
  canvas.addEventListener('pointerup', endPointer); canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  addEventListener('keydown', (e) => {
    const t = document.activeElement && document.activeElement.tagName;
    if (/INPUT|SELECT|TEXTAREA/.test(t || '') || !introDone || drawAnim) return;
    if (e.key === 'ArrowLeft') rotateBy(0.25); else if (e.key === 'ArrowRight') rotateBy(-0.25);
    else if (e.key === 'ArrowUp') ctl.tiltT = clamp(ctl.tiltT + 0.08, -0.22, 0.6); else if (e.key === 'ArrowDown') ctl.tiltT = clamp(ctl.tiltT - 0.08, -0.22, 0.6);
    else if (e.key === '+' || e.key === '=') zoomBy(0.85); else if (e.key === '-' || e.key === '_') zoomBy(1.18);
    else return;
    lastInteract = performance.now();
  });
  function handleTap(e) {
    const s = pick(e);
    if (s) { onSelect(s); emit(spots[s].look.clone().add(new THREE.Vector3(0, 1.2, 0)), 26, { speed: 3, colors: [0xffd36b, 0xffffff, 0xff7ad9] }); return; }
    const h = castAt(e, [...pines, island]);
    if (h && h.object.userData.pineRoot) { // shake the snow off a pine
      const p = h.object.userData.pineRoot; p.userData.wob = performance.now();
      emit(p.position.clone().add(new THREE.Vector3(0, 2.2 * p.scale.y, 0)), 40, { speed: 2.2, up: 1, colors: [0xffffff, 0xcfe2ff], gravity: -5, k: 1.3 });
      return;
    }
    if (h) emit(h.point.clone().add(new THREE.Vector3(0, 0.1, 0)), 22, { speed: 2, up: 2.5, colors: [0xffffff, 0xdfeaff], gravity: -6, k: 1.2 });
    onSelect(null);
  }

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

  // ---------- post-processing: bloom makes every light glow ----------
  let composer = null;
  try {
    const base = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/postprocessing/';
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all(
      ['EffectComposer', 'RenderPass', 'UnrealBloomPass', 'OutputPass'].map((n) => import(base + n + '.js')));
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, cam));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), small ? 0.6 : 0.7, 0.45, 1.05));
    composer.addPass(new OutputPass());
  } catch (e) { console.warn('bloom unavailable', e); composer = null; }

  const size = () => {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    if (composer) { composer.setPixelRatio(Math.min(devicePixelRatio, small ? 1 : 1.5)); composer.setSize(w, h); }
  };
  size(); addEventListener('resize', size);
  let last = performance.now();
  let running = true; document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running) { last = performance.now(); requestAnimationFrame(loop); } });

  // If the device struggles, drop the bloom so the village stays smooth.
  const perf = { t0: 0, frames: 0, checked: false };
  const tmp = new THREE.Vector3(), tmpCol = new THREE.Color();
  let drawAnim = null, flash = 0;

  function loop(now) {
    if (!running) return;
    requestAnimationFrame(loop);
    now = now || performance.now();
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;

    if (introDone && composer && !perf.checked && !document.hidden) {
      if (!perf.t0) perf.t0 = now; perf.frames++;
      if (now - perf.t0 > 2500) { perf.checked = true; if (perf.frames / ((now - perf.t0) / 1000) < 30) { composer = null; renderer.setPixelRatio(1); size(); console.info('Bloom off for speed'); } }
    }

    // intro build
    if (introT0 != null && !introDone) {
      const it = (now - introT0) / 1000;
      const ip = clamp01(it / 1.1);
      island.visible = true; island.scale.setScalar(Math.max(0.001, easeOutBack(ip))); island.rotation.y = (1 - ip) * -2.2;
      builders.slice(1).forEach((o, i) => {
        const p = clamp01((it - 0.55 - i * 0.08) / 0.8);
        if (p >= 1 && !o.userData.landed) { o.userData.landed = true; emit(new THREE.Vector3(o.position.x, 0.2, o.position.z), 10, { speed: 2.5, up: 1, colors: [0xffffff], k: 1 }); }
        o.visible = p > 0; if (o.userData.baseY == null) o.userData.baseY = o.position.y;
        o.position.y = o.userData.baseY + (1 - easeOutBounce(p)) * 9; o.scale.setScalar(Math.max(0.001, 0.4 + 0.6 * p) * (o.userData.s0 || 1));
      });
      const cp = easeInOut(clamp01(it / 3.4));
      cur.az = -2.4 + (overAz + 2.4) * cp; cur.dist = 90 + (OVER.dist - 90) * cp; cur.h = 60 + (OVER.h - 60) * cp;
      cur.look.set(0, 6 + (OVER.look.y - 6) * cp, 0);
      if (it > 3.4 + builders.length * 0.08) introDone = true;
    } else if (introDone) {
      if (!drag && Math.abs(ctl.vel) > 0.01) { rotateBy(ctl.vel * dt); ctl.vel *= Math.pow(0.05, dt); }
      if (!focusKey && !drawAnim && now - lastInteract > 6000 && !reduce) { overAz += dt * 0.04; target.az = overAz; }
      const k = 1 - Math.pow(0.0025, dt);
      cur.az += wrap(target.az - cur.az) * k; cur.dist += (target.dist - cur.dist) * k; cur.h += (target.h - cur.h) * k; cur.look.lerp(target.look, k);
      const kc = 1 - Math.pow(0.002, dt);
      ctl.zoom += (ctl.zoomT - ctl.zoom) * kc; ctl.tilt += (ctl.tiltT - ctl.tilt) * kc; ctl.azOff += (ctl.azOffT - ctl.azOff) * kc;
    }
    const az = cur.az + ctl.azOff, dist = cur.dist * ctl.zoom, h = Math.max(1.2, cur.h * ctl.zoom + ctl.tilt * dist);
    cam.position.set(cur.look.x + Math.sin(az) * dist, cur.look.y + h, cur.look.z + Math.cos(az) * dist);
    cam.lookAt(cur.look);
    const ki = 1 - Math.pow(0.003, dt);
    insetCur.x += (inset.x - insetCur.x) * ki; insetCur.y += (inset.y - insetCur.y) * ki;
    const W = canvas.clientWidth, H = canvas.clientHeight;
    cam.setViewOffset(W, H, insetCur.x / 2, insetCur.y / 2, W, H); // shifts the picture without moving the camera

    // life
    aurora.uniforms.t.value = t;
    starSets[1].material.opacity = 0.55 + 0.45 * Math.sin(t * 1.7);
    starSets[0].material.opacity = 0.75 + 0.25 * Math.sin(t * 1.1 + 2);
    glitter.forEach((g, i) => { g.material.opacity = Math.max(0, Math.sin(t * 2.3 + i * 2.1)); });
    const pd = tree.userData.parol; pd.rotation.y = Math.sin(t * 0.6) * 0.5; pd.position.y = 8.5 + Math.sin(t * 1.3) * 0.08;
    parolLight.intensity = 30 + Math.sin(t * 3) * 4 + flash * 120; flash = Math.max(0, flash - dt * 1.5);
    tree.userData.orn.forEach((o, i) => { o.material = Math.sin(t * 2.2 + i * 1.3) > -0.3 ? o.userData.base : o.userData.dim; });
    tree.userData.garland.forEach((o, i) => o.scale.setScalar(0.7 + 0.5 * (0.5 + 0.5 * Math.sin(t * 5 - i * 0.45))));
    warmLights.forEach((L, i) => { L.intensity = (i === 3 ? 5 : 8) * (0.9 + 0.1 * Math.sin(t * 9 + i * 3) * Math.sin(t * 5.3 + i)); });
    treeGlow.intensity = 10 + Math.sin(t * 2) * 2;
    for (let i = 0; i < rimN; i++) { const w = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.6 + i * 1.7)); tmpCol.copy(rimBase[i]).multiplyScalar(0.6 + w * 2.6); rim.setColorAt(i, tmpCol); }
    rim.instanceColor.needsUpdate = true;
    const post = spots.join.group.userData.float; post.position.y = 4.4 + Math.sin(t * 1.6) * 0.18; post.rotation.y = Math.sin(t * 0.9) * 0.6;
    const mg = spots.mission.group.userData.float; mg.position.y = 3.4 + Math.sin(t * 1.4 + 1) * 0.16; mg.rotation.y = t * 0.8;
    const hu = spots.family.group.userData;
    hu.bulbs.forEach((b, i) => { b.material = Math.sin(t * 4 + i * 1.7) > 0 ? b.userData.on : b.userData.off; });
    if (!reduce) hu.smoke.forEach((m, i) => { const u = (t * 0.25 + i / 4) % 1; m.position.set(1 + u * 0.9, 4 + u * 2.6, -0.5 - u * 0.3); m.scale.setScalar(0.5 + u * 1.6); m.material.opacity = (1 - u) * 0.55; });
    snowman.rotation.y = -0.3 + Math.sin(t * 0.7) * 0.12;
    pines.forEach((p) => { const w0 = p.userData.wob; if (w0) { const u = (now - w0) / 1000; p.rotation.z = Math.sin(u * 20) * Math.exp(-u * 4) * 0.12; if (u > 1.5) { p.userData.wob = 0; p.rotation.z = 0; } } });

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
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i], u = clamp01((now - p.t0) / 500); p.obj.scale.setScalar(Math.max(0.001, easeOutBack(u))); if (u >= 1) pops.splice(i, 1); }
    if (hintKey && introDone && !focusKey && !drawAnim) { const s = spots[hintKey]; arrow.position.set(s.look.x, labelY[hintKey] + 0.9 + Math.abs(Math.sin(t * 3)) * 0.5, s.look.z); arrow.rotation.y = t * 2; }
    else arrow.position.y = -50;
    if (drawAnim) stepDraw(now);
    stepParticles(dt);
    if (!reduce) {
      const a = snow.geometry.attributes.position.array;
      for (let i = 0; i < SN; i++) { const j = i * 3; a[j + 1] -= dt * (0.9 + (i % 5) * 0.22); a[j] += Math.sin(t + i) * dt * 0.25; if (a[j + 1] < -2) a[j + 1] = 26; }
      snow.geometry.attributes.position.needsUpdate = true;
    }
    if (introT0 != null) {
      Object.entries(labelEls).forEach(([k, el]) => {
        const s = spots[k]; tmp.set(s.look.x, labelY[k], s.look.z).project(cam);
        el.style.transform = `translate(-50%,-100%) translate(${((tmp.x + 1) / 2) * W}px, ${((1 - tmp.y) / 2) * H}px)`;
        el.style.opacity = tmp.z < 1 && Math.abs(tmp.x) < 1.1 ? 1 : 0;
        el.classList.toggle('hot', hover === k || hintKey === k);
      });
    }
    if (composer) composer.render(); else renderer.render(scene, cam);
  }

  // ---------- the draw show ----------
  // Lanterns (one per person) lift off, swirl around the parol, settle into ONE ring
  // and gold beams close the loop. The ring order is random decoration:
  // it never shows the real pairs, so it's safe to run in front of everyone.
  const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3();
  function playDraw(caption = () => {}) {
    return new Promise((resolve) => {
      const L = lanternGroup.children.slice();
      if (reduce || L.length < 2) { caption(''); resolve(); return; }
      const n = L.length, perm = [...Array(n).keys()].sort(() => Math.random() - 0.5);
      const inv = []; perm.forEach((k, i) => { inv[k] = i; });
      const line = new THREE.Group(), beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd36b).multiplyScalar(2.5), transparent: true }), beamGeo = new THREE.BoxGeometry(0.16, 0.16, 1);
      for (let k = 0; k < n; k++) { const b = new THREE.Mesh(beamGeo, beamMat); b.visible = false; line.add(b); }
      line.userData = { beamMat, beamGeo }; scene.add(line);
      resetView();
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
        D.L.forEach((o, i) => { o.position.copy(D.home[i]); o.rotation.y = 0; o.scale.setScalar(1); });
        scene.remove(D.line); D.line.userData.beamGeo.dispose(); D.line.userData.beamMat.dispose();
        target.az = D.saved.az; target.dist = D.saved.dist; target.h = D.saved.h; target.look.copy(D.saved.look);
        bounce('mission'); emit(spots.mission.look.clone().add(new THREE.Vector3(0, 2, 0)), 60, { speed: 4 });
        drawAnim = null; D.resolve(); return;
      }
    }
    const ring = (k, out) => { const a = (k / D.n) * Math.PI * 2 + s * 0.4; return out.set(Math.cos(a) * 7, 9.2 + Math.sin(a * 3 + s * 2) * 0.15, Math.sin(a) * 7); };
    D.L.forEach((o, i) => {
      const hm = D.home[i], ob = D.orbit[i];
      const lifted = tA.set(hm.x, hm.y + 6, hm.z);
      const orb = tB.set(Math.cos(ob.a + ob.w * s) * ob.r, ob.h + Math.sin(s * 2 + i) * 0.6, Math.sin(ob.a + ob.w * s) * ob.r);
      const rg = ring(D.perm[i], tC);
      if (stage === 0) o.position.lerpVectors(hm, lifted, easeInOut(clamp01((s - i * 0.03) / 1)));
      else if (stage === 1) o.position.lerpVectors(lifted, orb, easeInOut(clamp01((s - 1.2) / 0.9)));
      else if (stage === 2) o.position.lerpVectors(orb, rg, easeInOut(clamp01((s - 4.4) / 1.2)));
      else { const u = easeInOut(clamp01((s - 7.6 - i * 0.04) / 1.3)); o.position.lerpVectors(rg, hm, u); o.position.y += Math.sin(u * Math.PI) * 3; }
      o.rotation.y = s * 3;
      const big = stage < 3 ? clamp01(s / 0.8) : 1 - clamp01((s - 8.4) / 0.9);
      o.scale.setScalar(1 + big * 1.4);
      if (stage === 1 && Math.random() < 0.15) emit(o.position.clone().add(new THREE.Vector3(0, 1.4 * o.scale.y, 0)), 1, { speed: 0.3, up: 0.2, gravity: -1, life: [0.4, 0.8] });
    });
    const grow = stage === 2 ? clamp01((s - 5.6) / 1.3) * D.n : stage === 3 ? D.n : 0;
    const lift = new THREE.Vector3(0, 1.25 * D.L[0].scale.y, 0);
    D.line.children.forEach((b, k) => {
      const a = D.L[D.inv[k]].position.clone().add(lift), c = D.L[D.inv[(k + 1) % D.n]].position.clone().add(lift);
      const part = clamp01(grow - k); b.visible = part > 0;
      if (!b.visible) return;
      c.lerpVectors(a, c, part);
      b.position.lerpVectors(a, c, 0.5); b.lookAt(c); b.scale.z = Math.max(0.001, a.distanceTo(c));
    });
    if (stage === 2 && s > 7 && !D.flashed) { D.flashed = true; flash = 1; emit(new THREE.Vector3(0, 9, 0), 160, { speed: 9, up: 2, colors: [0xffd36b, 0xffffff, 0xff3346, 0x7dffb2] }); }
    if (stage === 3) D.line.userData.beamMat.opacity = 1 - clamp01((s - 7.6) / 0.6);
  }

  // ---------- 3D icons for the dock, rendered from the same models ----------
  function renderIcons() {
    const out = {}, S = 192;
    const r2 = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r2.setSize(S, S); r2.setPixelRatio(1); r2.outputColorSpace = THREE.SRGBColorSpace; r2.setClearColor(0x000000, 0);
    r2.toneMapping = THREE.ACESFilmicToneMapping; r2.toneMappingExposure = 1.2;
    const builds = { join: makePost, wall: makeBoard, family: makeHouse, mission: makeIgloo, info: makeTree, admin: makeSnowman };
    for (const [k, fn] of Object.entries(builds)) {
      const sc = new THREE.Scene();
      sc.add(new THREE.HemisphereLight(0xe6ecff, 0x5a6494, 2.4));
      const d = new THREE.DirectionalLight(0xffffff, 2.4); d.position.set(4, 8, 6); sc.add(d);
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
    focus, setWall, setMembers, setGifts, playDraw, bounce, resetView,
    setZoom(z) { ctl.zoomT = z; }, // >1 = further away (used by the walkthrough)
    setInset(x, y) { inset.x = x; inset.y = y; },
    hint(k) { hintKey = k; },
    // where a building is on screen right now (for DOM animations that fly into the scene)
    screenPos(key) {
      const s = spots[key]; tmp.set(s.look.x, key === 'wall' ? 2.2 : s.look.y, s.look.z).project(cam);
      return { x: ((tmp.x + 1) / 2) * canvas.clientWidth, y: ((1 - tmp.y) / 2) * canvas.clientHeight };
    },
    // gold sparkles + bounce on a building (used when a wishlist lands on the board)
    celebrate(key) {
      bounce(key); flash = 0.6;
      emit(spots[key].look.clone().add(new THREE.Vector3(0, 0.6, 0)), 140, { speed: 6, up: 3, colors: [0xffd36b, 0xffffff, 0xff3346, 0x7dffb2, 0x6fb8ff] });
    },
  };
}
