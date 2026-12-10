// Shared helpers for Codename: Santa
export const SUPABASE_URL = 'https://nzofwitrjcvlkrnbprfm.supabase.co';
// Public "anon" key: safe to ship in the browser. Every function checks a PIN.
export const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im56b2Z3aXRyamN2bGtybmJwcmZtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5MTUyNjgsImV4cCI6MjExMjQ5MTI2OH0.G7DRP0S9omR7Paj52SJ4zmcMiRz5BZF2DWEUFHsnvrE';

export async function rpc(fn, args = {}) {
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: ANON_KEY, Authorization: 'Bearer ' + ANON_KEY },
      body: JSON.stringify(args),
    });
  } catch (e) {
    throw new Error('No internet connection. Please try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error((data && (data.message || data.hint)) || 'Something went wrong. Please try again.');
  if (data && data.error) throw new Error(data.error);
  return data;
}

export const session = {
  get() { try { return JSON.parse(localStorage.getItem('cs_session')); } catch { return null; } },
  set(s) { localStorage.setItem('cs_session', JSON.stringify(s)); },
  clear() { localStorage.removeItem('cs_session'); },
};

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const peso = (n) => '₱' + Number(n).toLocaleString('en-PH');
export const fmtDate = (iso) => new Date(iso).toLocaleString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];

export function toast(msg, type = 'ok') {
  let box = $('#toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => t.classList.add('out'), 3200);
  setTimeout(() => t.remove(), 3700);
}

export function countdown(el, iso, doneText = "It's reveal night! 🎄") {
  const target = new Date(iso).getTime();
  const unit = (n, l) => `<div class="cd-unit"><b>${String(n).padStart(2, '0')}</b><span>${l}</span></div>`;
  const tick = () => {
    let s = Math.max(0, Math.floor((target - Date.now()) / 1000));
    if (s === 0) { el.innerHTML = `<div class="cd-done">${doneText}</div>`; return; }
    const d = Math.floor(s / 86400); s %= 86400;
    const h = Math.floor(s / 3600); s %= 3600;
    const m = Math.floor(s / 60); s %= 60;
    el.innerHTML = unit(d, 'days') + unit(h, 'hrs') + unit(m, 'min') + unit(s, 'sec');
  };
  tick();
  return setInterval(tick, 1000);
}

export function nav(active) {
  const links = [
    ['index.html', '🏠', 'Home'],
    ['join.html', '📝', 'Join'],
    ['wall.html', '🎁', 'Wall'],
    ['mission.html', '🕵️', 'My Mission'],
  ];
  const h = document.createElement('nav');
  h.className = 'topnav';
  h.innerHTML = `<a class="brand" href="index.html">🎅 <span>Codename: Santa</span></a>
    <div class="links">${links.map(([href, ic, label]) =>
      `<a href="${href}" class="${active === href ? 'on' : ''}"><span class="ic">${ic}</span><span class="lb">${label}</span></a>`).join('')}</div>`;
  document.body.prepend(h);
}

// Gentle snowfall background for all phone pages
export function snow() {
  const c = document.createElement('canvas');
  c.id = 'snow';
  document.body.prepend(c);
  const ctx = c.getContext('2d');
  let W, H, flakes;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const init = () => {
    W = c.width = innerWidth; H = c.height = innerHeight;
    const n = Math.min(140, Math.floor(W * H / 9000));
    flakes = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 2.2 + 0.6, s: Math.random() * 0.6 + 0.25, w: Math.random() * Math.PI * 2 }));
  };
  init(); addEventListener('resize', init);
  const loop = () => {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (const f of flakes) {
      f.y += f.s; f.w += 0.01; f.x += Math.sin(f.w) * 0.35;
      if (f.y > H + 4) { f.y = -4; f.x = Math.random() * W; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill();
    }
    if (!reduce) requestAnimationFrame(loop);
  };
  loop();
}

// Editable wishlist widget used on Join, Mission and Admin pages
export function wishEditor(container, initial = []) {
  const MAX = 7, MIN = 3;
  const rows = initial.length ? initial.map((w) => ({ ...w })) : [{}, {}, {}];
  while (rows.length < MIN) rows.push({});
  const render = () => {
    container.innerHTML = rows.map((w, i) => `
      <div class="wish-row">
        <span class="wish-num">${i + 1}</span>
        <div class="wish-fields">
          <input class="w-text" maxlength="120" placeholder="${['e.g. Pink tumbler', 'e.g. Healthy sa body', 'e.g. Wireless earbuds', 'Another wish', 'Another wish', 'Another wish', 'Another wish'][i]}" value="${esc(w.text || '')}">
          <input class="w-link" maxlength="500" placeholder="Product link (optional)" value="${esc(w.link || '')}">
        </div>
        ${rows.length > MIN ? `<button type="button" class="icon-btn w-del" data-i="${i}" title="Remove">✕</button>` : ''}
      </div>`).join('') +
      (rows.length < MAX ? `<button type="button" class="btn ghost small w-add">+ Add another wish</button>` : '');
    container.querySelectorAll('.w-del').forEach((b) => b.onclick = () => { sync(); rows.splice(+b.dataset.i, 1); render(); });
    const add = container.querySelector('.w-add');
    if (add) add.onclick = () => { sync(); rows.push({}); render(); container.querySelectorAll('.w-text')[rows.length - 1].focus(); };
  };
  const sync = () => {
    container.querySelectorAll('.wish-row').forEach((r, i) => {
      rows[i] = { text: r.querySelector('.w-text').value, link: r.querySelector('.w-link').value };
    });
  };
  render();
  return {
    value() { sync(); return rows.map((w) => ({ text: (w.text || '').trim(), link: (w.link || '').trim() })).filter((w) => w.text); },
  };
}
