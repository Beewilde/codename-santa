// Lone snowy house, shared 3D background (three.js). Tap the house for a sparkle burst.
import * as THREE from 'three';
const VIEWS = {
  home: [[0, 4.5, 14], [0, 2.2, 0]],
  join: [[1.2, 2.6, 8.6], [0, 1.8, 0]],
  wall: [[-1, 2.4, 9.5], [-2, 1.6, 3]],
};
export function houseScene(mode = 'home', { intro = false } = {}) {
  const small = innerWidth < 700, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const c = document.createElement('canvas'); c.id = 'scene'; document.body.prepend(c);
  document.body.classList.add('has-scene');
  const r = new THREE.WebGLRenderer({ canvas: c, antialias: !small });
  r.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  const s = new THREE.Scene(); s.background = new THREE.Color(0x0b1626); s.fog = new THREE.Fog(0x0b1626, 22, 70);
  const cam = new THREE.PerspectiveCamera(small ? 62 : 50, 1, 0.1, 300);
  const M = (col, em) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.9, flatShading: true, emissive: em || 0, emissiveIntensity: em ? 1 : 0 });
  const add = (g, m, x, y, z, p = s) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
  s.add(new THREE.HemisphereLight(0x7f9fe0, 0x24385a, 1.0));
  const moonL = new THREE.DirectionalLight(0xbcd2ff, 0.9); moonL.position.set(-8, 12, 6); s.add(moonL);
  // snowy land
  const g = add(new THREE.CircleGeometry(80, 48), M(0xeaf3ff), 0, 0, 0); g.rotation.x = -Math.PI / 2;
  [[-14, -10, 6], [12, -14, 7], [0, -24, 12], [-26, 2, 8], [24, 0, 8]].forEach(([x, z, k]) => { const h = add(new THREE.SphereGeometry(1, 18, 12), M(0xf4f9ff), x, 0, z); h.scale.set(k * 1.6, k * 0.35, k); });
  // house
  const H = new THREE.Group(); s.add(H);
  add(new THREE.BoxGeometry(4, 2.6, 3.2), M(0xb5533c), 0, 1.3, 0, H);
  add(new THREE.BoxGeometry(4.5, 0.18, 3.7), M(0x4a2f22), 0, 2.62, 0, H);
  const roof = add(new THREE.ConeGeometry(1, 1.9, 4), M(0xffffff), 0, 3.6, 0, H); roof.rotation.y = Math.PI / 4; roof.scale.set(3.3, 1, 2.65);
  add(new THREE.BoxGeometry(0.6, 1.3, 0.6), M(0x7a3b2c), 1.25, 3.5, -0.4, H);
  add(new THREE.BoxGeometry(0.72, 0.14, 0.72), M(0xffffff), 1.25, 4.2, -0.4, H);
  add(new THREE.BoxGeometry(2.8, 0.2, 1.3), M(0xf4f8ff), 0, 0.1, 2.3, H);
  const glow = M(0xffc65a, 0xffb02e);
  [[-1.3, 1.5], [1.3, 1.5]].forEach(([x, y]) => { add(new THREE.BoxGeometry(0.9, 0.9, 0.08), glow, x, y, 1.62, H); add(new THREE.BoxGeometry(1.05, 0.08, 0.1), M(0xffffff), x, y + 0.5, 1.62, H); });
  add(new THREE.BoxGeometry(0.85, 1.5, 0.08), M(0xff9a3c, 0xff7a1a), 0, 0.85, 1.62, H);
  const wreath = add(new THREE.TorusGeometry(0.2, 0.07, 8, 16), M(0x2fb380), 0, 1.35, 1.7, H);
  const warm = new THREE.PointLight(0xffb347, 2.4, 16); warm.position.set(0, 1.6, 3.4); s.add(warm);
  const warm2 = new THREE.PointLight(0xffb347, 1.2, 10); warm2.position.set(0, 3, 2); s.add(warm2);
  const bulbs = []; const cols = [0xff4d5a, 0xffd23f, 0x4dd6a0, 0x66b8ff];
  for (let i = 0; i < 18; i++) { const b = add(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: cols[i % 4] }), -2.1 + i * 0.247, 2.5, 1.9, H); bulbs.push(b); }
  // trees, one lit
  const tree = (x, z, k, lit) => { const T = new THREE.Group(); T.position.set(x, 0, z); T.scale.setScalar(k); s.add(T);
    add(new THREE.CylinderGeometry(0.15, 0.2, 0.6, 6), M(0x5a3a26), 0, 0.3, 0, T);
    [[1.1, 1.5, 0.9], [0.85, 1.3, 1.8], [0.6, 1.1, 2.6]].forEach(([rad, h, y], i) => { add(new THREE.ConeGeometry(rad, h, 7), M(0x1f6b4f), 0, y, 0, T); add(new THREE.ConeGeometry(rad * 0.8, h * 0.55, 7), M(0xffffff), 0, y + h * 0.22, 0, T); });
    if (lit) { add(new THREE.OctahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: 0xffd23f }), 0, 3.4, 0, T);
      for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 0.9 + (i / 16) * 2, rr = 1.05 - (y - 0.9) * 0.34; bulbs.push(add(new THREE.SphereGeometry(0.06, 6, 5), new THREE.MeshBasicMaterial({ color: cols[i % 4] }), Math.cos(a) * rr, y, Math.sin(a) * rr, T)); } } };
  tree(-5.5, 1, 1.4, true); tree(-7.5, -3, 1.8); tree(6, 0, 1.5); tree(8, -4, 2); tree(3.5, -7, 1.7); tree(-3.5, -8, 2);
  // snowman
  const SM = new THREE.Group(); SM.position.set(4, 0, 4.6); s.add(SM);
  [[0.7, 0.7], [0.5, 1.7], [0.35, 2.4]].forEach(([rad, y]) => add(new THREE.SphereGeometry(rad, 12, 10), M(0xffffff), 0, y, 0, SM));
  add(new THREE.ConeGeometry(0.06, 0.4, 6), M(0xff8a1f), 0, 2.4, 0.38, SM).rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.25, 0.3, 0.35, 8), M(0x222), 0, 2.85, 0, SM);
  // signboard (the wall)
  const SB = new THREE.Group(); SB.position.set(-3.2, 0, 4.6); SB.rotation.y = 0.3; s.add(SB);
  [-0.9, 0.9].forEach((x) => add(new THREE.CylinderGeometry(0.07, 0.07, 1.7, 6), M(0x5a3a26), x, 0.85, 0, SB));
  add(new THREE.BoxGeometry(2.3, 1.1, 0.1), M(0x8a5a36), 0, 1.35, 0, SB);
  add(new THREE.BoxGeometry(2.4, 0.12, 0.2), M(0xffffff), 0, 1.95, 0, SB);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const x2 = cv.getContext('2d');
  x2.fillStyle = '#f5e6c8'; x2.font = 'bold 44px serif'; x2.textAlign = 'center'; x2.fillText('WISH', 128, 52); x2.fillText('WALL', 128, 100);
  add(new THREE.PlaneGeometry(2, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true }), 0, 1.35, 0.07, SB);
  // sky: stars, moon, snow, chimney smoke
  const pts = (n, fn, size, col, fog) => { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) fn(a, i * 3); const gm = new THREE.BufferGeometry(); gm.setAttribute('position', new THREE.BufferAttribute(a, 3)); const p = new THREE.Points(gm, new THREE.PointsMaterial({ color: col, size, sizeAttenuation: size < 1 ? false : true, fog })); s.add(p); return p; };
  pts(small ? 150 : 320, (a, i) => { const t = Math.random() * 6.28, u = 0.15 + Math.random() * 0.85, R = 120; a[i] = Math.cos(t) * R * (1 - u * 0.2); a[i + 1] = u * R * 0.8; a[i + 2] = Math.sin(t) * R * (1 - u * 0.2) - 20; }, 2, 0xffffff, false).material.sizeAttenuation = false;
  add(new THREE.SphereGeometry(5, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff3c9, fog: false }), -40, 38, -90);
  const N = small ? 500 : 1100;
  const snow = pts(N, (a, i) => { a[i] = (Math.random() - 0.5) * 50; a[i + 1] = Math.random() * 22; a[i + 2] = (Math.random() - 0.5) * 40; }, 0.09, 0xffffff, true);
  const smoke = []; for (let i = 0; i < 5; i++) { const m = add(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshBasicMaterial({ color: 0xdfe8f5, transparent: true, opacity: 0 }), 1.25, 4.3, -0.4); smoke.push(m); }
  // camera state
  let view = VIEWS[mode], pos = new THREE.Vector3(...view[0]), look = new THREE.Vector3(...view[1]);
  let curP = intro && !reduce ? new THREE.Vector3(0, 24, 38) : pos.clone(), curL = look.clone();
  if (intro && !reduce) curL.set(0, 6, 0);
  const px = { x: 0, y: 0 }; let boost = 0, run = true;
  const size = () => { r.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
  size(); addEventListener('resize', size);
  addEventListener('pointermove', (e) => { px.x = e.clientX / innerWidth - 0.5; px.y = e.clientY / innerHeight - 0.5; });
  document.addEventListener('visibilitychange', () => { run = !document.hidden; if (run) loop(); });
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  c.addEventListener('pointerdown', (e) => { v2.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(v2, cam); if (ray.intersectObjects([H, SM, SB], true).length) api.pulse(); });
  const api = {
    go(m) { view = VIEWS[m]; pos.set(...view[0]); look.set(...view[1]); },
    pulse() { boost = 1; navigator.vibrate && navigator.vibrate(30); },
  };
  let t0 = performance.now(), last = t0;
  function loop() {
    if (!run) return; requestAnimationFrame(loop);
    const now = performance.now(), t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
    const k = intro && t < 5 ? 0.02 : 0.05;
    curP.lerp(pos, k); curL.lerp(look, k);
    cam.position.set(curP.x + px.x * 1.6, curP.y - px.y * 0.7, curP.z); cam.lookAt(curL);
    boost = Math.max(0, boost - dt * 1.2);
    warm.intensity = 2.4 + Math.sin(t * 7) * 0.12 + boost * 5; warm2.intensity = 1.2 + boost * 3;
    bulbs.forEach((b, i) => b.scale.setScalar(1 + 0.35 * Math.sin(t * 3 + i) + boost * 0.9));
    wreath.rotation.z = Math.sin(t) * 0.1; SM.rotation.y = Math.sin(t * 0.6) * 0.15; SB.rotation.z = Math.sin(t * 1.3) * 0.008;
    if (!reduce) {
      const a = snow.geometry.attributes.position.array;
      for (let i = 0; i < N; i++) { a[i * 3 + 1] -= dt * (0.8 + (i % 5) * 0.2); a[i * 3] += Math.sin(t + i) * dt * 0.2; if (a[i * 3 + 1] < 0) a[i * 3 + 1] = 22; }
      snow.geometry.attributes.position.needsUpdate = true;
      smoke.forEach((m, i) => { const u = ((t * 0.3 + i / 5) % 1); m.position.set(1.25 + u * 1.2, 4.3 + u * 3, -0.4); m.scale.setScalar(0.6 + u * 1.8); m.material.opacity = (1 - u) * 0.45; });
    }
    r.render(s, cam);
  }
  loop();
  return api;
}
