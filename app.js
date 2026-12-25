// app.js — techshaman.42024769.xyz, dressed in the 247420 / AnEntrypoint
// "Intelligent UI" design system. The page is an AppShell (topbar, crumb,
// hero, panels, status bar) and the one interactive piece — the portal — lives
// inside a Panel and is rendered by portal.js.

import { mount, components as C, h } from './vendor/247420.js';
import { createPortal } from './portal.js';

const REPO_URL = 'https://github.com/jb0gie/vannilla-fluffy-garbanzo';
const GITHUB_URL = 'https://github.com/jb0gie';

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

const state = {
  route: 'portal',
  selected: -1,
  sound: false,
};

let statusText = 'summoning the portal…';
let portal = null;

// --- sound: a tiny synth, OFF by default. Nothing plays until the visitor
//     turns it on with the sound switch — the old page fired a beep on every
//     tap even when the canvas was blank on mobile. -------------------------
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

// --- status line ---------------------------------------------------------
function setStatus(text) {
  statusText = text;
  const el = document.getElementById('ts-portal-status');
  if (el && el.textContent !== text) el.textContent = text;
}

// --- state changes -------------------------------------------------------
function selectWork(index, { quiet = false } = {}) {
  const next = index === state.selected ? -1 : index;
  state.selected = next;
  portal?.setSelected(next);
  if (next >= 0) setStatus(`focused: ${WORKS[next].title.toLowerCase()} — click it again to release`);
  else setStatus('portal live — drag to orbit, scroll or pinch to zoom, pick a work');
  if (!quiet && next >= 0) blip('click');
  rerender();
}

function toggleSound() {
  state.sound = !state.sound;
  if (state.sound) {
    ensureAudio();
    blip('toggle');
  }
  rerender();
}

// --- the view ------------------------------------------------------------
function view() {
  const sel = state.selected >= 0 ? WORKS[state.selected] : null;

  return C.AppShell({
    topbar: C.Topbar({
      brand: 'techshaman',
      leaf: 'an entrypoint',
      items: [
        ['portal', '#portal'],
        ['works', '#works'],
        ['github ->', REPO_URL],
      ],
      active: state.route,
      onNav: (label) => {
        state.route = label;
        rerender();
      },
    }),
    crumb: C.Crumb({ trail: ['techshaman'], leaf: state.route }),
    main: [
      C.Hero({
        eyebrow: 'techshaman.42024769.xyz',
        title: 'the official website for the techshaman.',
        body: 'an entrypoint probably emerging. six works orbit the shaman in a single-page starfield.',
        accent: 'open one and the portal turns.',
        badges: ['6 works', 'glb + vrm', 'always open'],
      }),
      C.Panel({
        id: 'portal',
        title: 'portal',
        right: h(
          'div',
          { class: 'ts-portal-actions' },
          C.Btn({
            size: 'sm',
            variant: 'ghost',
            onClick: toggleSound,
            children: state.sound ? 'sound: on' : 'sound: off',
          }),
          C.Btn({
            size: 'sm',
            variant: 'ghost',
            onClick: () => portal?.reset(),
            children: 'reset view',
          })
        ),
        children: h(
          'div',
          { class: 'ts-portal-frame' },
          h('div', { id: 'portal-stage', class: 'ts-portal-stage' }),
          h(
            'div',
            { class: 'ts-portal-foot' },
            h('span', { id: 'ts-portal-status', class: 'ts-portal-status', 'aria-live': 'polite' }, statusText)
          )
        ),
      }),
      C.Panel({
        id: 'spotlight',
        title: sel ? sel.title : 'spotlight',
        right: sel
          ? C.Btn({ size: 'sm', variant: 'ghost', onClick: () => selectWork(-1), children: 'close' })
          : null,
        children: h(
          'p',
          { class: 'ts-detail-body' },
          sel ? sel.body : 'pick a work below, or click one of the words orbiting the shaman — the portal turns to face it.'
        ),
      }),
      C.Panel({
        id: 'works',
        title: 'works',
        count: WORKS.length,
        children: WORKS.map((work, i) =>
          C.Row({
            key: work.code,
            code: work.code,
            title: work.title,
            sub: work.sub,
            meta: work.meta,
            active: state.selected === i,
            expanded: state.selected === i,
            onClick: () => selectWork(i),
          })
        ),
      }),
      C.Panel({
        id: 'controls',
        title: 'controls',
        children: [
          C.Row({ key: 'c1', code: '01', title: 'drag', sub: 'orbit the camera around the shaman', meta: 'pointer' }),
          C.Row({ key: 'c2', code: '02', title: 'scroll / pinch', sub: 'zoom in and out', meta: 'wheel' }),
          C.Row({ key: 'c3', code: '03', title: 'click a work', sub: 'focus it in the portal — click the shaman to come home', meta: 'tap' }),
          C.Row({ key: 'c4', code: '04', title: 'r', sub: 'reset the view', meta: 'key' }),
        ],
      }),
    ],
    status: C.Status({ left: ['main'], right: ['live', GITHUB_URL.replace('https://', '')] }),
  });
}

// --- mount ---------------------------------------------------------------
const root = document.getElementById('root');

portal = createPortal({
  works: WORKS.map((work) => work.title),
  onPick: (index) => selectWork(index, { quiet: true }),
  onSound: (kind) => blip(kind),
  onStatus: (text) => setStatus(text),
});

const baseRender = mount(root, view);

function syncPortal() {
  const stage = document.getElementById('portal-stage');
  if (stage) portal.attach(stage);
  const el = document.getElementById('ts-portal-status');
  if (el) el.textContent = statusText;
}

function rerender() {
  baseRender();
  syncPortal();
}

syncPortal();

// keyboard parity for the portal's reset
window.addEventListener('keydown', (event) => {
  if (event.key !== 'r' && event.key !== 'R') return;
  const t = event.target;
  if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
  portal?.reset();
});

// Farcaster mini app shell: let the host know the page is ready, if it is one.
(async () => {
  try {
    const { sdk } = await import('https://esm.sh/@farcaster/miniapp-sdk');
    await sdk?.actions?.ready?.();
  } catch {
    /* not inside a farcaster client — nothing to do */
  }
})();
