/**
 * Front door: one title screen, then the loading screen while the game builds.
 * The game module is only fetched once the player presses Play, so the title
 * screen stays light. `?play` skips straight to loading (handy for links and testing).
 */
import './front.css';
import { bootShow, bootStep } from './boot';

const params = new URLSearchParams(location.search);
const slot = params.get('slot');
const SAVE_KEY = slot ? `pelagora.save.${slot}` : 'pelagora.m7.layout';
const front = document.getElementById('front')!;

/** A line about the saved city, so returning players see what they come back to. */
function describeSave(): string | null {
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) return null;
  try {
    const d = JSON.parse(raw);
    const w = d.version === 2 ? d.world : d;
    const buildings: number = w.buildings?.length ?? 0;
    let residents = 0;
    for (const b of Object.values<{ residents?: number }>(d.economy?.buildings ?? {})) residents += b.residents ?? 0;
    if (!buildings) return null;
    return residents ? `${Math.round(residents).toLocaleString()} residents waiting` : `${buildings} building${buildings === 1 ? "" : "s"} waiting`;
  } catch {
    return null;
  }
}

let starting = false;
async function play() {
  if (starting) return;
  starting = true;
  front.classList.add('leaving');
  bootShow();
  await bootStep(0.04, 'Charting the sector');
  window.setTimeout(() => front.remove(), 700);
  try {
    await import('../main');
  } catch (err) {
    console.error(err);
    const step = document.querySelector('#loader [data-step]');
    if (step) step.textContent = 'The game could not start. Reload the page to try again.';
    document.getElementById('loader')?.classList.add('failed');
  }
}

if (params.has('play')) {
  front.remove();
  void play();
} else {
  front.hidden = false;
  const save = describeSave();
  const fresh = front.querySelector<HTMLButtonElement>('[data-new]')!;
  if (save) {
    front.querySelector('[data-play-label]')!.textContent = 'Continue';
    const line = front.querySelector<HTMLElement>('[data-save]')!;
    line.textContent = save;
    line.hidden = false;
    fresh.hidden = false;
  }
  front.querySelector('[data-play]')!.addEventListener('click', play);

  // New city wipes the save, so it asks once more before it does.
  let armed = 0;
  fresh.addEventListener('click', () => {
    if (!armed) {
      fresh.textContent = 'Sure? Click again';
      fresh.classList.add('confirm');
      armed = window.setTimeout(() => {
        armed = 0;
        fresh.textContent = 'New city';
        fresh.classList.remove('confirm');
      }, 3500);
      return;
    }
    clearTimeout(armed);
    localStorage.removeItem(SAVE_KEY);
    void play();
  });

  // Enter plays, like pressing a title screen's button.
  window.addEventListener('keydown', function onKey(e) {
    if (e.key !== 'Enter' || starting || (e.target as HTMLElement).closest?.('button')) return;
    window.removeEventListener('keydown', onKey);
    void play();
  });

  // Ease the picture toward the pointer, a little.
  const hero = front.querySelector<HTMLElement>('.f-hero-img')!;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    front.addEventListener('pointermove', (e) => {
      const x = (e.clientX / innerWidth - 0.5) * -14, y = (e.clientY / innerHeight - 0.5) * -10;
      hero.style.setProperty('--px', `${x.toFixed(1)}px`);
      hero.style.setProperty('--py', `${y.toFixed(1)}px`);
    }, { passive: true });
  }
}
