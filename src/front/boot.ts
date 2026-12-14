/**
 * The loading screen's progress, driven by the game as it builds the world.
 * main.ts awaits bootStep() between its heavy stages, so the bar moves for real
 * and the browser gets a chance to paint between them.
 */

const TIPS = [
  'Every building needs a walkway to a Logistics Hub, or its goods never move.',
  'Press R while placing to rotate. Esc or right-click stops building.',
  'Houses only grow when every need is met. Click one to see what it lacks.',
  'Press O for the pollution map: red discs foul the sea, green ones clean it.',
  'A freighter that sails empty will tell you which good ran out.',
  'Mandate buys island claims, council votes and projects. Spend it.',
  'Hold a tier in the island card to stop its houses upgrading too early.',
  'The Coral Choir warm to you while the sea is healthy.',
  'Nine Harbors pay fast, but their contracts sometimes slip.',
  'When an island fills up, claim another and ship goods home with a Pier.',
];

let shown = 0;
let tipTimer = 0;
let started = 0;

const el = () => document.getElementById('loader');

/** Show the loading screen, starting at 0. */
export function bootShow() {
  const root = el();
  if (!root) return;
  root.hidden = false;
  started = performance.now();
  shown = 0;
  setBar(0);
  const tip = root.querySelector<HTMLElement>('[data-tip]')!;
  let i = Math.floor(Math.random() * TIPS.length);
  const next = () => {
    tip.classList.add('swap');
    window.setTimeout(() => {
      tip.textContent = TIPS[i++ % TIPS.length];
      tip.classList.remove('swap');
    }, 260);
  };
  tip.textContent = TIPS[i++ % TIPS.length];
  tipTimer = window.setInterval(next, 5200);
  requestAnimationFrame(() => root.classList.add('on'));
}

function setBar(p: number) {
  const root = el();
  if (!root) return;
  shown = Math.max(shown, p);
  root.style.setProperty('--p', shown.toFixed(3));
  root.querySelector('[data-pct]')!.textContent = `${Math.round(shown * 100)}%`;
}

/** Wait until the browser has painted, without stalling in a background tab. */
const painted = () =>
  new Promise<void>((r) => {
    const t = window.setTimeout(r, 60);
    requestAnimationFrame(() => window.setTimeout(() => { clearTimeout(t); r(); }, 0));
  });

/** Report a stage of the boot: p is 0–1. */
export async function bootStep(p: number, label: string) {
  const root = el();
  if (!root || root.hidden) return;
  root.querySelector('[data-step]')!.textContent = label;
  setBar(p);
  await painted();
}

/** The first frame is on screen: fill the bar and fade the loading screen away. */
export async function bootDone() {
  const root = el();
  if (!root || root.hidden) return;
  await bootStep(1, 'Ready');
  // A short hold, so a fast load still reads as a deliberate beat rather than a flicker.
  const held = performance.now() - started;
  await new Promise((r) => setTimeout(r, Math.max(250, 900 - held)));
  root.classList.add('out');
  window.clearInterval(tipTimer);
  window.setTimeout(() => root.remove(), 900);
}
