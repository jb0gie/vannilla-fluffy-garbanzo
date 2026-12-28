// app.js — techshaman.42024769.xyz
//
// Stage first: the three.js portal fills the viewport (portal.js), and the
// whole interface is three hairlines laid over it —
//   top bar    brand · works index · github
//   bottom bar status line · sound · reset
//   work sheet the selected work's copy, slides in on pick
// No AppShell, no page of panels: the words orbiting the shaman ARE the nav.

import { createPortal } from './portal.js';

// The six things that orbit the shaman. Copy is the original portal's copy.
const WORKS = [
  {
    code: '001',
    title: 'TECHSHAMAN',
    sub: 'a pioneer of a new era of human evolution',
    meta: 'origin',
    body: 'A pioneer of a new era of human evolution. Believes that the current state of humanity is unsustainable, fragmented, and disconnected. We are living in a world of scarcity, inequality, and violence.',
  },
  {
    code: '002',
    title: 'YE XZU',
    sub: 'a vision of a different world',
    meta: 'vision',
    body: 'A vision of a different world, a world of abundance, harmony, and connection. A world where every human being is free, empowered, and valued.',
  },
  {
    code: '003',
    title: '247420',
    sub: 'a decentralized platform for anything',
    meta: 'platform',
    body: 'A decentralized platform that allows anyone to create, share, and watch content of any kind, without censorship, surveillance, or interference. Using p2p technology, blockchain encryption, and smart contracts.',
  },
  {
    code: '004',
    title: 'SCHWEPE',
    sub: 'a skinless frog',
    meta: 'frog',
    body: 'A skinless frog. The essence of schwepe speaks to the mind that drives ultimate realisation that jokes are funny. It creates a sense of peace that can be enjoyed during any activity.',
  },
  {
    code: '005',
    title: 'BLADES OF GRASS',
    sub: 'reconnect humanity with nature through technology',
    meta: 'nature',
    body: 'An innovative project that aims to reconnect humanity with nature through technology.',
  },
  {
    code: '006',
    title: 'ACCOLADES',
    sub: 'the receipts',
    meta: 'receipts',
    body: 'The McAfee Job: A groundbreaking cybersecurity initiative.\nMonaJob: Revolutionizing the gig economy.\nMoralisJob: Pushing the boundaries of blockchain technology.\nMetaGame: Pioneering the future of decentralized gaming.',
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
