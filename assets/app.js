// Codename: Santa — one page. The 3D village is the menu; each building opens a panel.
import { rpc, session, toast, esc, peso, fmtDate, countdown, wishEditor, $, $$ } from './api.js';
import { renderAdmin } from './admin-panel.js';
import { startTour, tourSeen, tourOpen } from './tour.js';

const SPOTS = {
  join: { title: 'Join the exchange', label: 'Join', emoji: '📮' },
  wall: { title: 'The Wish Wall', label: 'Wish Wall', emoji: '🪧' },
  family: { title: "Who's joining", label: 'Family', emoji: '🏠' },
  mission: { title: 'My mission', label: 'My mission', emoji: '🔍' },
  info: { title: 'Reveal night', label: 'Countdown', emoji: '⭐' },
  admin: { title: 'Admin', label: null, emoji: '⛄' }, // no dock button: tap the snowman or use #admin
};
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = () => innerWidth >= 900;
let info = null, wall = [], village = null, current = null, cdTimer = null, icons = {};

// ---------- data ----------
async function loadData() {
  [info, wall] = await Promise.all([rpc('public_info'), rpc('wall')]);
  wall.sort(() => Math.random() - 0.5); // never in sign-up order
  return info;
}
const regOpen = () => info && info.phase === 'registration' && new Date(info.reg_close_at) > new Date();
const drawn = () => info && (info.phase === 'drawn' || info.phase === 'reveal');
// Sealed wall: while registration is open nobody has a codename yet, so a new tag can't give away who just joined
const sealed = () => !!info && (info.sealed ?? regOpen());
function syncVillage() {
  if (!village || !info) return;
  village.setWall(sealed() ? [] : wall, sealed() ? info.count : null);
  village.setMembers(info.count);
  village.setGifts(drawn() ? info.bought : 0);
  village.hint(regOpen() && !session.get() ? 'join' : info.phase === 'drawn' ? 'mission' : null);
}

// ---------- short countdown in the corner ----------
function tickShort() {
  if (!info) return;
  let s = Math.max(0, Math.floor((new Date(info.reveal_at) - Date.now()) / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  $('#cdShort').textContent = s === 0 ? "It's tonight!" : d ? `${d}d ${h}h ${m}m` : `${h}h ${m}m ${s % 60}s`;
}

// ---------- routing: one panel at a time, back button closes it ----------
function go(key) {
  if (key === current) return;
  const url = key ? '#' + key : location.pathname + location.search;
  if (key && !current) history.pushState({ p: 1 }, '', url);
  else if (key) history.replaceState({ p: 1 }, '', url);
  else if (history.state && history.state.p) { history.back(); return; }
  else history.replaceState(null, '', url);
  route(key);
}
addEventListener('popstate', () => route(SPOTS[location.hash.slice(1)] ? location.hash.slice(1) : null));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && current) go(null); });

function route(key) {
  current = key;
  clearInterval(cdTimer);
  $$('#dock button').forEach((b) => { b.classList.toggle('on', b.dataset.k === key); b.setAttribute('aria-pressed', b.dataset.k === key); });
  document.body.classList.toggle('sheet-open', !!key);
  document.body.classList.toggle('wide-sheet', key === 'admin');
  const sheet = $('#sheet');
  village && village.focus(key);
  if (!key) { sheet.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true'); village && village.setInset(0, 0); return; }
  $('#sheetTitle').textContent = SPOTS[key].title;
  if (icons[key]) $('#sheetIcon').src = icons[key]; else $('#sheetIcon').removeAttribute('src');
  sheet.classList.add('open'); sheet.setAttribute('aria-hidden', 'false');
  $('#sheetBody').scrollTop = 0;
  RENDER[key]($('#sheetBody'));
  requestAnimationFrame(frameFocus);
  if (!('ontouchstart' in window)) $('#sheetTitle').focus({ preventScroll: true });
}
// Shift the 3D view so the chosen building sits in the space the panel leaves free.
function frameFocus() {
  if (!village || !current) return;
  const sh = $('#sheet');
  if (wide()) return village.setInset(sh.offsetWidth + 16, 0);
  const dock = $('#dock').getBoundingClientRect().top;
  const top = dock - 8 - sh.offsetHeight, free = (56 + top) / 2;
  village.setInset(0, Math.max(0, (innerHeight / 2 - free) * 2));
}
addEventListener('resize', frameFocus);
new ResizeObserver(frameFocus).observe($('#sheet'));

// ---------- panels ----------
const RENDER = {
  info(el) {
    if (!info) return (el.innerHTML = '<p class="lead">Could not load the event details. Check your connection and reopen this panel.</p>');
    const phaseLine = {
      registration: regOpen()
        ? `Registration is open until <b>${fmtDate(info.reg_close_at)}</b>.`
        : 'Registration is closed. The draw happens soon.',
      locked: 'Registration is closed. The draw is coming.',
      drawn: 'The draw is done. Open <b>My mission</b> to see who you are buying for.',
      reveal: "It's reveal night! Gather around the TV and bring your gift.",
    }[info.phase];
    el.innerHTML = `
      <div class="countdown" id="cdBig"></div>
      <p class="lead" style="text-align:center">${fmtDate(info.reveal_at)}</p>
      <div class="box-note gold"><p style="margin:0">${phaseLine}</p>
        <div class="btns">${regOpen() ? '<button class="btn" data-go="join">Join the exchange</button>' : ''}
        ${info.phase === 'drawn' ? '<button class="btn" data-go="mission">Open my mission</button>' : '<button class="btn ghost" data-go="wall">See the Wish Wall</button>'}</div></div>
      <div class="facts">
        <div class="fact"><b>${peso(info.budget_min)} – ${peso(info.budget_max)}</b><span>Gift budget</span></div>
        <div class="fact"><b>${info.count}</b><span>${info.count === 1 ? 'person has' : 'people have'} joined</span></div>
      </div>
      ${info.prize ? `<div class="box-note"><h3>Guess-your-Santa prize</h3><p style="margin:0">${esc(info.prize)}</p></div>` : ''}
      <h3>How it works</h3>
      <ol class="steps">
        <li><b>Join</b> at the post office with your name, a 4-digit PIN and at least 3 wishes.</li>
        <li>Your letter stays <b>sealed</b> until registration closes. Then everyone gets a secret codename at the same moment, so nobody can tell who joined when.</li>
        <li>The <b>Wish Wall</b> only shows codenames. Your wishes are read only by your Santa (and on reveal night).</li>
        <li>After the draw, the <b>igloo</b> shows the codename you're buying for, their wishes, and your own codename.</li>
        <li>Ask your codename questions anonymously, and guess who your Santa is.</li>
        <li>Tag your gift with the <b>codename only</b> and bring it on reveal night.</li>
      </ol>
      <button class="btn ghost block" data-tour>▶ Play the walkthrough</button>
      <p class="foot">Running the exchange? <a href="#admin" data-go="admin">Open admin</a> (or tap the snowman).</p>`;
    cdTimer = countdown($('#cdBig'), info.reveal_at);
  },

  wall(el) {
    if (sealed()) {
      const n = info.count;
      el.innerHTML = `
        <p class="lead">The wall is <b>sealed</b> while people are still joining. On <b>${fmtDate(info.reg_close_at)}</b> everyone gets a secret codename at the same moment, so nobody can tell who joined when.</p>
        <div class="facts"><div class="fact"><b>${n}</b><span>sealed letter${n === 1 ? '' : 's'}</span></div>
          <div class="fact"><b>${peso(info.budget_min)} – ${peso(info.budget_max)}</b><span>Gift budget</span></div></div>
        <div class="tags">${n ? Array.from({ length: Math.min(n, 40) }, (_, i) => `<div class="tag sealed" style="--r:${(Math.random() * 6 - 3).toFixed(1)}deg;--d:${Math.min(i, 14) * 60}ms">Sealed letter<small>Opens when registration closes</small></div>`).join('')
          : `<div class="box-note" style="grid-column:1/-1">No letters yet. ${regOpen() ? '<button class="btn small" data-go="join">Be the first to join</button>' : ''}</div>`}</div>
        <p class="foot">Only codenames ever go on this wall. Wishes are read only by your Santa, and by everyone on reveal night.</p>`;
      return;
    }
    const quips = ['Locked. The wishes stay hidden until reveal night.', 'No peeking!', 'Mystery wishlist. Who could it be?', 'Start guessing whose tag this is.'];
    const colors = ['#fff9ec', '#ffe9ec', '#e9f3ff', '#eefcf2'];
    el.innerHTML = `
      <p class="lead">Everyone's tag hangs here under a secret codename. Open <b>My mission</b> to see which one is yours, and keep it to yourself.</p>
      <div class="facts"><div class="fact"><b>${wall.length}</b><span>tag${wall.length === 1 ? '' : 's'} on the wall</span></div>
        <div class="fact"><b>${info ? `${peso(info.budget_min)} – ${peso(info.budget_max)}` : '—'}</b><span>Gift budget</span></div></div>
      <div class="tags">${wall.length ? wall.map((w, i) => `<button class="tag" style="--r:${(Math.random() * 6 - 3).toFixed(1)}deg;--d:${Math.min(i, 14) * 60}ms;--c:${colors[i % 4]}">${esc(w.codename)}<small>Wishes hidden</small></button>`).join('')
        : `<div class="box-note" style="grid-column:1/-1">No wishlists yet. ${regOpen() ? '<button class="btn small" data-go="join">Be the first to join</button>' : ''}</div>`}</div>`;
    $$('.tag', el).forEach((t, i) => t.onclick = () => { t.classList.remove('shake'); void t.offsetWidth; t.classList.add('shake'); village && village.bounce('wall'); toast(quips[i % quips.length]); });
  },

  family(el) {
    if (!info) return (el.innerHTML = '<p class="lead">Could not load the family list.</p>');
    const me = session.get();
    const hue = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
    const n = info.count, b = info.bought;
    el.innerHTML = `
      <p class="lead">${n ? `${n} ${n === 1 ? 'person is' : 'people are'} in. Each one is a lantern on the island.` : 'Nobody has joined yet.'}</p>
      <div class="people">${info.names.map((p, i) => `<div class="person ${me && me.id === p.id ? 'me' : ''}" style="--d:${Math.min(i, 20) * 40}ms">
        <div class="av" style="--c:hsl(${hue(p.name)} 62% 46%)">${esc([...p.name.trim()][0] || '?').toUpperCase()}</div><span>${esc(p.name)}${me && me.id === p.id ? ' (you)' : ''}</span></div>`).join('')}</div>
      <h3>Gifts ready</h3>
      ${drawn() ? `<p style="margin:0">${b} of ${n} gifts are bought. They pile up under the big tree.</p><div class="bar"><i style="width:${n ? (b / n) * 100 : 0}%"></i></div>`
        : '<p class="hint" style="margin:0">Gift tracking starts after the draw. Each bought gift appears under the big tree.</p>'}
      <div class="btns">${regOpen() && !me ? '<button class="btn" data-go="join">Join the exchange</button>' : ''}<button class="btn ghost" data-go="wall">See the Wish Wall</button></div>
      <p class="foot">Names are shown here, but never next to a codename.</p>`;
  },

  join(el) {
    if (!info) return (el.innerHTML = '<p class="lead">Could not load. Check your connection and try again.</p>');
    if (!regOpen()) {
      el.innerHTML = `<p class="lead">Registration is closed. If you still need to join, message the admin (Brian) and he can add you.</p>
        <div class="btns"><button class="btn ghost" data-go="wall">See the Wish Wall</button><button class="btn" data-go="mission">Open my mission</button></div>`;
      return;
    }
    el.innerHTML = `
      <p class="lead">Your wishlist stays <b>sealed</b> until registration closes. Then everyone gets a secret codename at once, and only your Santa reads your wishes. Budget is <b>${peso(info.budget_min)} – ${peso(info.budget_max)}</b>. Join before ${fmtDate(info.reg_close_at)}.</p>
      <form id="joinForm" novalidate>
        <label for="jName">Your name <small>(what the family calls you)</small></label>
        <input id="jName" maxlength="40" autocomplete="off" placeholder="e.g. Brian" required>
        <div class="row" style="gap:12px;align-items:flex-end">
          <div><label for="jPin">4-digit PIN</label><input id="jPin" class="pin" inputmode="numeric" pattern="\\d{4}" maxlength="4" placeholder="••••" autocomplete="off" required></div>
          <div><label for="jPin2">PIN again</label><input id="jPin2" class="pin" inputmode="numeric" pattern="\\d{4}" maxlength="4" placeholder="••••" autocomplete="off" required></div>
        </div>
        <p class="hint">You'll use the PIN to open your mission. Don't share it.</p>
        <h3>Your wishlist <small style="font-weight:400;color:var(--ink2)">(3 to 20 wishes)</small></h3>
        <p class="hint" style="margin:-4px 0 10px">Try not to make it too obvious it's you.</p>
        <div id="jWishes"></div>
        <button class="btn block" id="jSend" type="submit" style="margin-top:16px">Send my wishlist</button>
      </form>
      <p class="foot">Already joined? <a href="#mission" data-go="mission">Open my mission</a></p>`;
    const editor = wishEditor($('#jWishes', el));
    $('#joinForm', el).onsubmit = async (ev) => {
      ev.preventDefault();
      const name = $('#jName').value.trim(), pin = $('#jPin').value.trim();
      if (!name) return toast('Type your name first.', 'err');
      if (!/^\d{4}$/.test(pin)) return toast('The PIN must be exactly 4 digits.', 'err');
      if (pin !== $('#jPin2').value.trim()) return toast("The two PINs don't match.", 'err');
      const wishes = editor.value();
      if (wishes.length < 3) return toast('Add at least 3 wishes.', 'err');
      const btn = $('#jSend'); btn.disabled = true; btn.textContent = 'Sending…';
      try {
        const r = await rpc('register', { p_name: name, p_pin: pin, p_wishes: wishes });
        session.set({ id: r.id, name: r.name, pin });
        go(null);
        await new Promise((res) => setTimeout(res, 150)); // let the panel close first
        village && village.focus('wall');
        await foldAndFly(r.name, wishes);
        await loadData().catch(() => {});
        syncVillage();
        toast(sealed() ? `Done, ${r.name}! Your letter is sealed on the Wish Wall.` : `Done, ${r.name}! Your wishlist is on the Wish Wall.`);
        go('wall');
      } catch (e) {
        toast(e.message, 'err'); btn.disabled = false; btn.textContent = 'Send my wishlist';
      }
    };
  },

  mission(el) { renderMission(el); },

  admin(el) { renderAdmin(el, adminCtx); },
};

// What the admin panel may do to the rest of the page
const adminCtx = {
  isCurrent: () => current === 'admin',
  refresh: async () => { try { await loadData(); syncVillage(); } catch { /* keep old numbers */ } },
  playDraw: (caption) => (village ? village.playDraw(caption) : Promise.resolve()),
  // Slide the panel away for a 3D moment, show a caption, then bring the panel back
  async show(fn) {
    const cap = document.createElement('div'); cap.id = 'showCap'; cap.setAttribute('role', 'status'); document.body.appendChild(cap);
    const caption = (t) => { cap.textContent = t; cap.classList.toggle('on', !!t); };
    document.body.classList.add('showtime'); village && village.setInset(0, 0);
    try { await fn(caption); } finally {
      document.body.classList.remove('showtime'); cap.remove(); frameFocus();
    }
  },
};

// ---------- wishlist letter: folds into thirds, gets sealed, flies onto the Wish Wall ----------
async function foldAndFly(name, wishes) {
  if (reduce) return;
  const st = document.createElement('div'); st.className = 'fold-stage'; st.setAttribute('aria-hidden', 'true');
  st.innerHTML = `<div class="fly"><div class="letter">
      <div class="lp top"><div class="face"><b class="dear">Dear Santa,</b><span class="hint-l">here's my wishlist</span></div><div class="back"></div></div>
      <div class="lp mid"><div class="face"><ol>${wishes.slice(0, 5).map((w) => `<li>${esc(w.text)}</li>`).join('')}${wishes.length > 5 ? `<li>…and ${wishes.length - 5} more</li>` : ''}</ol></div><div class="back"></div></div>
      <div class="lp bot"><div class="face"><span class="love">Love,</span><b class="sig">${esc(name)}</b></div><div class="back"></div></div>
      <div class="env"><div class="env-body"></div><div class="env-flap"></div>
        <svg class="seal" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#c8202e"/><circle cx="50" cy="50" r="38" fill="none" stroke="#ff6b77" stroke-width="3"/><polygon points="50,18 58,40 82,40 63,54 70,78 50,64 30,78 37,54 18,40 42,40" fill="#ffc340"/></svg></div>
    </div></div>`;
  document.body.appendChild(st);
  const fly = $('.fly', st), letter = $('.letter', st);
  const go2 = (el, kf, o) => el.animate(kf, { fill: 'forwards', easing: 'cubic-bezier(.55,0,.25,1)', ...o }).finished;
  await go2(fly, [{ transform: 'translateY(40vh) scale(.6) rotateX(30deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.2,1.3,.4,1)' });
  await new Promise((r) => setTimeout(r, 450));
  await go2($('.lp.bot', st), [{ transform: 'rotateX(0)' }, { transform: 'rotateX(180deg) translateZ(-1px)' }], { duration: 520 });
  await go2($('.lp.top', st), [{ transform: 'rotateX(0)' }, { transform: 'rotateX(-180deg) translateZ(-2px)' }], { duration: 520 });
  letter.classList.add('sealing'); // envelope fades in around the folded letter
  await new Promise((r) => setTimeout(r, 380));
  st.querySelectorAll('.lp').forEach((p) => { p.style.visibility = 'hidden'; }); // folded paper is inside the envelope now
  await go2($('.env-flap', st), [{ transform: 'rotateX(180deg)' }, { transform: 'rotateX(0)' }], { duration: 420 });
  await go2($('.seal', st), [{ transform: 'translateZ(4px) scale(2.4) rotate(-40deg)', opacity: 0 }, { transform: 'translateZ(4px) scale(.9)', opacity: 1, offset: 0.7 }, { transform: 'translateZ(4px) scale(1)', opacity: 1 }], { duration: 380, easing: 'ease-out' });
  letter.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(4px)' }, { transform: 'translateY(0)' }], { duration: 160 });
  await new Promise((r) => setTimeout(r, 300));
  // fly along a curve to the board's spot on screen, leaving a trail of sparkles
  const box = fly.getBoundingClientRect(), cx = box.left + box.width / 2, cy = box.top + box.height / 2;
  const to = village ? village.screenPos('wall') : { x: innerWidth / 2, y: innerHeight * 0.3 };
  const dx = to.x - cx, dy = to.y - cy, lift = -Math.min(260, innerHeight * 0.3);
  const kf = []; for (let i = 0; i <= 12; i++) { const u = i / 12, x = dx * u, y = dy * u + lift * 4 * u * (1 - u);
    kf.push({ transform: `translate(${x}px, ${y}px) rotate(${-14 + u * 380}deg) scale(${1 - u * 0.86})`, opacity: u > 0.92 ? 0 : 1 }); }
  const trail = setInterval(() => { const b = fly.getBoundingClientRect(); sparkle(b.left + b.width / 2, b.top + b.height / 2); }, 45);
  await go2(fly, kf, { duration: 1150, easing: 'cubic-bezier(.45,0,.35,1)' });
  clearInterval(trail);
  village && village.celebrate('wall');
  st.remove();
}
function sparkle(x, y) {
  const s = document.createElement('i'); s.className = 'spark';
  s.style.left = x + (Math.random() - 0.5) * 30 + 'px'; s.style.top = y + (Math.random() - 0.5) * 30 + 'px';
  s.style.setProperty('--h', ['#ffd36b', '#ffffff', '#ff7ad9', '#7dffb2'][Math.floor(Math.random() * 4)]);
  document.body.appendChild(s); setTimeout(() => s.remove(), 900);
}

// delegated "go to" buttons inside the panel
$('#sheetBody').addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]'); if (b) { e.preventDefault(); go(b.dataset.go); }
  if (e.target.closest('[data-tour]')) openTour();
});
// the walkthrough: close any panel first, then let the tour drive the camera
function openTour() {
  if (tourOpen()) return;
  const begin = () => startTour({ village, info, regOpen: regOpen(), joined: !!session.get(), go });
  if (current) { go(null); setTimeout(begin, 350); } else begin();
}

// ---------- mission panel (login + secret target) ----------
async function renderMission(el) {
  const me = session.get();
  if (!me) {
    el.innerHTML = `<p class="lead">Log in with your name and PIN to see your mission.</p>
      <form id="mLogin">
        <label for="mName">Your name</label>
        <select id="mName" required><option value="">Choose your name…</option>${(info ? info.names : []).map((p) => `<option>${esc(p.name)}</option>`).join('')}</select>
        <label for="mPin">Your 4-digit PIN</label>
        <input id="mPin" class="pin" inputmode="numeric" maxlength="4" placeholder="••••" autocomplete="off" required>
        <button class="btn block" id="mBtn" style="margin-top:18px">Open my mission</button>
      </form>
      <p class="foot">Forgot your PIN? Ask the admin to reset it.${regOpen() ? ' Not in yet? <a href="#join" data-go="join">Join here</a>.' : ''}</p>`;
    $('#mLogin', el).onsubmit = async (e) => {
      e.preventDefault();
      const btn = $('#mBtn'); btn.disabled = true;
      try {
        const pin = $('#mPin').value.trim();
        const r = await rpc('login', { p_name: $('#mName').value, p_pin: pin });
        session.set({ id: r.id, name: r.name, pin });
        village && village.bounce('mission');
        renderMission(el);
      } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
    };
    return;
  }
  el.innerHTML = '<div class="spinner"></div>';
  let m;
  try { [m, info] = await Promise.all([rpc('mission', { p_id: me.id, p_pin: me.pin }), rpc('public_info')]); }
  catch (err) { toast(err.message, 'err'); session.clear(); return renderMission(el); }
  if (current !== 'mission') return;

  const target = m.phase === 'drawn' && m.target;
  el.innerHTML = `
    <div class="row" style="justify-content:space-between"><p class="lead" style="margin:0">Hi <b>${esc(m.me.name)}</b>.</p><button class="btn ghost small" id="mOut">Log out</button></div>
    ${m.sealed ? `<div class="box-note"><h3>Your codename: sealed 🔒</h3><p style="margin:0">Everyone gets their codename at the same moment when registration closes (${fmtDate(info.reg_close_at)}). Check back then.</p></div>`
      : m.my_codename ? `<div class="box-note gold"><div style="font-size:13px;font-weight:700;color:var(--ink2)">Your secret codename</div><div class="target" style="color:var(--ink)">${esc(m.my_codename)}</div><p style="margin:0">Your gift will arrive tagged with this name. <b>Keep it to yourself</b>, or your Santa's surprise is spoiled.</p></div>` : ''}
    ${!m.drawn ? `<div class="box-note gold"><h3>Waiting for the draw</h3><p style="margin:0">Your mission appears here once the admin runs the draw.</p></div>` : ''}
    ${m.phase === 'reveal' ? `<div class="box-note gold"><h3>It's reveal night!</h3><p style="margin:0">Everything happens on the TV now. Bring your gift.</p></div>` : ''}
    ${target ? `
      <div class="box-note ink">
        <div style="color:#b9c6ea">You're buying for…</div>
        <div class="target">${esc(m.target.codename)}</div>
        <p style="margin:0 0 10px;color:#d7def3">Pick something from this list (budget ${peso(info.budget_min)} – ${peso(info.budget_max)}). Tag the gift with the <b>codename only</b>.</p>
        <ol class="wishes">${m.target.wishes.map((w) => `<li>${esc(w.text)}${w.link ? ` <a style="color:var(--gold)" href="${esc(w.link)}" target="_blank" rel="noopener noreferrer">link</a>` : ''}</li>`).join('')}</ol>
        <hr style="border:0;border-top:1px dashed rgba(255,255,255,.25);margin:14px 0">
        <label class="toggle"><input type="checkbox" id="mBought" ${m.gift_bought ? 'checked' : ''}><span class="sw"></span> I've bought the gift</label>
      </div>
      <h3>Ask your codename</h3>
      <p class="hint" style="margin-top:-4px">Need a size or a color? They'll never see your name.</p>
      <form id="mAsk" class="row" style="margin-top:8px"><input id="mAskText" maxlength="200" placeholder="e.g. What's your shirt size?"><button class="btn small">Ask</button></form>
      <div style="margin-top:6px">${m.asked.map((q) => `<div class="qa"><div class="q">You: ${esc(q.question)}</div><div class="a ${q.answer ? '' : 'wait'}">${q.answer ? '↳ ' + esc(q.answer) : 'Waiting for an answer…'}</div></div>`).join('')}</div>
      <h3>Questions from your Santa</h3>
      <div>${m.inbox.length ? m.inbox.map((q) => `<div class="qa"><div class="q">${esc(q.question)}</div>${q.answer ? `<div class="a">You answered: ${esc(q.answer)}</div>`
        : `<form class="row mAns" data-id="${q.id}" style="margin-top:6px"><input maxlength="200" placeholder="Your answer"><button class="btn small">Reply</button></form>`}</div>`).join('') : '<p class="hint" style="margin:0">No questions yet.</p>'}</div>
      <h3>Guess your Santa</h3>
      <p class="hint" style="margin-top:-4px">Who do you think is buying for you? Guesses lock when reveal night starts.${info.prize ? ' Prize: ' + esc(info.prize) : ''}</p>
      <div class="row" style="margin-top:8px"><select id="mGuess"><option value="">Pick someone…</option>${info.names.filter((p) => p.id !== me.id).map((p) => `<option value="${p.id}" ${p.id === m.my_guess ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select><button class="btn small" id="mGuessBtn">Save guess</button></div>
    ` : ''}
    ${m.phase !== 'reveal' ? `<details style="margin-top:20px" class="box-note"><summary>Edit my wishlist</summary><div id="mWishes" style="margin-top:12px"></div><button class="btn small" id="mSaveW">Save my wishlist</button></details>` : ''}`;

  $('#mOut', el).onclick = () => { session.clear(); renderMission(el); syncVillage(); };
  const ed = $('#mWishes', el) && wishEditor($('#mWishes', el), m.my_wishes);
  if (ed) $('#mSaveW', el).onclick = async () => { try { await rpc('edit_wishes', { p_id: me.id, p_pin: me.pin, p_wishes: ed.value() }); toast('Wishlist saved.'); } catch (err) { toast(err.message, 'err'); } };
  if (!target) return;
  $('#mBought', el).onchange = async (e) => {
    try { await rpc('mark_bought', { p_id: me.id, p_pin: me.pin, p_bought: e.target.checked }); toast(e.target.checked ? 'Marked as bought. A gift just landed under the tree!' : 'Unmarked.');
      info = await rpc('public_info'); syncVillage(); }
    catch (err) { toast(err.message, 'err'); e.target.checked = !e.target.checked; }
  };
  $('#mAsk', el).onsubmit = async (e) => {
    e.preventDefault(); const q = $('#mAskText').value.trim(); if (!q) return;
    try { await rpc('ask', { p_id: me.id, p_pin: me.pin, p_question: q }); toast('Question sent anonymously.'); renderMission(el); } catch (err) { toast(err.message, 'err'); }
  };
  $$('.mAns', el).forEach((f) => f.onsubmit = async (e) => {
    e.preventDefault();
    try { await rpc('answer', { p_id: me.id, p_pin: me.pin, p_question_id: +f.dataset.id, p_answer: f.querySelector('input').value }); toast('Answer sent.'); renderMission(el); } catch (err) { toast(err.message, 'err'); }
  });
  $('#mGuessBtn', el).onclick = async () => {
    const v = $('#mGuess').value; if (!v) return toast('Pick someone first.', 'err');
    try { await rpc('set_guess', { p_id: me.id, p_pin: me.pin, p_santa: v }); toast('Guess saved.'); } catch (err) { toast(err.message, 'err'); }
  };
}

// ---------- boot: loader → village builds itself → dock slides in ----------
$$('#dock button').forEach((b) => { b.onclick = () => go(current === b.dataset.k ? null : b.dataset.k); b.setAttribute('aria-label', SPOTS[b.dataset.k].title); });
$('#sheetClose').onclick = () => go(null);
$('#brand').onclick = () => go(null);
$('#cdPill').onclick = () => go('info');
$('#helpBtn').onclick = openTour;

const status = $('#loadStatus');
const lines = ['Unwrapping the village…', 'Hanging the parol…', 'Pinning up the wishlists…', 'Lighting the lanterns…'];
let li = 0; const lineTimer = setInterval(() => { status.textContent = lines[++li % lines.length]; }, 900);

const minWait = new Promise((r) => setTimeout(r, reduce ? 200 : 1800));
const dataP = loadData().catch((e) => { toast(e.message, 'err'); return null; });
const villageP = (async () => {
  try {
    const { createVillage } = await import('./village.js');
    const labels = Object.fromEntries(Object.entries(SPOTS).filter(([, v]) => v.label).map(([k, v]) => [k, v.label]));
    return await createVillage({ canvas: $('#village'), labelsEl: $('#labels'), labels, onSelect: (k) => go(k) });
  } catch (e) { console.warn('3D unavailable', e); document.body.classList.add('no3d'); return null; }
})();

const [, , v] = await Promise.all([minWait, dataP, villageP]);
village = v;
clearInterval(lineTimer);
icons = (village && village.icons) || {};
$$('#dock button').forEach((b) => {
  const img = $('img', b);
  if (icons[b.dataset.k]) img.src = icons[b.dataset.k];
  else img.replaceWith(Object.assign(document.createElement('span'), { className: 'emo', textContent: SPOTS[b.dataset.k].emoji, ariaHidden: 'true' }));
});
syncVillage();
tickShort(); setInterval(tickShort, 1000);
$('#loader').classList.add('open');
setTimeout(() => {
  village && village.start();
  const later = village ? village.introLength * 0.75 : 0;
  setTimeout(() => {
    document.body.classList.add('in');
    $('#labels').classList.remove('hide');
    const h = location.hash.slice(1);
    if (SPOTS[h]) route(h);
    else if (!tourSeen()) setTimeout(openTour, reduce ? 0 : 900); // first visit: show how it works
  }, later);
}, reduce ? 0 : 450);
// refresh numbers every minute so the lanterns and gifts stay current
setInterval(async () => { try { await loadData(); syncVillage(); } catch { /* offline: keep what we have */ } }, 60000);
