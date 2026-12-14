import { BUILDING_BY_ID, type Category, type Era } from '../data/buildings';
import APPROVALS from '../data/approvals.json';

/**
 * Building icons, in the style of classic city-builder emblems: a metal frame
 * whose shape says the category, an enamel field in the building's colour,
 * and a raised, polished metal symbol.
 *
 * Symbols are drawn on a 48px grid: plain shapes are the main metal, `S` the
 * darker second metal, and `D` engraved cut-outs.
 */

const S = 'fill="#fff" fill-opacity=".5"';
const D = 'fill="var(--d)"';

const P: Record<string, string> = {
  // --- Settlers ---
  hub: `<path d="M9 27l15-7 15 7v11H9z"/><rect x="19" y="30" width="10" height="8" rx="1" ${D}/>
    <rect x="13" y="10" width="22" height="2.6" rx="1.3"/><rect x="20" y="12" width="8" height="5" rx="2.5"/>
    <ellipse cx="13" cy="9.4" rx="4.2" ry="1.3" ${S}/><ellipse cx="35" cy="9.4" rx="4.2" ry="1.3" ${S}/>`,
  pier: `<circle cx="24" cy="12.5" r="3.2" fill="none" stroke="#fff" stroke-width="2.6"/><rect x="22.6" y="15.5" width="2.8" height="21" rx="1.4"/>
    <rect x="17" y="19" width="14" height="2.8" rx="1.4"/><path d="M12 27c0 6.5 5.4 11 12 11s12-4.5 12-11l-3.5 2.5M12 27l3.5 2.5" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  housing: `<path d="M10 23 24 11l14 12v2H10z"/><rect x="13" y="23" width="22" height="15" rx="1.5"/><rect x="21" y="29" width="6" height="9" rx="1" ${D}/>
    <rect x="15.5" y="26.5" width="4" height="4" rx=".8" ${D}/><rect x="28.5" y="26.5" width="4" height="4" rx=".8" ${D}/>`,
  housing2: `<rect x="13" y="11" width="22" height="27" rx="2"/>${[15, 21.5, 28].map((y) => [16.5, 22, 27.5].map((x) => `<rect x="${x}" y="${y}" width="4" height="4" rx=".8" ${D}/>`).join('')).join('')}
    <rect x="21" y="33" width="6" height="5" rx="1" ${D}/>`,
  housing3: `<rect x="11" y="16" width="13" height="22" rx="2" ${S}/><rect x="22" y="9" width="15" height="29" rx="2"/>
    ${[13, 19, 25, 31].map((y) => `<rect x="25" y="${y}" width="9" height="2.6" rx="1.3" ${D}/>`).join('')}`,
  housing4: `<path d="M24 6c3 4 5 9 5 15v17H19V21c0-6 2-11 5-15z"/><rect x="11" y="26" width="9" height="12" rx="2" ${S}/><rect x="28" y="22" width="9" height="16" rx="2" ${S}/>
    <rect x="22.5" y="16" width="3" height="16" rx="1.5" ${D}/>`,
  commons: `<path d="M10 30a14 14 0 0 1 28 0z"/><rect x="8" y="30" width="32" height="7" rx="2"/><path d="M24 16v14M17 19l4 11M31 19l-4 11" stroke="var(--d)" stroke-width="1.6"/>
    <rect x="21" y="31" width="6" height="6" rx="1" ${D}/>`,
  desal: `<path d="M24 8c5 7 9 12 9 17a9 9 0 0 1-18 0c0-5 4-10 9-17z"/><path d="M19.5 25.5a4.5 4.5 0 0 0 4.5 4.5" fill="none" stroke="var(--d)" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M8 38c3-2.4 5.5-2.4 8 0s5 2.4 8 0 5-2.4 8 0 5 2.4 8 0" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2.4" stroke-linecap="round"/>`,
  kelp: `<path d="M24 39c-1-9 3-14 1-22-1-4 0-7 2-9 1 4 2 7 1 11-2 8-1 13-1 20z"/><path d="M17 39c-2-6 0-10-2-16-1-3 0-5 1-7 1 3 2 5 2 8 0 6-1 9 1 15z" ${S}/>
    <path d="M31 39c1-6-1-9 1-14 1-2.5 3-4 4-5 0 3-1 5-2 7-1 4 0 8-1 12z" ${S}/>`,
  press: `<rect x="10" y="17" width="28" height="15" rx="4"/><rect x="18" y="17" width="4" height="15" ${D}/><path d="M27 21.5h7M27 26.5h5" stroke="var(--d)" stroke-width="2" stroke-linecap="round"/>
    <rect x="12" y="35" width="24" height="3" rx="1.5" ${S}/><rect x="12" y="11" width="24" height="3" rx="1.5" ${S}/>`,
  teaDryer: `<path d="M12 33C12 21 21 13 36 12c0 15-9 23-21 23z"/><path d="M15 34c5-6 10-11 17-17" stroke="var(--d)" stroke-width="2" stroke-linecap="round" fill="none"/>
    <path d="M14 15c-2-2 2-3 0-6M20 13c-2-2 2-3 0-6" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  dredge: `<rect x="22.5" y="8" width="3" height="14" rx="1.5"/><path d="M24 22a6 6 0 1 1-6 6" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>
    <rect x="9" y="33" width="9" height="5" rx="1.5" ${S}/><rect x="30" y="31" width="9" height="7" rx="1.5" ${S}/><rect x="16" y="6" width="16" height="3.4" rx="1.7"/>`,
  kelpForest: `<path d="M17 39c-1-8 2-12 0-19-1-4 0-7 2-9 1 4 2 6 1 10-1 7 0 11 0 18z"/><path d="M28 39c-1-10 3-15 1-23-1-3 0-6 2-8 1 4 2 7 1 11-2 8-1 13-1 20z"/>
    <circle cx="34" cy="16" r="2" ${S}/><circle cx="37" cy="10" r="1.4" ${S}/><circle cx="12" cy="20" r="1.6" ${S}/>`,
  // --- Operators ---
  fishPen: `<path d="M8 24c5-7 13-9 20-6l9-5v22l-9-5c-7 3-15 1-20-6z"/><circle cx="15" cy="22.5" r="1.8" ${D}/>
    <path d="M10 38h28" stroke="#fff" stroke-opacity=".5" stroke-width="2.4" stroke-linecap="round"/>`,
  fillet: `<path d="M7 26c4-6 11-8 17-5l7-4v18l-7-4c-6 3-13 1-17-5z"/><circle cx="13" cy="25" r="1.6" ${D}/>
    <g stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M37 9v10M32.7 11.5l8.6 5M32.7 16.5l8.6-5"/></g>`,
  algaePond: `<ellipse cx="24" cy="30" rx="15" ry="8"/><ellipse cx="24" cy="29" rx="11" ry="5" ${D}/><circle cx="20" cy="18" r="3"  ${S}/><circle cx="28" cy="13" r="2.2" ${S}/><circle cx="25" cy="22" r="1.6" ${S}/>`,
  fiberMill: `<rect x="12" y="10" width="24" height="4" rx="2"/><rect x="12" y="34" width="24" height="4" rx="2"/><rect x="16" y="14" width="16" height="20" rx="2" ${S}/>
    <path d="M16 18h16M16 22h16M16 26h16M16 30h16" stroke="#fff" stroke-width="1.8"/>`,
  tailor: `<path d="M18 9l-9 5 3 8 4-2v18h16V20l4 2 3-8-9-5c-1 3-3 4.5-6 4.5S19 12 18 9z"/><path d="M24 14v24" stroke="var(--d)" stroke-width="1.6" stroke-dasharray="2.5 2.5"/>`,
  brewery: `<path d="M21 8h6v6c0 2 4 4 4 8v14a2 2 0 0 1-2 2H19a2 2 0 0 1-2-2V22c0-4 4-6 4-8z"/><rect x="20" y="6" width="8" height="3" rx="1.2" ${S}/>
    <rect x="17" y="24" width="14" height="8" ${D}/><circle cx="24" cy="28" r="2.2"/>`,
  recycler: `<g fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"><path d="M35 20a12 12 0 0 0-21-4"/><path d="M13 28a12 12 0 0 0 21 4"/></g>
    <path d="M10 11l7 1-4 6zM38 37l-7-1 4-6z"/><circle cx="24" cy="24" r="3.5" ${S}/>`,
  medBay: `<circle cx="24" cy="24" r="15"/><path d="M21 15h6v6h6v6h-6v6h-6v-6h-6v-6h6z" ${D}/>`,
  stormWall: `<path d="M24 7l14 5v10c0 9-6 15-14 19-8-4-14-10-14-19V12z"/><path d="M26 14l-6 11h5l-2 9 7-12h-5z" ${D}/>`,
  reefRestorer: `<path d="M23 39V27l-6-6v-7M23 27l6-6v-8M29 21l5-3v-6M17 21l-5-4" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="17" cy="12" r="2.6"/><circle cx="29" cy="11" r="2.6"/><circle cx="34" cy="10" r="2.2"/><circle cx="12" cy="15" r="2.2"/><rect x="14" y="37" width="18" height="3" rx="1.5" ${S}/>`,
  solar: `<circle cx="35" cy="12" r="4.5" ${S}/><path d="M10 34l6-16h24l-6 16z"/><path d="M14.5 26h22M22 18l-4 16M29 18l-4 16" stroke="var(--d)" stroke-width="1.8"/>
    <rect x="22" y="34" width="4" height="5" rx="1"/>`,
  tidal: `<circle cx="24" cy="19" r="3"/><path d="M24 19c-1-6 0-10 2-12 1 4 0 8-2 12zM24 19c5 3 7 7 7 10-4-1-7-5-7-10zM24 19c-5 3-9 3-11 2 2-3 6-4 11-2z"/>
    <path d="M8 34c3-2.4 5.5-2.4 8 0s5 2.4 8 0 5-2.4 8 0 5 2.4 8 0" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2.6" stroke-linecap="round"/>`,
  // --- Specialists ---
  silicaDredge: `<path d="M7 37c4-9 10-14 17-14s13 5 17 14z"/><path d="M30 9l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6zM18 13l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" ${S}/>`,
  glassworks: `<rect x="12" y="9" width="24" height="30" rx="3"/><path d="M17 20l8-8M17 28l14-14" stroke="var(--d)" stroke-width="2.4" stroke-linecap="round"/>`,
  bioReactor: `<path d="M19 8h10M21 8v10l-9 15a3.5 3.5 0 0 0 3 5h18a3.5 3.5 0 0 0 3-5l-9-15V8" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M15.5 30h17l2.5 4.5a2 2 0 0 1-1.7 3H14.7a2 2 0 0 1-1.7-3z"/><circle cx="23" cy="24" r="1.6" ${S}/><circle cx="26" cy="20" r="1.2" ${S}/>`,
  moulding: `<circle cx="16" cy="30" r="7"/><rect x="25" y="23" width="14" height="14" rx="3" ${S}/><path d="M24 8l8 13H16z"/>`,
  filtration: `<path d="M9 10h30l-11 13v11l-8 4V23z"/><path d="M14 15h20" stroke="var(--d)" stroke-width="1.8"/><circle cx="24" cy="42" r="1.8" ${S}/>`,
  // --- Visionaries ---
  waferPlant: `<circle cx="24" cy="24" r="15"/><path d="M14 19h20M12 24h24M14 29h20M19 14v20M24 11v26M29 14v20" stroke="var(--d)" stroke-width="1.4"/><path d="M20 39h8" stroke="var(--d)" stroke-width="3"/>`,
  chipFab: `<rect x="14" y="14" width="20" height="20" rx="3"/><rect x="19" y="19" width="10" height="10" rx="1.5" ${D}/>
    <g stroke="#fff" stroke-width="2.4" stroke-linecap="round">${[19, 24, 29].map((v) => `<path d="M${v} 9v3M${v} 36v3M9 ${v}h3M36 ${v}h3"/>`).join('')}</g>`,
  podAssembly: `<circle cx="24" cy="22" r="11"/><ellipse cx="24" cy="22" rx="17" ry="4.5" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2.4"/>
    <path d="M16 20a8 8 0 0 1 8-7" stroke="var(--d)" stroke-width="2.4" stroke-linecap="round" fill="none"/><rect x="18" y="35" width="12" height="3.4" rx="1.7" ${S}/>`,
  transitHub: `<path d="M15 10h18a5 5 0 0 1 5 5v14a5 5 0 0 1-5 5H15a5 5 0 0 1-5-5V15a5 5 0 0 1 5-5z"/><rect x="14" y="14" width="20" height="8" rx="2" ${D}/>
    <circle cx="17" cy="28" r="2" ${D}/><circle cx="31" cy="28" r="2" ${D}/><path d="M15 34l-4 5M33 34l4 5" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`,
  // --- Ember Reach ---
  reefHut: `<path d="M24 8L8 24h32z"/><rect x="12" y="24" width="24" height="14" rx="2" ${S}/><rect x="20.5" y="28" width="7" height="10" rx="3.5"/>`,
  ventHouse: `<path d="M10 24L24 12l14 12z"/><rect x="13" y="24" width="22" height="14" rx="1.5"/><rect x="21" y="30" width="6" height="8" rx="1" ${D}/>
    <path d="M31 12c-2-2 2-3 0-6M36 13c-2-2 2-3 0-6" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  prayerSpire: `<rect x="21" y="5" width="6" height="4" rx="2" ${S}/><path d="M18 11h12l-2 4h-8z"/><rect x="18" y="16" width="12" height="13" rx="3"/>
    <path d="M24 19c2 2.5 2.6 4 2.6 5.2a2.6 2.6 0 0 1-5.2 0c0-1.2.6-2.7 2.6-5.2z" ${D}/><path d="M17 30h14l3 8H14z"/>`,
  coralGarden: `<path d="M24 34V22l-5-5v-6M24 22l5-5v-5" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="19" cy="10" r="2.5"/><circle cx="29" cy="11" r="2.5"/>
    <path d="M8 38c3-2.4 5.5-2.4 8 0s5 2.4 8 0 5-2.4 8 0 5 2.4 8 0" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2.6" stroke-linecap="round"/>`,
  bakery: `<path d="M9 30c0-9 7-15 15-15s15 6 15 15a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4z"/><path d="M18 19l-3 7M25 17l-2 8M32 20l-3 6" stroke="var(--d)" stroke-width="2.2" stroke-linecap="round"/>`,
  saltcanePlot: `<g stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M16 39V12M24 39V8M32 39V14"/></g>
    <g stroke="var(--d)" stroke-width="1.4"><path d="M14.5 20h3M14.5 29h3M22.5 16h3M22.5 25h3M22.5 33h3M30.5 22h3M30.5 31h3"/></g>
    <path d="M16 14c-4-1-6-4-6-6 3 0 5 2 6 6zM32 16c4-1 6-4 6-6-3 0-5 2-6 6z" ${S}/>`,
  distillery: `<circle cx="20" cy="27" r="11"/><path d="M17 16V11h6v5"/><path d="M23 12c6 0 10 2 12 7v15" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M35 36c1.6 2 2 3 2 3.6a2 2 0 0 1-4 0c0-.6.4-1.6 2-3.6z" ${S}/><rect x="13" y="25" width="14" height="3" rx="1.5" ${D}/>`,
  gelPond: `<rect x="11" y="13" width="26" height="24" rx="7"/><g stroke="var(--d)" stroke-width="2" stroke-linecap="round"><path d="M24 18v14M18 21.5l12 7M18 28.5l12-7"/></g>`,
  suitWorks: `<circle cx="24" cy="21" r="13"/><rect x="16" y="15" width="16" height="11" rx="5.5" ${D}/><path d="M19 17.5a4 4 0 0 1 3.5-1" stroke="#fff" stroke-opacity=".6" stroke-width="1.6" stroke-linecap="round" fill="none"/>
    <path d="M14 33h20l2 5H12z" ${S}/>`,
  clinic: `<path d="M24 39S9 30 9 19a7.5 7.5 0 0 1 15-3 7.5 7.5 0 0 1 15 3c0 11-15 20-15 20z"/><path d="M22 17h4v5h5v4h-5v5h-4v-5h-5v-4h5z" ${D}/>`,
  ventTap: `<path d="M24 7c5 6 9 10 9 16a9 9 0 0 1-18 0c0-4 2-7 4-9 0 3 1 5 3 6 0-5 0-9 2-13z"/><path d="M24 24c2 2.4 3 4 3 5.4a3 3 0 0 1-6 0c0-1.4 1-3 3-5.4z" ${D}/>
    <rect x="9" y="35" width="30" height="4" rx="2" ${S}/>`,
  sifter: `<path d="M8 20h32l-4 12a4 4 0 0 1-4 3H16a4 4 0 0 1-4-3z"/><g ${D}>${[16, 22, 28, 34].map((x) => `<circle cx="${x - 2}" cy="26" r="1.3"/>`).join('')}</g>
    <path d="M24 7l5 5-5 5-5-5z" ${S}/>`,
  coffeeFarm: `<ellipse cx="24" cy="24" rx="11" ry="15" transform="rotate(30 24 24)"/><path d="M17 33c5-4 2-12 14-18" stroke="var(--d)" stroke-width="2.4" stroke-linecap="round" fill="none"/>`,
  roastery: `<path d="M10 20h24v8a10 10 0 0 1-10 10h-4a10 10 0 0 1-10-10z"/><path d="M34 23h2a4 4 0 0 1 0 8h-3" fill="none" stroke="#fff" stroke-width="3"/>
    <path d="M17 15c-2-2.4 2-3.6 0-7M23 15c-2-2.4 2-3.6 0-7M29 15c-2-2.4 2-3.6 0-7" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  // --- Tools ---
  walkway: `<path d="M17 9h14l7 30H10z"/><path d="M24 12v4M24 21v5M24 31v6" stroke="var(--d)" stroke-width="2.4" stroke-linecap="round"/>`,
  demolish: `<path d="M27 9l12 12-4 4-12-12z"/><path d="M25 16L10 31l7 7 15-15" ${S}/><rect x="8" y="35" width="16" height="4" rx="2"/>`,
};

type Metal = [string, string, string, string];
const METAL: Record<string, Metal> = {
  bronze: ['#f6dcaa', '#c98f4f', '#7b4a24', '#d9a46a'],
  steel: ['#f1f6f9', '#a8b7c1', '#56636c', '#b4c3cc'],
  dark: ['#d7dee2', '#7d8b94', '#3b454c', '#8f9ea7'],
  gold: ['#fff3c4', '#eabd52', '#8e5f17', '#e2b04a'],
  silver: ['#ffffff', '#d6ebf5', '#7ea4ba', '#c4e2f1'],
};

/** Frame metal and symbol metal by era. */
const ERA_METALS: Record<Era, [string, string]> = {
  settlers: ['bronze', 'silver'],
  operators: ['steel', 'silver'],
  specialists: ['steel', 'gold'],
  visionaries: ['gold', 'silver'],
  reefborn: ['bronze', 'gold'],
  ventkeepers: ['dark', 'gold'],
};

/** Shift a hex colour toward white (t > 0) or black (t < 0). */
function shade(hex: string, t: number) {
  const n = parseInt(hex.replace('#', ''), 16);
  const ch = (v: number) => Math.round(t > 0 ? v + (255 - v) * t : v * (1 + t));
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(ch);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Make a colour richer: push it away from grey. */
function enamel(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const avg = (c[0] + c[1] + c[2]) / 3;
  const [r, g, b] = c.map((v) => Math.max(0, Math.min(255, Math.round(avg + (v - avg) * 1.5))));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

const grad = (id: string, m: Metal, y1: number, y2: number) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${y1}" x2="0" y2="${y2}">
    <stop offset="0" stop-color="${m[0]}"/><stop offset=".45" stop-color="${m[1]}"/><stop offset=".8" stop-color="${m[2]}"/><stop offset="1" stop-color="${m[3]}"/></linearGradient>`;

/** Raised metal: a soft bevel highlight plus a drop shadow. */
const bevel = (id: string, depth: number, shadow: number) =>
  `<filter id="${id}" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation="${depth * 0.5}" result="b"/>
    <feSpecularLighting in="b" surfaceScale="${depth}" specularConstant=".85" specularExponent="16" lighting-color="#fff" result="s"><feDistantLight azimuth="235" elevation="42"/></feSpecularLighting>
    <feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/>
    <feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k2="1" k3=".7" result="lit"/>
    <feGaussianBlur in="SourceAlpha" stdDeviation="${shadow}" result="sb"/><feOffset in="sb" dy="${shadow * 1.2}" result="so"/>
    <feFlood flood-color="#000" flood-opacity=".6"/><feComposite in2="so" operator="in" result="sh"/>
    <feMerge><feMergeNode in="sh"/><feMergeNode in="lit"/></feMerge></filter>`;

/** Frame outline and the field inside it, on a 64px grid. */
function frame(cat: Category | 'tool' | 'cog' | 'medal'): { outer: string; field: string; extra: string } {
  switch (cat) {
    case 'cog': {
      // A machined gear: twelve teeth round a thick ring.
      const teeth = Array.from({ length: 12 }, (_, i) => `<rect x="28.6" y="2.6" width="6.8" height="7" rx="1.4" transform="rotate(${i * 30} 32 32)" fill="url(#fm)"/>`).join('');
      const bolts = [45, 135, 225, 315].map((a) => {
        const r = (a * Math.PI) / 180;
        return `<circle cx="${(32 + Math.cos(r) * 24.6).toFixed(1)}" cy="${(32 + Math.sin(r) * 24.6).toFixed(1)}" r="1.3" fill="#000" fill-opacity=".35"/>`;
      }).join('');
      return { outer: `${teeth}<circle cx="32" cy="32" r="26.5" fill="url(#fm)"/>`, field: `<circle cx="32" cy="32" r="21.8"/>`, extra: bolts };
    }
    case 'medal': {
      // A porthole: a smooth cast rim, eight bolt heads, and a stepped inner bezel.
      const bolts = Array.from({ length: 8 }, (_, i) => {
        const t = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const x = (32 + Math.cos(t) * 26.4).toFixed(2), y = (32 + Math.sin(t) * 26.4).toFixed(2);
        return `<circle cx="${x}" cy="${y}" r="1.9" fill="#000" fill-opacity=".35"/><circle cx="${x}" cy="${(+y - 0.35).toFixed(2)}" r="1.45" fill="url(#fm)"/><circle cx="${(+x - 0.4).toFixed(2)}" cy="${(+y - 0.8).toFixed(2)}" r=".45" fill="#fff" fill-opacity=".7"/>`;
      }).join('');
      return {
        outer: `<circle cx="32" cy="32" r="29.6" fill="url(#fm)"/>`,
        field: `<circle cx="32" cy="32" r="21.6"/>`,
        extra: `<circle cx="32" cy="32" r="23.6" fill="none" stroke="url(#fm)" stroke-width="2.6"/><circle cx="32" cy="32" r="24.9" fill="none" stroke="#000" stroke-opacity=".4" stroke-width=".7"/><circle cx="32" cy="32" r="22.3" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".6"/>${bolts}`,
      };
    }
    case 'core': {
      const rope = `<circle cx="32" cy="32" r="26.5" fill="none" stroke="url(#fm)" stroke-width="5.5"/>
        <circle cx="32" cy="32" r="26.5" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="5.5" stroke-dasharray="1.6 2.6"/>`;
      return { outer: rope, field: `<circle cx="32" cy="32" r="23.6"/>`, extra: '' };
    }
    case 'housing': {
      const d = 'M11 24C11 15 17 10 25 10h14c8 0 14 5 14 14v21c0 6-4 10-10 10H21c-6 0-10-4-10-10z';
      const shell = `<path d="M32 3c-5 0-9 3.5-9 7.5h18C41 6.5 37 3 32 3z" fill="url(#fm)"/><path d="M32 4v6M28 5l1.5 5.5M36 5l-1.5 5.5" stroke="#000" stroke-opacity=".3" stroke-width=".9"/>`;
      return { outer: `<path d="${d}" fill="url(#fm)"/>${shell}`, field: `<path d="M14.5 24.5c0-7 4.6-11 11-11h13c6.4 0 11 4 11 11v20c0 4.4-3 7-7 7H21.5c-4 0-7-2.6-7-7z"/>`, extra: '' };
    }
    case 'service': {
      const d = 'M32 9l21 7v15c0 13-9 22-21 27C20 53 11 44 11 31V16z';
      const trident = `<path d="M32 1.5v9M27.5 3.5v3.5c0 2 2 3 4.5 3s4.5-1 4.5-3V3.5" fill="none" stroke="url(#fm)" stroke-width="2.4" stroke-linecap="round"/>`;
      return { outer: `<path d="${d}" fill="url(#fm)"/>${trident}`, field: `<path d="M32 13l17.5 5.8V31c0 11-7.6 18.6-17.5 23C22.1 49.6 14.5 42 14.5 31V18.8z"/>`, extra: '' };
    }
    case 'production': {
      const rivets = [[15, 15], [49, 15], [15, 49], [49, 49]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.1" fill="url(#fm)" stroke="#000" stroke-opacity=".35" stroke-width=".6"/>`).join('');
      return { outer: `<rect x="8" y="8" width="48" height="48" rx="10" fill="url(#fm)"/>`, field: `<rect x="12" y="12" width="40" height="40" rx="7"/>`, extra: rivets };
    }
    case 'power': {
      const hex = (r: number) => Array.from({ length: 6 }, (_, i) => {
        const a = Math.PI / 6 + (i * Math.PI) / 3;
        return `${(32 + Math.cos(a) * r).toFixed(2)},${(32 + Math.sin(a) * r).toFixed(2)}`;
      }).join(' ');
      return { outer: `<polygon points="${hex(28)}" fill="url(#fm)" stroke="url(#fm)" stroke-width="3" stroke-linejoin="round"/>`, field: `<polygon points="${hex(23.5)}" stroke-linejoin="round"/>`, extra: '' };
    }
    case 'eco': {
      // Two leafy branches curving up from the bottom, like a wreath.
      let leaves = '';
      for (let t = 0; t < 6; t++) {
        const a = ((252 - t * 23) * Math.PI) / 180;
        const x = 32 + Math.cos(a) * 27.5, y = 32 - Math.sin(a) * 27.5;
        const rot = (Math.atan2(-Math.sin(a), Math.cos(a)) * 180) / Math.PI + 28;
        for (const [px, r] of [[x, rot], [64 - x, -rot]] as [number, number][]) {
          leaves += `<ellipse cx="${px.toFixed(1)}" cy="${y.toFixed(1)}" rx="2.7" ry="6" transform="rotate(${r.toFixed(0)} ${px.toFixed(1)} ${y.toFixed(1)})" fill="url(#fm)"/>`;
        }
      }
      return { outer: `${leaves}<circle cx="32" cy="32" r="24.5" fill="url(#fm)"/>`, field: `<circle cx="32" cy="32" r="21"/>`, extra: '' };
    }
    default:
      return { outer: `<circle cx="32" cy="32" r="26" fill="url(#fm)"/>`, field: `<circle cx="32" cy="32" r="22.5"/>`, extra: '' };
  }
}

const TOOL_COLOR: Record<string, string> = { walkway: '#4f6a78', demolish: '#b0473a' };
const cache = new Map<string, string>();

/** The SVG markup of a building's icon. */
export function buildingIconSvg(id: string, opt: { frame?: Category | 'tool' | 'cog' | 'medal'; motif?: Motif; better?: boolean } = {}) {
  const def = BUILDING_BY_ID[id];
  const tool = !def;
  const [fMetal, sMetal] = tool ? ['steel', 'silver'] : ERA_METALS[def.era];
  const base = enamel(TOOL_COLOR[id] ?? def?.accent ?? '#4a7a8a');
  const deep = shade(base, -0.62);
  const engrave = shade(base, -0.7);
  const f = frame(opt.frame ?? (tool ? 'tool' : def.category));
  const body = ((opt.better ? P2[id] : undefined) ?? P[id] ?? `<rect x="12" y="12" width="24" height="24" rx="5"/>`)
    .replaceAll('fill="#fff" fill-opacity=".5"', 'fill="url(#sm2)"')
    .replaceAll('stroke="#fff" stroke-opacity=".6"', 'stroke="url(#sm2)"')
    .replaceAll('stroke="#fff" stroke-opacity=".5"', 'stroke="url(#sm2)"')
    .replaceAll('stroke="#fff"', 'stroke="url(#sm)"')
    .replaceAll('fill="#fff"', 'fill="url(#sm)"')
    .replaceAll('var(--d)', engrave);
  const sm = METAL[sMetal];
  const sm2: Metal = [shade(sm[1], 0), shade(sm[2], 0.1), shade(sm[2], -0.25), sm[2]];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    ${grad('fm', METAL[fMetal], 4, 60)}${grad('sm', sm, 8, 40)}${grad('sm2', sm2, 8, 40)}
    <radialGradient id="en" cx=".5" cy=".32" r=".75"><stop offset="0" stop-color="${shade(base, 0.12)}"/><stop offset=".55" stop-color="${shade(base, -0.25)}"/><stop offset="1" stop-color="${deep}"/></radialGradient>
    ${bevel('fb', 2.2, 1.2)}${bevel('sb', 2.6, 1.1)}
    <filter id="in" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.2"/></filter>
  </defs>
  <g filter="url(#fb)">${f.outer}${f.extra}</g>
  <g fill="url(#en)">${f.field}</g>
  ${opt.motif ? `<g clip-path="url(#fc)" fill="none" stroke="${shade(base, -0.55)}" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round">${MOTIFS[opt.motif]}</g>
  <g clip-path="url(#fc)"><ellipse cx="32" cy="14" rx="22" ry="11" fill="#fff" fill-opacity=".09"/></g>` : ''}
  <g fill="none" stroke="#000" stroke-opacity=".55" stroke-width="3" filter="url(#in)" clip-path="url(#fc)">${f.field}</g>
  <clipPath id="fc">${f.field}</clipPath>
  <g filter="url(#sb)"><g fill="url(#sm)" transform="translate(32 32.5) scale(.98) translate(-24 -24)">${body}</g></g>
</svg>`;
}

/**
 * Badge icons: every building gets the same round brass medallion, a deep
 * enamel field, a thin inner ring in its category colour, and an ivory
 * pictogram. Same frame for all, so the symbol alone carries the meaning.
 */
const P2: Record<string, string> = {
  // A drone carrying a crate: logistics.
  hub: `<rect x="15" y="27" width="18" height="12" rx="1.5"/><path d="M15 31h18M24 27v12" stroke="var(--d)" stroke-width="1.6"/>
    <path d="M24 17v10" stroke="#fff" stroke-width="2"/><rect x="17" y="13" width="14" height="5" rx="2.5"/>
    <rect x="8" y="10" width="11" height="2.4" rx="1.2" ${S}/><rect x="29" y="10" width="11" height="2.4" rx="1.2" ${S}/>`,
  // A piston pressing a block, with drops below: a press.
  press: `<rect x="14" y="7" width="20" height="4" rx="2" ${S}/><rect x="21.5" y="11" width="5" height="9"/><rect x="13" y="20" width="22" height="5" rx="1.5"/>
    <rect x="15" y="27" width="18" height="7" rx="2"/><path d="M19 37c1.4 2 2 3 2 3.6a2 2 0 0 1-4 0c0-.6.6-1.6 2-3.6zM29 37c1.4 2 2 3 2 3.6a2 2 0 0 1-4 0c0-.6.6-1.6 2-3.6z" ${S}/>`,
  // A hook under a gear: salvage.
  dredge: `<circle cx="24" cy="14" r="7"/><circle cx="24" cy="14" r="2.6" ${D}/>
    ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<rect x="22.6" y="4.5" width="2.8" height="4" rx=".8" transform="rotate(${a} 24 14)"/>`).join('')}
    <path d="M24 21v9a5 5 0 1 1-5-5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
  // A fish steak and a blade: fillet.
  fillet: `<path d="M8 27c4-6 10-8 16-5l6-4v16l-6-4c-6 3-12 1-16-3z"/><path d="M17 21v13" stroke="var(--d)" stroke-width="2"/><circle cx="12.5" cy="25.5" r="1.4" ${D}/>
    <path d="M33 8l7 2-10 14-3-2z" ${S}/>`,
  // A thread spool: fibre.
  fiberMill: `<rect x="13" y="9" width="22" height="4" rx="2"/><rect x="13" y="35" width="22" height="4" rx="2"/><rect x="17" y="13" width="14" height="22" ${S}/>
    <path d="M17 16l14 4M17 21l14 4M17 26l14 4M17 31l14 3" stroke="#fff" stroke-width="2"/><path d="M31 24c5 1 8 5 7 11" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`,
  // A pod with a canopy and fins: transport pods.
  podAssembly: `<path d="M8 28c0-6 6-10 16-10s16 4 16 10c0 3-3 5-6 5H14c-3 0-6-2-6-5z"/><path d="M17 18c1-4 4-6 7-6s6 2 7 6z" ${S}/>
    <circle cx="15" cy="34" r="3" ${D}/><circle cx="33" cy="34" r="3" ${D}/><path d="M10 40h28" stroke="#fff" stroke-opacity=".6" stroke-width="2.4" stroke-linecap="round"/>`,
  // A dome hut with fins.
  reefHut: `<path d="M10 30a14 13 0 0 1 28 0z"/><rect x="9" y="30" width="30" height="8" rx="1.5"/><rect x="20.5" y="29" width="7" height="9" rx="3.5" ${D}/>
    <path d="M15 22l-2 16M33 22l2 16" stroke="var(--d)" stroke-width="1.6"/>`,
};

/** Engraved patterns cut into the enamel behind the symbol. */
type Motif = 'waves' | 'rays' | 'grid' | 'stars' | 'rings';
const MOTIFS: Record<Motif, string> = {
  waves: [44, 49.5, 55].map((y) => `<path d="M2 ${y}c4-2.6 8-2.6 12 0s8 2.6 12 0 8-2.6 12 0 8 2.6 12 0 8-2.6 12 0"/>`).join(''),
  rays: Array.from({ length: 13 }, (_, i) => {
    const a = (90 + (i - 6) * 13) * (Math.PI / 180);
    return `<path d="M32 4L${(32 + Math.cos(a) * 70).toFixed(1)} ${(4 + Math.sin(a) * 70).toFixed(1)}" stroke-opacity=".5"/>`;
  }).join(''),
  grid: Array.from({ length: 10 }, (_, i) => `<path d="M${8 + i * 5.4} 0v64M0 ${8 + i * 5.4}h64" stroke-opacity=".35" stroke-width=".7"/>`).join(''),
  stars: [[17, 18], [46, 16], [13, 37], [51, 40], [24, 50], [41, 52], [32, 12]].map(([x, y], i) => `<path d="M${x} ${y - 1.6 - (i % 2)}v${3.2 + (i % 2) * 2}M${x - 1.6 - (i % 2)} ${y}h${3.2 + (i % 2) * 2}"/>`).join(''),
  rings: [9, 14, 19, 24].map((r) => `<circle cx="32" cy="60" r="${r * 1.6}" stroke-opacity=".45"/>`).join(''),
};

/**
 * Option A, "Crest": the enamel-and-metal style, with a frame chosen for what
 * the building is (sea life in a kelp wreath, machines in a gear, power in a
 * hex, homes under a shell, services on a shield, works on a riveted plate,
 * the harbour in rope) and a pattern engraved behind the symbol.
 */
const THEME: Record<string, [Category | 'cog', Motif]> = {};
const theme = (ids: string, frame: Category | 'cog', motif: Motif) => { for (const id of ids.split(' ')) THEME[id] = [frame, motif]; };
theme('kelp kelpForest reefRestorer coralGarden algaePond filtration stormWall', 'eco', 'waves');
theme('saltcanePlot coffeeFarm teaDryer', 'eco', 'rays');
theme('solar tidal ventTap', 'power', 'rays');
theme('housing housing2 housing3 housing4 reefHut ventHouse', 'housing', 'stars');
theme('commons medBay clinic prayerSpire transitHub', 'service', 'rays');
theme('bioReactor glassworks waferPlant chipFab moulding tailor brewery distillery bakery roastery suitWorks fillet gelPond podAssembly', 'production', 'grid');
theme('press dredge recycler sifter silicaDredge fiberMill', 'cog', 'grid');
theme('hub pier desal fishPen', 'core', 'rings');

export function crestIconSvg(id: string, variant: 'a' | 'b') {
  const [f, motif] = THEME[id] ?? ['tool', 'grid'];
  return buildingIconSvg(id, { frame: variant === 'a' ? (f as Category | 'cog') : 'medal', motif, better: true });
}

const approvedIcons = (APPROVALS as { icons: Record<string, string> }).icons;

export type IconStyle = 'old' | 'a' | 'b' | 'auto';
/** A data URL of a building's icon, for <img>. 'auto' follows the review page. */
export function buildingIconDataUrl(id: string, style: IconStyle = 'auto') {
  const pick = style === 'auto' ? approvedIcons[id] : style;
  const v = pick === 'a' || pick === 'b' ? pick : 'old';
  const key = `${id}:${v}`;
  let url = cache.get(key);
  if (!url) {
    url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(v === 'old' ? buildingIconSvg(id) : crestIconSvg(id, v))}`;
    cache.set(key, url);
  }
  return url;
}

export const ICON_IDS = Object.keys(P);
