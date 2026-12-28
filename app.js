// app.js — techshaman.42024769.xyz
//
// Stage first: the three.js portal fills the viewport (portal.js), and the
// whole interface is three hairlines laid over it —
//   top bar    brand · works index · blog · github
//   bottom bar status line · sound · reset
//   work sheet the selected work's copy, slides in on pick
// No AppShell, no page of panels: the words orbiting the shaman ARE the nav.

import { createPortal } from './portal.js';

// The games that orbit the shaman — every published @b0gie game on spawn
// (https://www.spawn.co/@b0gie, 8 games as of 2026-12-28), oldest first.
// Picking a word frames it in the portal and opens its sheet; the sheet links
// out to the game.
const WORKS = [
  {
    code: '001',
    title: 'BERG BASH',
    sub: 'grumpy penguins, one melting iceberg',
    meta: 'arena brawler',
    body: 'Grumpy penguins, one melting iceberg. Shove everyone into the sea and be the last bird standing.\n\nreleased 2026-10-11 · 61 plays · 100% loved',
    href: 'https://www.spawn.co/@b0gie/berg-bash',
  },
  {
    code: '002',
    title: 'SPAWNARTONLINE',
    sub: 'every floor remembers who fell',
    meta: 'rpg',
    body: 'Every floor remembers who fell. Climb a drifting spire, sword in hand; hold to charge an Ember Art that grows with you.\n\nreleased 2026-10-24 · 71 plays · 91% loved',
    href: 'https://www.spawn.co/@b0gie/spawnartonline',
  },
  {
    code: '003',
    title: 'PSYBERSPACE PRIME',
    sub: 'the shared PSYBER network hub',
    meta: 'social',
    body: 'The shared PSYBER network hub: one neon plaza, every den and game gated in by data highway.\n\nreleased 2026-10-25 · 19 plays',
    href: 'https://www.spawn.co/@b0gie/psyberspace-prime',
  },
  {
    code: '004',
    title: 'SPICEX',
    sub: 'rescue a chrome frog from the facility',
    meta: 'platformer',
    body: "You're Subject 47, breaking into the SPICEX facility to rescue a chrome frog. Wall-run, vault, and glide through ten brutal levels—each teaching you a new power from Gloober, your mysterious ally.\n\nreleased 2026-11-12 · 57 plays · 93% loved",
    href: 'https://www.spawn.co/@b0gie/spicex',
  },
  {
    code: '005',
    title: 'BEATRUN',
    sub: 'locked to the music on a neon data highway',
    meta: 'rhythm',
    body: "You're locked to the music on a neon data highway, reading gates and hitting them on the beat to dash forward.\n\nreleased 2026-11-14 · 31 plays",
    href: 'https://www.spawn.co/@b0gie/beatrun',
  },
  {
    code: '006',
    title: 'PEPESCAPE',
    sub: 'help Percy the penguin collect all 900 Pep cards',
    meta: 'platformer',
    body: 'Help Percy the penguin collect all 900 Pep cards! Rocket through the jungle with Gloober, wingsuit down a glacier and lure the Bramble Bull into a pillar.\n\nreleased 2026-12-01 · 35 plays',
    href: 'https://www.spawn.co/@b0gie/pepescape',
  },
  {
    code: '007',
    title: 'MOBIUS DRIFT',
    sub: 'drift upside down through neon traffic',
    meta: 'racer',
    body: 'Drift upside down through neon traffic. Hold the last bend to tear open a wormhole, unlock the bike and chase your friends through Infinite.\n\nreleased 2026-12-24 · 35 plays',
    href: 'https://www.spawn.co/@b0gie/mobius-drift',
  },
  {
    code: '008',
    title: 'THE RING',
    sub: 'train in a loft above East Broadway',
    meta: 'fighting',
    body: 'Train in a loft above East Broadway. Learn combos on the bag, spar with friends, then take on Coach Sal’s ten fighters without getting knocked down.\n\nreleased 2026-12-27 · 18 plays',
    href: 'https://www.spawn.co/@b0gie/the-ring',
  },
];

const $ = (id) => document.getElementById(id);

const state = { selected: -1, sound: false, listOpen: false };

const stage = $('stage');
const statusEl = $('status');
const worksToggle = $('worksToggle');
const worksPanel = $('worksPanel');
const workList = $('workList');
const sheet = $('sheet');
const sheetEyebrow = $('sheetEyebrow');
const sheetTitle = $('sheetTitle');
const sheetBody = $('sheetBody');
const sheetLink = $('sheetLink');
const worksCount = document.querySelector('#worksToggle .count');
const soundBtn = $('soundBtn');

let baseStatus = 'summoning the portal…';

function setStatus(text) {
  statusEl.textContent = text;
}

// --- sound: a tiny synth, OFF by default. Nothing plays until the visitor
//     flips the switch in the bottom bar. ---------------------------------
let audioCtx = null;

function ensureAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function blip(kind = 'click') {
  if (!state.sound) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  if (kind === 'toggle') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(820, now + 0.12);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.start(now);
    osc.stop(now + 0.2);
  } else {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.11);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.start(now);
    osc.stop(now + 0.16);
  }
}

function toggleSound() {
  state.sound = !state.sound;
  soundBtn.textContent = state.sound ? 'sound: on' : 'sound: off';
  soundBtn.setAttribute('aria-pressed', String(state.sound));
  if (state.sound) {
    ensureAudio();
    blip('toggle');
  }
}

// --- works index ----------------------------------------------------------
function buildList() {
  workList.innerHTML = '';
  if (worksCount) worksCount.textContent = String(WORKS.length);
  WORKS.forEach((work, i) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.index = String(i);

    const code = document.createElement('span');
    code.className = 'code';
    code.textContent = work.code;

    const t = document.createElement('span');
    t.className = 't';
    t.textContent = work.title;
    const sub = document.createElement('span');
    sub.className = 'sub';
    sub.textContent = work.sub;
    t.appendChild(sub);

    const meta = document.createElement('span');
    meta.className = 'meta';
    meta.textContent = work.meta;

    btn.append(code, t, meta);
    btn.addEventListener('click', () => selectWork(i));
    li.appendChild(btn);
    workList.appendChild(li);
  });
}

// --- selection ------------------------------------------------------------
const isTouch = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

function selectWork(index, { quiet = false } = {}) {
  const next = index === state.selected ? -1 : index;
  state.selected = next;
  portal?.setSelected(next);
  if (next >= 0) state.listOpen = false;

  if (next >= 0) {
    setStatus(isTouch()
      ? `focused: ${WORKS[next].title.toLowerCase()} — tap it again to release`
      : `focused: ${WORKS[next].title.toLowerCase()} — click it again or press esc to release`);
  } else setStatus(baseStatus);

  syncSheet();
  syncList();
  if (!quiet && next >= 0) blip('click');
}

function syncSheet() {
  const sel = state.selected >= 0 ? WORKS[state.selected] : null;
  sheet.hidden = !sel;
  if (!sel) return;
  sheetEyebrow.textContent = `${sel.code} · ${sel.meta}`;
  sheetTitle.textContent = sel.title;
  sheetBody.textContent = sel.body;
  if (sel.href) {
    sheetLink.href = sel.href;
    sheetLink.textContent = 'play on spawn ↗';
    sheetLink.hidden = false;
  } else {
    sheetLink.hidden = true;
  }
}

function syncList() {
  for (const btn of workList.querySelectorAll('button')) {
    const i = Number(btn.dataset.index);
    if (i === state.selected) btn.setAttribute('aria-current', 'true');
    else btn.removeAttribute('aria-current');
  }
  worksPanel.hidden = !state.listOpen;
  worksToggle.setAttribute('aria-expanded', String(state.listOpen));
}

// --- portal ---------------------------------------------------------------
const portal = createPortal({
  works: WORKS.map((work) => work.title),
  onPick: (index) => selectWork(index, { quiet: true }),
  onSound: (kind) => blip(kind),
  onStatus: (text) => {
    baseStatus = text;
    if (state.selected < 0) setStatus(text);
  },
});

portal.attach(stage);

// --- events ---------------------------------------------------------------
worksToggle.addEventListener('click', () => {
  state.listOpen = !state.listOpen;
  syncList();
});
stage.addEventListener('pointerdown', () => {
  if (state.listOpen) { state.listOpen = false; syncList(); }
});
$('sheetClose').addEventListener('click', () => selectWork(state.selected));
soundBtn.addEventListener('click', toggleSound);
$('resetBtn').addEventListener('click', () => portal.reset());

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (state.selected >= 0) selectWork(state.selected);
    else if (state.listOpen) { state.listOpen = false; syncList(); }
    return;
  }
  if (event.key !== 'r' && event.key !== 'R') return;
  const t = event.target;
  if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
  portal.reset();
});

buildList();
syncList();
syncSheet();

// Farcaster mini app shell: let the host know the page is ready, if it is one.
(async () => {
  try {
    const { sdk } = await import('https://esm.sh/@farcaster/miniapp-sdk');
    await sdk?.actions?.ready?.();
  } catch {
    /* not inside a farcaster client — nothing to do */
  }
})();
