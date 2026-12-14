import { GOODS, type Good } from '../data/goods';
import { goodIconUrl } from '../render/icons3d';
import { buildingIconDataUrl } from './buildingIcons';

/**
 * Two icon families, as in classic city builders:
 * - Buildings: smooth pictograms on an accent-coloured tile (ui/buildingIcons.ts).
 * - Goods: rendered from 3D, full colour, no background.
 * - Glyphs: flat cream line icons for system controls and categories.
 */

/** A building's icon as an <img>. Also takes 'walkway' and 'demolish'. */
export const buildingIcon = (id: string, cls = 'obj') => `<img class="${cls}" src="${buildingIconDataUrl(id)}" alt="" draggable="false">`;

/** A good's rendered icon as an <img>. */
export const goodIcon = (g: Good, cls = 'gico') => `<img class="${cls}" src="${goodIconUrl(g, GOODS[g].color)}" alt="" draggable="false">`;

/** The house each tier lives in: tabs and the population readout use it. */
export const TIER_HOUSE: Record<string, string> = {
  settlers: 'housing', operators: 'housing2', specialists: 'housing3', visionaries: 'housing4',
  reefborn: 'reefHut', ventkeepers: 'ventHouse',
};

/** Line glyphs on a 20px grid, drawn in currentColor. */
const g = (body: string, cls = 'gl') =>
  `<svg class="${cls}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const GL = {
  // Ledger
  coin: g('<circle cx="10" cy="10" r="7.2"/><path d="M12.4 7.4c-.5-.8-1.4-1.2-2.4-1.2-1.4 0-2.4.8-2.4 1.8 0 2.4 5 1.2 5 3.8 0 1.1-1.1 1.9-2.6 1.9-1.1 0-2.1-.5-2.6-1.3M10 5v1.2M10 13.7V15"/>'),
  people: g('<circle cx="7" cy="6.5" r="2.4"/><path d="M2.5 16c.4-3 2.2-4.6 4.5-4.6s4.1 1.6 4.5 4.6"/><circle cx="13.6" cy="7.4" r="2"/><path d="M12.6 11.6c.3-.1.7-.1 1-.1 2 0 3.4 1.4 3.8 4"/>'),
  wave: g('<path d="M2.5 9c2-2 3.8-2 5.6 0s3.8 2 5.6 0 3.3-1.6 3.8-1"/><path d="M2.5 13.5c2-2 3.8-2 5.6 0s3.8 2 5.6 0 3.3-1.6 3.8-1"/>'),
  // Build menu
  hammer: g('<path d="M11.5 3.5l5 5-2 2-5-5z"/><path d="M10.5 7.5L3 15l2 2 7.5-7.5"/>'),
  walkway: g('<path d="M7 3l-3 14M13 3l3 14"/><path d="M10 4v2M10 9v2M10 14v2"/>'),
  demolish: g('<path d="M4 16h12"/><path d="M5.5 16l2-6h5l2 6"/><path d="M8 3.5l4 4M12 3.5l-4 4"/>'),
  core: g('<circle cx="10" cy="4.5" r="1.8"/><path d="M10 6.3V17M6 9.5h8"/><path d="M3.5 12c0 3 3 5 6.5 5s6.5-2 6.5-5"/>'),
  housing: g('<path d="M3 9.5L10 3.5l7 6"/><path d="M5 8v8.5h10V8"/><path d="M8.5 16.5v-4h3v4"/>'),
  service: g('<path d="M3 7.5L10 3.5l7 4z"/><path d="M4.5 9.5v6M8.2 9.5v6M11.8 9.5v6M15.5 9.5v6M3 16.5h14"/>'),
  production: g('<path d="M2.5 16.5V9l4 2.5V9l4 2.5V9l4 2.5V3.5h3v13z"/>'),
  power: g('<path d="M11 2.5L4.5 11h5l-1 6.5L15 9h-5z"/>'),
  eco: g('<path d="M4 16c0-7 4-11 12-12-1 8-5 12-12 12z"/><path d="M4 16l6-6"/>'),
  // System
  goals: g('<path d="M5 17V3.5"/><path d="M5 4h9l-2 3 2 3H5"/>'),
  routes: g('<circle cx="4.5" cy="5" r="1.8"/><circle cx="15.5" cy="15" r="1.8"/><path d="M6.3 5h6.2a2.5 2.5 0 0 1 0 5h-5a2.5 2.5 0 0 0 0 5h6.2"/>'),
  stats: g('<path d="M3 16.5h14"/><path d="M4 13l4-4 3 3 5-6"/>'),
  settings: g('<circle cx="10" cy="10" r="2.6"/><path d="M10 2.5v2.2M10 15.3v2.2M2.5 10h2.2M15.3 10h2.2M4.7 4.7l1.6 1.6M13.7 13.7l1.6 1.6M4.7 15.3l1.6-1.6M13.7 6.3l1.6-1.6"/>'),
  help: g('<circle cx="10" cy="10" r="7.5"/><path d="M7.8 7.8a2.3 2.3 0 1 1 3 2.2c-.6.3-.8.7-.8 1.3v.4"/><path d="M10 14.3v.1"/>'),
  pause: g('<path d="M7 4.5v11M13 4.5v11" stroke-width="2.4"/>'),
  play: g('<path d="M6.5 4l9.5 6-9.5 6z" fill="currentColor"/>'),
  fast: g('<path d="M3.5 4.5l6 5.5-6 5.5zM10.5 4.5l6 5.5-6 5.5z" fill="currentColor"/>'),
  fastest: g('<path d="M1.5 5l5 5-5 5zM7.5 5l5 5-5 5zM13.5 5l5 5-5 5z" fill="currentColor" stroke-width="1.2"/>'),
  close: g('<path d="M5 5l10 10M15 5L5 15"/>'),
  chevron: g('<path d="M5 8l5 5 5-5"/>', 'gl chev'),
  lock: g('<rect x="4.5" y="9" width="11" height="8" rx="1.2"/><path d="M7 9V6.5a3 3 0 0 1 6 0V9"/>', 'gl lock'),
  check: g('<path d="M4.5 10.5l3.5 3.5 7.5-8.5"/>'),
  sun: g('<circle cx="10" cy="10" r="3.6"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4"/>'),
  wind: g('<path d="M2.5 7.5h10a2.5 2.5 0 1 0-2.5-2.7"/><path d="M2.5 12.5h12.5a2.5 2.5 0 1 1-2.5 2.7"/>'),
  rain: g('<path d="M5.5 12.5a3.8 3.8 0 0 1 .4-7.6 4.5 4.5 0 0 1 8.5 1.5 3 3 0 0 1-.2 6.1z"/><path d="M7 15.5l-.8 2M10.5 15.5l-.8 2M14 15.5l-.8 2"/>'),
  storm: g('<path d="M5.5 12a3.8 3.8 0 0 1 .4-7.6 4.5 4.5 0 0 1 8.5 1.5 3 3 0 0 1-.2 6.1"/><path d="M11 10.5L8.8 14.3h2.8l-2 3.7"/>'),
  warn: g('<path d="M10 3l7.5 13.5h-15z"/><path d="M10 8v4M10 14.4v.1"/>'),
  bolt: g('<path d="M11 2.5L4.5 11h5l-1 6.5L15 9h-5z"/>'),
  ship: g('<path d="M2.5 13h15l-2 4h-11z"/><path d="M5.5 13V8h9v5M9 8V5h3.5"/>'),
  plus: g('<path d="M10 4v12M4 10h12"/>'),
  up: g('<path d="M10 16V5M5 9.5L10 4.5l5 5"/>'),
  // Diplomacy
  diplomacy: g('<path d="M10 3v13.5M6 16.5h8"/><path d="M3.5 6h13"/><path d="M5.5 6l-2.5 5.5a2.6 2.6 0 0 0 5 0z"/><path d="M14.5 6l-2.5 5.5a2.6 2.6 0 0 0 5 0z"/>'),
  mandate: g('<circle cx="10" cy="8.5" r="5.2"/><path d="M10 5.6l.9 1.9 2 .2-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.2z" fill="currentColor" stroke-width=".8"/><path d="M7 13l-1.5 4.5 2.5-1 1 1.5M13 13l1.5 4.5-2.5-1-1 1.5"/>'),
  handshake: g('<path d="M2.5 8.5l3-3 3 1.5 2.5-1.5 2.5 1 4 2.5"/><path d="M2.5 8.5l5.5 6.5a1.4 1.4 0 0 0 2-2"/><path d="M8.5 13.5l1.5 1.5a1.4 1.4 0 0 0 2-2l-1-1"/><path d="M11 12l1.5 1.5a1.4 1.4 0 0 0 2-2l-3.5-3.5"/><path d="M17.5 9l-3 3"/>'),
  flag: g('<path d="M5 17.5V3"/><path d="M5 3.5h10l-2.5 3.5L15 10.5H5"/>'),
  speaker: g('<path d="M3.5 8h3l4-3.5v11l-4-3.5h-3z"/><path d="M13.5 7.5a3.5 3.5 0 0 1 0 5M15.5 5.5a6.4 6.4 0 0 1 0 9"/>'),
  mute: g('<path d="M3.5 8h3l4-3.5v11l-4-3.5h-3z"/><path d="M13.5 8l4 4M17.5 8l-4 4"/>'),
  eye: g('<path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.4"/>'),
};

/** A rival leader's portrait: their emblem in a medallion of their colour. */
export const portrait = (emblem: string, color: string, cls = 'portrait') =>
  `<span class="${cls}" style="--fc:${color}"><svg viewBox="0 0 40 40" aria-hidden="true">${emblem}</svg></span>`;
