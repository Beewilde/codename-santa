// Admin panel, inside the village (tap the snowman, or open index.html#admin).
// Same backend functions as before; pairs are never shown here.
import { rpc, toast, esc, wishEditor, $, $$ } from './api.js';

let pin = sessionStorage.getItem('cs_admin');
const toLocal = (iso) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const PHASE = {
  registration: ['Registration is open', 'People can join until the deadline. When everyone is in, lock registration, then run the draw.'],
  locked: ['Registration is locked', 'Nobody new can join from the link, but you can still add someone below. Run the draw when ready (needs 3 or more people).'],
  drawn: ['Draw done, people are shopping', 'Everyone can see their mission. On reveal night, open it here (works from 3 hours before the reveal time).'],
  reveal: ["It's reveal night", 'Open the Reveal Stage on the laptop connected to the TV.'],
};

// A small in-page dialog instead of the browser's confirm()/prompt() boxes
export function confirmBox({ title, text, ok = 'Confirm', danger = false, input = null }) {
  return new Promise((resolve) => {
    const d = document.createElement('div'); d.className = 'cbox-wrap';
    d.innerHTML = `<div class="cbox" role="alertdialog" aria-modal="true" aria-labelledby="cbT">
      <h3 id="cbT">${esc(title)}</h3><p>${text}</p>
      ${input ? `<input id="cbIn" class="${input.pin ? 'pin' : ''}" ${input.numeric ? 'inputmode="numeric"' : ''} maxlength="${input.max || 40}" placeholder="${esc(input.placeholder || '')}" autocomplete="off">` : ''}
      <div class="btns"><button class="btn ghost" data-r="0">Cancel</button><button class="btn ${danger ? '' : 'gold'}" data-r="1">${esc(ok)}</button></div></div>`;
    document.body.appendChild(d);
    const inp = $('#cbIn', d);
    (inp || $('[data-r="1"]', d)).focus();
    const done = (v) => { d.remove(); resolve(v); };
    d.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) done(b.dataset.r === '1' ? (inp ? inp.value.trim() : true) : null); else if (e.target === d) done(null); });
    d.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } if (e.key === 'Enter' && inp) done(inp.value.trim()); });
  });
}

export async function renderAdmin(el, ctx) {
  el.innerHTML = '<div class="spinner"></div>';
  let info;
  try { info = await rpc('public_info'); } catch (e) { el.innerHTML = `<p class="lead">${esc(e.message)}</p>`; return; }
  if (!ctx.isCurrent()) return;
  if (!info.admin_set) return setupView(el, ctx);
  if (!pin) return loginView(el, ctx);
  let s;
  try { s = await rpc('admin_status', { p_pin: pin }); }
  catch (e) { toast(e.message, 'err'); pin = null; sessionStorage.removeItem('cs_admin'); return loginView(el, ctx); }
  if (!ctx.isCurrent()) return;
  sessionStorage.setItem('cs_admin', pin);
  dashboard(el, ctx, s);
}

function setupView(el, ctx) {
  el.innerHTML = `<div class="box-note gold"><h3>No admin PIN yet</h3><p style="margin:0">Whoever sets it first controls the draw, so set it now, before you share the link.</p></div>
    <form id="aSetup">
      <label for="aNew">New admin PIN <small>(4 to 8 digits)</small></label><input id="aNew" class="pin" inputmode="numeric" maxlength="8" placeholder="••••••" autocomplete="off" required>
      <label for="aNew2">Type it again</label><input id="aNew2" class="pin" inputmode="numeric" maxlength="8" placeholder="••••••" autocomplete="off" required>
      <button class="btn block" style="margin-top:16px">Save admin PIN</button>
    </form>`;
  $('#aSetup', el).onsubmit = async (e) => {
    e.preventDefault();
    const a = $('#aNew').value.trim();
    if (!/^\d{4,8}$/.test(a)) return toast('Use 4 to 8 digits.', 'err');
    if (a !== $('#aNew2').value.trim()) return toast("The two PINs don't match.", 'err');
    try { await rpc('admin_setup', { p_pin: a }); pin = a; toast('Admin PIN saved.'); renderAdmin(el, ctx); }
    catch (err) { toast(err.message, 'err'); }
  };
}

function loginView(el, ctx) {
  el.innerHTML = `<p class="lead">Admin only. Pairs are never shown here, even to you.</p>
    <form id="aLogin"><label for="aPin">Admin PIN</label><input id="aPin" class="pin" inputmode="numeric" maxlength="8" placeholder="••••••" autocomplete="off" required>
    <button class="btn block" style="margin-top:16px">Log in</button></form>`;
  $('#aLogin', el).onsubmit = (e) => { e.preventDefault(); pin = $('#aPin').value.trim(); renderAdmin(el, ctx); };
}

function dashboard(el, ctx, s) {
  const st = s.settings, people = s.people, n = people.length;
  const order = { registration: 0, locked: 1, drawn: 2, reveal: 3 }[st.phase];
  const [phaseName, phaseHelp] = PHASE[st.phase];
  const btn = {
    registration: [['lock', 'Lock registration', 'ghost'], ['draw', 'Run the draw', '']],
    locked: [['unlock', 'Reopen registration', 'ghost'], ['draw', 'Run the draw', '']],
    drawn: [['reveal', 'Open reveal night', ''], ['redraw', 'Redo the draw', 'ghost']],
    reveal: [],
  }[st.phase];
  const steps = [
    ['Set the dates, budget and prize', 'Registration deadline, reveal night time, and the Guess-your-Santa prize.', st.prize || order >= 1],
    ['Share the link', `${n} joined so far. You need at least 3 people.`, n >= 3 && order >= 1],
    ['Lock registration', 'Stops new sign-ups. You can still add someone yourself.', order >= 1],
    ['Run the draw', 'Everyone then sees their secret mission in the igloo.', order >= 2],
    ['Open reveal night', 'On the day, open it here, then start the Reveal Stage on the TV.', order >= 3],
  ];
  const now = steps.findIndex((x) => !x[2]);
  const hue = (t) => { let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

  el.innerHTML = `
    <div class="box-note ink">
      <div class="row" style="justify-content:space-between"><b class="phase-tag">${phaseName}</b><button class="btn ghost small" id="aRefresh">Refresh</button></div>
      <p style="margin:10px 0 0;color:#d7def3">${phaseHelp}</p>
      ${btn.length ? `<div class="btns">${btn.map(([k, t, c]) => `<button class="btn ${c}" data-act="${k}">${t}</button>`).join('')}</div>` : ''}
    </div>

    <ol class="guide">${steps.map((x, i) => `<li class="${x[2] ? 'done' : i === now ? 'now' : ''}"><span class="n">${x[2] ? '✓' : i + 1}</span><div><b>${x[0]}</b><small>${x[1]}</small></div></li>`).join('')}</ol>

    <h3>People <span class="count">${n}</span></h3>
    <div class="plist">${people.length ? people.map((p) => `
      <div class="prow">
        <div class="av" style="--c:hsl(${hue(p.name)} 62% 46%)">${esc([...p.name.trim()][0] || '?').toUpperCase()}</div>
        <div class="pinfo"><b>${esc(p.name)}</b>
          <div class="badges"><span class="badge">${p.wishes} wish${p.wishes === 1 ? '' : 'es'}</span>
          ${order >= 2 ? `<span class="badge ${p.gift_bought ? 'yes' : ''}">${p.gift_bought ? 'Gift bought' : 'Not bought'}</span>` : ''}
          ${order >= 2 ? `<span class="badge ${p.guessed ? 'yes' : ''}">${p.guessed ? 'Guessed' : 'No guess'}</span>` : ''}
          ${p.absent ? '<span class="badge warn">Away on reveal night</span>' : ''}</div></div>
        <div class="pact">
          <button class="btn ghost small" data-menu="${p.id}" aria-label="Options for ${esc(p.name)}" aria-expanded="false">•••</button>
          <div class="pmenu" hidden>
            <label class="toggle"><input type="checkbox" data-absent="${p.id}" ${p.absent ? 'checked' : ''}><span class="sw"></span> Away on reveal night</label>
            <button class="btn ghost small" data-reset="${p.id}" data-name="${esc(p.name)}">Reset PIN</button>
            <button class="btn ghost small danger" data-remove="${p.id}" data-name="${esc(p.name)}">Remove</button>
          </div>
        </div>
      </div>`).join('') : '<p class="hint">Nobody yet. Share the link.</p>'}</div>

    <details class="box-note" id="aRegBox"><summary>Register someone for them</summary>
      <p class="hint">For family members who need help. Works even after registration closes. After the draw, they're slipped into the loop at a random spot (only one giver's mission changes).</p>
      <label for="rName">Name</label><input id="rName" maxlength="40" autocomplete="off">
      <label for="rPin">Their 4-digit PIN <small>(tell them privately)</small></label><input id="rPin" class="pin" inputmode="numeric" maxlength="4" autocomplete="off">
      <label>Their wishes</label><div id="rWishes"></div>
      <button class="btn" id="rSave" style="margin-top:12px">Register them</button>
    </details>

    <details class="box-note" ${order === 0 ? 'open' : ''}><summary>Dates, budget and prize</summary>
      <div class="row" style="gap:10px"><div><label for="sMin">Budget from (₱)</label><input id="sMin" type="number" min="0" value="${st.budget_min}"></div>
        <div><label for="sMax">Budget up to (₱)</label><input id="sMax" type="number" min="0" value="${st.budget_max}"></div></div>
      <label for="sClose">Registration closes</label><input id="sClose" type="datetime-local" value="${toLocal(st.reg_close_at)}">
      <label for="sReveal">Reveal night <small>(the countdown target)</small></label><input id="sReveal" type="datetime-local" value="${toLocal(st.reveal_at)}">
      <label for="sPrize">Guess-your-Santa prize <small>(everyone sees it)</small></label><input id="sPrize" maxlength="200" placeholder="e.g. ₱500 GCash + bragging rights" value="${esc(st.prize || '')}">
      <button class="btn" id="sSave" style="margin-top:14px">Save settings</button>
    </details>

    <div class="box-note"><h3>Reveal night on the TV</h3>
      <p class="hint" style="margin-top:0">Open it on the laptop connected to the TV, then press F for fullscreen. Practice any time with the fake family.</p>
      <div class="btns"><a class="btn" href="reveal.html">Open the Reveal Stage</a><a class="btn ghost" href="reveal.html?demo=1">Practice with a fake family</a></div>
    </div>
    <div class="btns"><button class="btn ghost" id="aCopy">Copy the family link</button><button class="btn ghost" id="aOut">Log out of admin</button></div>`;

  const reload = async () => { await ctx.refresh(); renderAdmin(el, ctx); };
  const call = async (fn, args, okMsg) => {
    try { await rpc(fn, { p_pin: pin, ...args }); if (okMsg) toast(okMsg); await reload(); return true; }
    catch (err) { toast(err.message, 'err'); return false; }
  };

  $('#aRefresh', el).onclick = reload;
  $('#aOut', el).onclick = () => { pin = null; sessionStorage.removeItem('cs_admin'); renderAdmin(el, ctx); };
  $('#aCopy', el).onclick = async () => {
    const u = new URL('index.html', location.href).href;
    try { await navigator.clipboard.writeText(u); toast('Link copied. Paste it in the family group chat.'); }
    catch { await confirmBox({ title: 'Copy this link', text: `<code style="word-break:break-all">${esc(u)}</code>`, ok: 'Done' }); }
  };

  // per-person options menu
  $$('[data-menu]', el).forEach((b) => b.onclick = () => {
    const m = b.nextElementSibling, open = m.hidden;
    $$('.pmenu', el).forEach((x) => { x.hidden = true; x.previousElementSibling.setAttribute('aria-expanded', 'false'); });
    m.hidden = !open; b.setAttribute('aria-expanded', String(open));
  });
  $$('[data-absent]', el).forEach((c) => c.onchange = () => call('admin_set_absent', { p_person: c.dataset.absent, p_absent: c.checked }, c.checked ? 'Marked as away. On reveal night, tap their name for them and hand the gift over later.' : 'Marked as coming.'));
  $$('[data-reset]', el).forEach((x) => x.onclick = async () => {
    const np = await confirmBox({ title: `New PIN for ${x.dataset.name}`, text: 'Type a new 4-digit PIN, then tell them privately.', ok: 'Reset PIN', input: { pin: true, numeric: true, max: 4, placeholder: '••••' } });
    if (np == null) return;
    if (!/^\d{4}$/.test(np)) return toast('The PIN must be exactly 4 digits.', 'err');
    call('admin_reset_pin', { p_person: x.dataset.reset, p_new_pin: np }, `PIN reset. Tell ${x.dataset.name} privately.`);
  });
  $$('[data-remove]', el).forEach((x) => x.onclick = async () => {
    const ok = await confirmBox({ title: `Remove ${x.dataset.name}?`, text: `This deletes ${esc(x.dataset.name)} and their wishlist. If the draw already happened, their Santa buys for their receiver instead.`, ok: 'Remove', danger: true });
    if (ok) call('admin_remove', { p_person: x.dataset.remove }, `${x.dataset.name} removed.`);
  });

  // register someone
  const rEditor = wishEditor($('#rWishes', el));
  $('#rSave', el).onclick = async () => {
    const name = $('#rName').value.trim(), p = $('#rPin').value.trim(), wishes = rEditor.value();
    if (!name) return toast('Type their name.', 'err');
    if (!/^\d{4}$/.test(p)) return toast('Their PIN must be exactly 4 digits.', 'err');
    if (wishes.length < 3) return toast('Add at least 3 wishes.', 'err');
    try {
      const r = await rpc('admin_register', { p_pin: pin, p_name: name, p_person_pin: p, p_wishes: wishes });
      toast(`${r.name} is registered${r.spliced ? ' and added to the loop' : ''}.`);
      await reload();
    } catch (err) { toast(err.message, 'err'); }
  };

  // settings
  $('#sSave', el).onclick = () => {
    const min = +$('#sMin').value, max = +$('#sMax').value, close = $('#sClose').value, reveal = $('#sReveal').value;
    if (!(min > 0 && max >= min)) return toast('The budget "up to" must be at least the "from" amount.', 'err');
    if (!close || !reveal) return toast('Fill in both dates.', 'err');
    if (new Date(close) > new Date(reveal)) return toast('Registration has to close before reveal night.', 'err');
    call('admin_save_settings', { p: { budget_min: min, budget_max: max, reg_close_at: new Date(close).toISOString(), reveal_at: new Date(reveal).toISOString(), prize: $('#sPrize').value.trim() } }, 'Settings saved.');
  };

  // phase actions
  $$('[data-act]', el).forEach((b) => b.onclick = () => act(b.dataset.act));
  async function act(a) {
    if (a === 'lock') return call('admin_set_phase', { p_phase: 'locked' }, 'Registration locked.');
    if (a === 'unlock') return call('admin_set_phase', { p_phase: 'registration' }, 'Registration reopened.');
    if (a === 'reveal') {
      const ok = await confirmBox({ title: 'Open reveal night?', text: 'Guesses and wishlists lock, and the Reveal Stage can start.', ok: 'Open reveal night' });
      if (ok && await call('admin_set_phase', { p_phase: 'reveal' }, "It's reveal night!")) location.href = 'reveal.html';
      return;
    }
    if (a === 'draw') {
      if (n < 3) return toast('You need at least 3 people for the draw.', 'err');
      const ok = await confirmBox({ title: `Run the draw for ${n} people?`, text: 'Everyone sees their mission right away. You won\'t see any pairs.', ok: 'Run the draw' });
      if (ok) return runDraw(false);
    }
    if (a === 'redraw') {
      const typed = await confirmBox({ title: 'Redo the draw?', text: '<b>Every</b> mission changes, and all questions, guesses and "bought" marks are cleared. Type <b>REDO</b> to confirm.', ok: 'Redo the draw', danger: true, input: { placeholder: 'REDO', max: 4 } });
      if (typed == null) return;
      if (typed.toUpperCase() !== 'REDO') return toast('Not redone. Type REDO to confirm.', 'err');
      return runDraw(true);
    }
  }
  async function runDraw(force) {
    await ctx.show(async (caption) => {
      caption('Drawing names…');
      try { await rpc('admin_draw', { p_pin: pin, p_force: force }); }
      catch (err) { caption(''); toast(err.message, 'err'); return; }
      await ctx.playDraw(caption);
      toast(force ? 'New draw done. Everyone has a new mission.' : 'The draw is done! Everyone can open their mission now.');
    });
    await reload();
  }
}
