import { BUILDINGS, type Era } from '../data/buildings';
import { buildingIconDataUrl } from './buildingIcons';

/**
 * The new-age banner: when the first house reaches a tier, a see-through band
 * of smoked glass fades in across the upper screen with the tier's medallion,
 * its title (which settles in from wide spacing, then catches a sheen) and the
 * buildings it opens. It holds for a few seconds, then folds away; a click
 * dismisses it sooner. Only one shows at a time; later ones queue.
 */

const AGES: Record<Era, { kicker: string; title: string; line: string; house: string }> = {
  settlers: { kicker: 'A new age', title: 'Age of Foundations', line: 'The first platforms hold. Settlers make the sea a home.', house: 'housing' },
  operators: { kicker: 'A new age', title: 'Age of Industry', line: 'Operators move in. Fillets, workwear and alloy open up.', house: 'housing2' },
  specialists: { kicker: 'A new age', title: 'Age of Insight', line: 'Specialists arrive, and the Ember Reach opens to your ships.', house: 'housing3' },
  visionaries: { kicker: 'A new age', title: 'Age of Horizons', line: 'Visionaries settle the sector. Microchips, pods and transit await.', house: 'housing4' },
  reefborn: { kicker: 'Ember Reach', title: 'Age of the Reef', line: 'Reefborn put down roots on the warm volcanic shelves.', house: 'reefHut' },
  ventkeepers: { kicker: 'Ember Reach', title: 'Age of the Vents', line: 'Ventkeepers tame the deep heat. Coffee and cooling suits follow.', house: 'ventHouse' },
};

const queue: Era[] = [];
let showing = false;

export function showEraBanner(era: Era, onShow?: () => void) {
  queue.push(era);
  if (!showing) next(onShow);
}

function next(onShow?: () => void) {
  const era = queue.shift();
  if (!era) { showing = false; return; }
  showing = true;
  const a = AGES[era];
  const unlocks = BUILDINGS.filter((b) => b.era === era && b.id !== a.house).slice(0, 7);
  const el = document.createElement('div');
  el.className = 'era-banner';
  el.setAttribute('role', 'status');
  // Unlocked buildings fan out on a shallow arc under the title, faint, like engravings.
  const n = unlocks.length, spread = Math.min(44, 7.5 * n), R = 520;
  const arc = unlocks.map((b, i) => {
    const deg = n > 1 ? -spread / 2 + (spread * i) / (n - 1) : 0;
    const rad = (deg * Math.PI) / 180;
    const x = R * Math.sin(rad), y = R * (1 - Math.cos(rad));
    return `<span class="era-unlock" style="--i:${i};--x:${x.toFixed(1)}px;--y:${y.toFixed(1)}px;--r:${deg.toFixed(1)}deg" title="${b.name}"><img src="${buildingIconDataUrl(b.id, 'auto')}" alt=""></span>`;
  }).join('');
  el.innerHTML = `
    <div class="era-veil"></div>
    <div class="era-fade"><i></i><i></i></div>
    <div class="era-stage">
      <div class="era-glow"></div>
      <div class="era-band"></div>
      <div class="era-content">
        <div class="era-medal"><img src="${buildingIconDataUrl(a.house, 'auto')}" alt=""></div>
        <div class="era-kicker">${a.kicker}</div>
        <div class="era-title" data-text="${a.title}">${a.title}</div>
        <div class="era-line">${a.line}</div>
        ${n ? `<div class="era-arc">${arc}</div>` : ''}
      </div>
    </div>`;
  document.body.appendChild(el);
  onShow?.();
  requestAnimationFrame(() => el.classList.add('in'));
  let gone = false;
  const close = () => {
    if (gone) return;
    gone = true;
    el.classList.remove('in');
    el.classList.add('out');
    setTimeout(() => { el.remove(); next(onShow); }, 1100);
  };
  el.addEventListener('click', close);
  setTimeout(close, 7500);
}
