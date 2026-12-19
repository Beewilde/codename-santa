// Codename: Santa — the first-visit walkthrough.
// A card at the bottom explains the game step by step while the camera flies to each building.
// Plays once (remembered in localStorage); the ? button in the corner replays it. Skip any time.
import { esc, peso, fmtDate, $ } from './api.js';

const DONE_KEY = 'cs_tour_done';
export const tourSeen = () => localStorage.getItem(DONE_KEY) === '1';
let active = null;

function steps(info, { regOpen, joined }) {
  const budget = info ? `${peso(info.budget_min)} – ${peso(info.budget_max)}` : 'the agreed budget';
  const closes = info ? fmtDate(info.reg_close_at) : 'the deadline';
  const reveal = info ? fmtDate(info.reveal_at) : 'reveal night';
  return [
    { key: null, emoji: '🎄', title: 'Welcome to Codename: Santa',
      text: `This is our family's <b>Secret Santa</b>, set in a little snowy village. Everyone buys a gift for <b>one</b> secret person, and nobody finds out who their Santa is until reveal night.<br><br>Here's how it works. It takes about a minute.` },
    { key: 'join', emoji: '📮', title: 'Join at the Post Office',
      text: `Tap the post office and type your <b>name</b>, pick a <b>4-digit PIN</b> and add <b>3 to 20 wishes</b>. Your PIN is your key, so keep it to yourself.<br><span class="tour-meta">Registration closes ${esc(closes)}</span>` },
    { key: 'wall', emoji: '🪧', title: 'Sealed on the Wish Wall',
      text: `Your letter stays <b>sealed</b> while people are still joining. When registration closes, everyone gets a random <b>codename</b> (like "Snowy Penguin") at the same moment, so nobody can tell who joined when.<br>The wall only shows codenames. Your <b>wishes stay private</b>: only your Santa reads them.` },
    { key: 'family', emoji: '🏠', title: "See who's joining",
      text: `The house lists everyone who has signed up. Each person also gets a glowing <b>lantern</b> around the edge of the village.` },
    { key: 'info', emoji: '✨', title: 'The draw',
      text: `When registration closes, the organizer starts the draw. The lanterns swirl around the tree and everyone is matched in <b>one big secret loop</b>: you buy for one person, and someone else buys for you. Not even the organizer can see who got whom.` },
    { key: 'mission', emoji: '🔍', title: 'Open your mission',
      text: `After the draw, open the <b>igloo</b> with your name and PIN to see the codename you're shopping for and their wishes, plus <b>your own codename</b> (keep it secret!).<br>You can also <b>ask them questions anonymously</b>, answer your own Santa's questions, mark your gift as bought, and <b>guess who your Santa is</b>.<br><span class="tour-meta">Budget ${esc(budget)} · tag your gift with the codename only</span>` },
    { key: 'info', emoji: '🔥', title: 'Reveal night',
      text: `On the TV, everyone takes a turn: tap your name and your target's wishlist <b>burns into view</b>, letter by letter, until their name rises from the flames. At the end we see who guessed their Santa right${info && info.prize ? ` and wins <b>${esc(info.prize)}</b>` : ''}.<br><span class="tour-meta">${esc(reveal)}</span>` },
    { key: null, emoji: '👆', title: 'Get around the village',
      text: `<b>Drag</b> to spin and tilt · <b>pinch</b> or scroll to zoom · <b>double-tap</b> to reset.<br>Tap any building, or use the bar at the bottom. Tap <b>?</b> at the top any time to see this tour again.`,
      last: regOpen && !joined ? { label: 'Join now', go: 'join' } : { label: 'Start exploring', go: null } },
  ];
}

// Shift the 3D view up so the building sits in the open space above the card.
function frame(village, card) {
  if (!village) return;
  const top = card.getBoundingClientRect().top, free = (64 + top) / 2;
  village.setInset(0, Math.max(0, (innerHeight / 2 - free) * 2));
}

export function startTour({ village, info, regOpen, joined, go }) {
  if (active) return;
  const S = steps(info, { regOpen, joined });
  let i = 0;
  const wrap = document.createElement('div');
  wrap.className = 'tour'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-labelledby', 'tourTitle');
  wrap.innerHTML = `<div class="tour-dim"></div>
    <div class="tour-card">
      <button class="tour-skip" type="button">Skip tour</button>
      <div class="tour-emoji" aria-hidden="true"></div>
      <h2 id="tourTitle"></h2>
      <p class="tour-text" aria-live="polite"></p>
      <div class="tour-foot">
        <div class="tour-dots" aria-hidden="true">${S.map(() => '<i></i>').join('')}</div>
        <span class="tour-count"></span>
        <button class="btn ghost small tour-back" type="button">Back</button>
        <button class="btn small tour-next" type="button">Next</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('touring');
  const card = $('.tour-card', wrap);
  requestAnimationFrame(() => wrap.classList.add('show'));

  function show(n) {
    i = Math.max(0, Math.min(S.length - 1, n));
    const s = S[i];
    card.classList.remove('swap'); void card.offsetWidth; card.classList.add('swap'); // replay the slide-in
    $('.tour-emoji', card).textContent = s.emoji;
    $('#tourTitle', card).textContent = s.title;
    $('.tour-text', card).innerHTML = s.text;
    $('.tour-count', card).textContent = `${i + 1} / ${S.length}`;
    [...card.querySelectorAll('.tour-dots i')].forEach((d, k) => d.classList.toggle('on', k <= i));
    $('.tour-back', card).style.visibility = i ? 'visible' : 'hidden';
    $('.tour-next', card).textContent = i === 0 ? 'Show me' : s.last ? s.last.label : 'Next';
    $('.tour-skip', card).style.visibility = s.last ? 'hidden' : 'visible';
    if (village) { village.focus(s.key); if (s.key) { village.bounce(s.key); if (village.setZoom) village.setZoom(1.4); } }
    requestAnimationFrame(() => frame(village, card));
    $('.tour-next', card).focus({ preventScroll: true });
  }
  function close(then) {
    localStorage.setItem(DONE_KEY, '1');
    removeEventListener('keydown', onKey, true); removeEventListener('resize', onResize);
    wrap.classList.remove('show'); document.body.classList.remove('touring');
    if (village) { village.focus(null); village.setInset(0, 0); }
    setTimeout(() => wrap.remove(), 350);
    active = null;
    if (then) setTimeout(() => go(then), 250);
  }
  const onKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.stopPropagation(); e.preventDefault(); show(i + (e.key === 'ArrowRight' ? 1 : -1)); }
  };
  const onResize = () => frame(village, card);
  addEventListener('keydown', onKey, true); // capture: keeps the arrows from spinning the village too
  addEventListener('resize', onResize);
  $('.tour-skip', card).onclick = () => close();
  $('.tour-back', card).onclick = () => show(i - 1);
  $('.tour-next', card).onclick = () => (S[i].last ? close(S[i].last.go) : show(i + 1));
  active = { close };
  show(0);
}
export const tourOpen = () => !!active;
