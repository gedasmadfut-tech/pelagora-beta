import { ERAS, REGION_NAMES, WALKWAY_COST, buildableIn, type BuildingDef, type Category, type Era, type Region } from '../data/buildings';
import { notify, quickLine } from './notify';
import { POWER_RADIUS, PRODUCERS, SERVICE_RADIUS, TIERS } from '../data/economy';
import { GOODS, GOOD_IDS, type Good } from '../data/goods';
import { costText, type Mode } from '../input/builder';
import type { TimeOfDay } from '../render/environment';
import type { Economy, InspectView } from '../sim/economy';
import type { goalState } from '../sim/goals';
import { depositName } from '../world/world';
import './charts.js';
import { History } from './history';
import { GL, TIER_HOUSE, buildingIcon, goodIcon } from './icons';
import { CommCard, DiplomacyPanel, type DiploAction } from './diplomacyPanel';
import { LeaderBar } from './leaderBar';
import type { DiplomacyView } from '../sim/diplomacy';
import type { FactionId } from '../data/diplomacy';

export type Quality = 'high' | 'balanced' | 'low';

export interface HudActions {
  setMode(mode: Mode): void;
  setTime(t: TimeOfDay): void;
  setSpeed(speed: number): void;
  setQuality(q: Quality): void;
  resetLayout(): void;
  closeInspector(): void;
  upgradeSelected(): void;
  upgradeAll(): void;
  holdTier(tier: string): void;
  ecoMap(): void;
  togglePause(): void;
  setTab(era: Era): void;
  setRegion(region: Region): void;
  route(action: RouteAction): void;
  diplo(action: DiploAction): void;
}

export type RouteAction =
  | { kind: 'buyShip' } | { kind: 'sellShip'; ship: number }
  | { kind: 'addRoute' } | { kind: 'removeRoute'; route: number }
  | { kind: 'addStop'; route: number; island: string } | { kind: 'removeStop'; route: number; stop: number }
  | { kind: 'toggleGood'; route: number; stop: number; mode: 'load' | 'unload'; good: Good }
  | { kind: 'assign'; ship: number; route: number | null };

export interface RoutesView {
  /** Changes whenever the panel's structure must be redrawn. */
  key: string;
  shipCost: number;
  islands: { id: string; name: string; region: Region }[];
  /** Islands whose pier has no walkway to a Logistics Hub yet. */
  unlinked: { id: string; name: string }[];
  routes: { id: number; name: string; stops: { island: string; name: string; load: Good[]; unload: Good[]; ok: boolean }[] }[];
  ships: { id: number; name: string; route: number | null; status: string; cargo: string }[];
}

type IslandView = ReturnType<Economy['islandView']>;

export interface OceanView {
  region: string;
  health: number;
  target: number;
  blooming: boolean;
  /** Biggest effects on the target, signed. */
  impacts: { name: string; count: number; total: number }[];
  /** Short note on what health is doing to the region right now. */
  effect: string;
}

export interface ForecastView {
  enabled: boolean;
  season: string;
  seasonLeft: number;
  storm: { where: string; active: boolean; seconds: number } | null;
  damaged: number;
}
type GoalView = ReturnType<typeof goalState>;

/** Views reachable from the left edge, each with its own hash route. */
type View = 'city' | 'diplomacy' | 'routes' | 'stats' | 'settings' | 'help';
const VIEWS: { id: Exclude<View, 'city'>; label: string; key?: string }[] = [
  { id: 'diplomacy', label: 'Diplomacy', key: 'P' },
  { id: 'routes', label: 'Trade routes', key: 'T' },
  { id: 'stats', label: 'City stats' },
  { id: 'settings', label: 'Settings' },
  { id: 'help', label: 'Controls', key: 'H' },
];

const CATEGORY_NAMES: Record<Category, string> = {
  core: 'Logistics', housing: 'Residences', service: 'Public services', production: 'Production', power: 'Power', eco: 'Ecology',
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const fmt = (n: number) => Math.round(n).toLocaleString();
const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString();
const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

/** Ocean Health tone: healthy, strained, polluted. */
const oceanTone = (h: number) => (h >= 70 ? 'good' : h >= 45 ? 'strained' : 'bad');

/** A price: the credit glyph, the amount, then any materials with their icons. */
const priceHtml = (def: BuildingDef) =>
  `<span class="price"><span class="cr">${GL.coin}</span><span class="num">${def.cost.toLocaleString()}</span></span>` +
  Object.entries(def.materials ?? {}).map(([g, n]) => `<span class="price">${goodIcon(g as Good, 'gico sm')}<span class="num">${n}</span></span>`).join('');

/**
 * Heads-up display in the manner of a classic island builder: a finance bar
 * top left, the island's goods top centre with its name tab hanging below,
 * time controls top right, an icon strip on the left edge, the island card
 * bottom left, the build menu bottom centre and an info card bottom right.
 */
export class Hud {
  private readonly credits: HTMLElement;
  private readonly net: HTMLElement;
  private readonly pop: HTMLElement;
  private readonly hintEl: HTMLElement;
  private readonly notice: HTMLElement;
  private readonly info: HTMLElement;
  private readonly fps: HTMLElement;
  private readonly isleGoods: HTMLElement;
  private readonly isleTab: HTMLButtonElement;
  private readonly isleTier: HTMLElement;
  private readonly islePop: HTMLElement;
  private readonly card: HTMLElement;
  private readonly inspector: HTMLElement;
  private readonly goals: HTMLElement;
  private readonly goalsBody: HTMLElement;
  private readonly goalsCount: HTMLElement;
  private readonly goalsLink: HTMLButtonElement;
  private lastGoals = '';
  private readonly buttons = new Map<string, HTMLButtonElement>();
  private readonly timeButtons = new Map<TimeOfDay, HTMLButtonElement>();
  private readonly speedButtons = new Map<number, HTMLButtonElement>();
  private readonly qualityButtons = new Map<Quality, HTMLButtonElement>();
  private noticeTimer = 0;
  private lastIsle = '';
  private finBar!: HTMLElement;
  private clockBar!: HTMLElement;
  private isleBar!: HTMLElement;
  private lastIslePop = '';
  private lastCard = '';
  private lastInspect = '';
  private readonly tabs = new Map<Era, HTMLButtonElement>();
  private readonly tiles: HTMLElement;
  private readonly cats: HTMLElement;
  private tab: Era = 'settlers';
  private unlocked: (era: Era) => boolean = () => true;
  private lockedReason: (id: string) => string | null = () => null;
  private lastUnlocks = '';
  private mode: Mode = { kind: 'select' };
  private hovered: string | null = null;
  private readonly weather: HTMLElement;
  private ocean: OceanView | null = null;
  private readonly oceanCell: HTMLButtonElement;
  private readonly oceanPop: HTMLElement;
  private readonly tideFill: HTMLElement;
  private region: Region = 'shallows';
  private readonly regionButtons = new Map<Region, HTMLButtonElement>();
  private readonly routesBody: HTMLElement;
  private lastRoutesKey = '';
  private view: View = 'city';
  private readonly drawers = new Map<View, HTMLElement>();
  private readonly railLinks = new Map<View, HTMLAnchorElement>();
  private readonly statsBody: HTMLElement;
  private readonly history = new History(60, 10);
  private playTime = 0;
  private lastFrame = performance.now();
  private speed = 1;
  private lastPop: number | null = null;
  private newResidents = 0;
  private econ = { credits: 0, net: 0, pop: 0 };
  private stock: Partial<Record<Good, number>> = {};
  private readonly mandateCell: HTMLButtonElement;
  private readonly diploPanel: DiplomacyPanel;
  private readonly leaders: LeaderBar;
  private readonly comm: CommCard;
  private readonly voiceButtons = new Map<boolean, HTMLButtonElement>();

  constructor(root: HTMLElement, mapName: string, private readonly actions: HudActions) {
    // --- Top left: finances ----------------------------------------------------------
    const fin = el('section', 'panel bar fin');
    fin.setAttribute('aria-label', 'Finances');
    const medal = el('div', 'medal', `<img src="${import.meta.env.BASE_URL}brand/pelagora-wave-mark.svg" alt="">`);
    medal.title = `PELAGORA · ${mapName}`;
    const creditsCell = el('div', 'cell', `<span class="cell-ico gold">${GL.coin}</span>`);
    this.credits = el('span', 'value num', '–');
    this.net = el('span', 'delta num', '');
    creditsCell.append(this.credits, this.net);
    creditsCell.title = 'Credits';
    this.pop = el('div', 'cell pop', `<span class="cell-ico">${GL.people}</span><span class="value num">–</span>`);
    this.oceanCell = el('button', 'cell ocean');
    this.oceanCell.type = 'button';
    this.oceanCell.setAttribute('aria-expanded', 'false');
    this.oceanCell.setAttribute('aria-controls', 'ocean-pop');
    this.oceanCell.innerHTML = `<span class="cell-ico sea">${GL.wave}</span><span class="value num">–</span>`;
    this.oceanCell.onclick = () => this.toggleOceanPop();
    const tide = el('div', 'tideline');
    tide.setAttribute('aria-hidden', 'true');
    this.tideFill = el('div', 'tide-fill');
    tide.append(this.tideFill);
    this.oceanCell.append(tide);
    this.mandateCell = el('button', 'cell mandate-cell');
    this.mandateCell.type = 'button';
    this.mandateCell.title = 'Mandate: earned from your population, spent on claims, bids and Council votes (P)';
    this.mandateCell.innerHTML = `<span class="cell-ico mandate">${GL.mandate}</span><span class="value num">–</span><span class="delta num"></span>`;
    this.mandateCell.onclick = () => this.go(this.view === 'diplomacy' ? 'city' : 'diplomacy');
    this.finBar = fin;
    fin.append(medal, creditsCell, el('span', 'sep'), this.mandateCell, el('span', 'sep'), this.pop, el('span', 'sep'), this.oceanCell);

    this.oceanPop = el('section', 'panel pop-card ocean-pop');
    this.oceanPop.id = 'ocean-pop';
    this.oceanPop.setAttribute('aria-label', 'Ocean Health details');
    this.oceanPop.hidden = true;
    this.oceanPop.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-action="ecomap"]')) actions.ecoMap();
    });

    // --- Top centre: island goods with the name tab hanging below ---------------------
    const isle = el('section', 'isle');
    isle.setAttribute('aria-label', 'Island');
    const isleBar = el('div', 'panel bar isle-bar');
    this.isleBar = isleBar;
    window.addEventListener('resize', () => this.fitStrip());
    this.isleTier = el('div', 'medal tier');
    this.isleGoods = el('div', 'isle-goods');
    isleBar.append(this.isleTier, this.isleGoods, el('div', 'medal hubmedal', buildingIcon('hub', 'obj')));
    this.isleTab = el('button', 'isle-tab') as HTMLButtonElement;
    this.isleTab.type = 'button';
    this.isleTab.setAttribute('aria-expanded', 'false');
    this.isleTab.setAttribute('aria-controls', 'isle-pop');
    this.isleTab.onclick = () => this.toggleIslePop();
    this.islePop = el('section', 'panel pop-card isle-pop');
    this.islePop.id = 'isle-pop';
    this.islePop.hidden = true;
    this.islePop.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-action="upgrade-all"]')) actions.upgradeAll();
      const hold = (e.target as HTMLElement).closest<HTMLElement>('[data-hold]');
      if (hold) actions.holdTier(hold.dataset.hold!);
    });
    isle.append(isleBar, this.isleTab, this.islePop);

    this.notice = el('div', 'notice');
    this.notice.setAttribute('role', 'status');

    // --- Top right: season and game speed ---------------------------------------------
    const clockBar = el('section', 'panel bar clock');
    this.clockBar = clockBar;
    clockBar.setAttribute('aria-label', 'Season and game speed');
    this.weather = el('div', 'weather', '');
    const speed = el('div', 'speed');
    speed.setAttribute('role', 'group');
    speed.setAttribute('aria-label', 'Game speed');
    for (const [s, icon, title] of [[0, GL.pause, 'Pause (Space)'], [1, GL.play, 'Normal speed'], [2, GL.fast, 'Fast'], [4, GL.fastest, 'Fastest']] as [number, string, string][]) {
      const b = this.iconButton(icon, title);
      b.setAttribute('aria-pressed', 'false');
      b.onclick = () => actions.setSpeed(s);
      this.speedButtons.set(s, b);
      speed.append(b);
    }
    const gear = el('a', 'ibtn', GL.settings) as HTMLAnchorElement;
    gear.href = '#/settings';
    gear.setAttribute('aria-label', 'Settings');
    gear.title = 'Settings';
    clockBar.append(this.weather, el('span', 'sep'), speed, el('span', 'sep'), gear);

    // --- Left edge: icon strip ------------------------------------------------------------
    const rail = el('nav', 'panel rail');
    rail.setAttribute('aria-label', 'Views');
    this.goalsLink = this.iconButton(GL.goals, 'Goals');
    this.goalsLink.classList.add('rail-item');
    this.goalsLink.dataset.tip = 'Goals';
    this.goalsLink.onclick = () => this.setGoalsOpen(this.goals.hidden === true);
    rail.append(this.goalsLink);
    for (const v of VIEWS) {
      const a = el('a', 'rail-item', GL[v.id]);
      a.href = `#/${v.id}`;
      a.setAttribute('aria-label', v.key ? `${v.label} (${v.key})` : v.label);
      a.dataset.tip = v.key ? `${v.label} · ${v.key}` : v.label;
      a.onclick = (e) => {
        if (this.view === v.id) {
          e.preventDefault();
          this.go('city');
        }
      };
      this.railLinks.set(v.id, a);
      rail.append(a);
    }

    // --- Goals ---------------------------------------------------------------------------
    this.goals = el('section', 'panel goals');
    this.goals.setAttribute('aria-label', 'Goals');
    const goalsHead = el('div', 'goals-head');
    this.goalsCount = el('span', 'goals-count num', '');
    const goalsClose = this.iconButton(GL.close, 'Hide goals');
    goalsClose.onclick = () => this.setGoalsOpen(false);
    goalsHead.append(el('h2', 'title', 'Goals'), this.goalsCount, goalsClose);
    this.goalsBody = el('ol', 'goals-body');
    this.goals.append(goalsHead, this.goalsBody);
    this.setGoalsOpen(localStorage.getItem('pelagora.goals.collapsed') !== '1', false);

    // --- Drawers -------------------------------------------------------------------------
    const diplo = this.drawer('diplomacy', 'Diplomacy', 'Who is winning, the Council vote, and island claims. Click a leader\'s portrait (top right) to talk to them.');
    diplo.classList.add('diplo');
    this.diploPanel = new DiplomacyPanel(diplo.querySelector('.drawer-body')!, (a) => actions.diplo(a));
    this.leaders = new LeaderBar((a) => actions.diplo(a), () => this.go('diplomacy'));
    this.comm = new CommCard((f) => this.leaders.show(f));

    const routes = this.drawer('routes', 'Trade routes', 'Freighters loop through the stops in order: they unload, then load, at each Pier.');
    this.routesBody = routes.querySelector('.drawer-body')!;
    this.routesBody.addEventListener('click', (e) => this.onRoutesClick(e));
    this.routesBody.addEventListener('change', (e) => this.onRoutesChange(e));

    const stats = this.drawer('stats', 'City stats', 'Recorded from this session, one point every 10 seconds of play.');
    this.statsBody = stats.querySelector('.drawer-body')!;

    const settings = this.drawer('settings', 'Settings', 'How the world looks and runs.');
    const sBody = settings.querySelector('.drawer-body')!;
    const timeSeg = el('div', 'segmented');
    timeSeg.setAttribute('role', 'group');
    timeSeg.setAttribute('aria-labelledby', 'set-time');
    for (const [t, label] of [['dawn', 'Dawn'], ['day', 'Day'], ['dusk', 'Dusk'], ['night', 'Night']] as [TimeOfDay, string][]) {
      const b = this.segButton(label);
      b.onclick = () => actions.setTime(t);
      this.timeButtons.set(t, b);
      timeSeg.append(b);
    }
    const qualSeg = el('div', 'segmented');
    qualSeg.setAttribute('role', 'group');
    qualSeg.setAttribute('aria-labelledby', 'set-quality');
    for (const [q, label] of [['high', 'High'], ['balanced', 'Balanced'], ['low', 'Low']] as [Quality, string][]) {
      const b = this.segButton(label);
      b.onclick = () => actions.setQuality(q);
      this.qualityButtons.set(q, b);
      qualSeg.append(b);
    }
    const reset = el('button', 'btn danger', 'Clear layout and start over');
    reset.type = 'button';
    reset.onclick = () => {
      if (confirm('Clear everything you have built and start over?')) actions.resetLayout();
    };
    const field = (id: string, label: string, hint: string, control: HTMLElement) => {
      const f = el('div', 'field', `<span class="field-label" id="${id}">${label}</span>`);
      f.append(control);
      if (hint) f.append(el('span', 'field-hint', hint));
      return f;
    };
    const voiceSeg = el('div', 'segmented');
    voiceSeg.setAttribute('role', 'group');
    voiceSeg.setAttribute('aria-labelledby', 'set-voices');
    for (const [on, label] of [[true, 'On'], [false, 'Off']] as [boolean, string][]) {
      const b = this.segButton(label);
      b.onclick = () => {
        this.comm.setVoices(on);
        for (const [k, x] of this.voiceButtons) x.setAttribute('aria-pressed', String(k === on));
      };
      b.setAttribute('aria-pressed', String(this.comm.voices === on));
      this.voiceButtons.set(on, b);
      voiceSeg.append(b);
    }
    sBody.append(
      field('set-time', 'Time of day', 'Days and nights pass on their own. Pick one to skip ahead to it.', timeSeg),
      field('set-voices', 'Leader voices', 'Rival leaders read their messages aloud, using your system voices.', voiceSeg),
      field('set-quality', 'Graphics quality', 'Low turns off bloom and lowers the resolution.', qualSeg),
      field('set-reset', 'Layout', 'Removes every building on every island. This cannot be undone.', reset),
    );

    const help = this.drawer('help', 'Controls', 'Keyboard and mouse.');
    help.querySelector('.drawer-body')!.innerHTML = `<dl class="keys">
      ${[
        ['W A S D', 'Pan'], ['Q / E', 'Rotate (or middle-drag)'], ['Wheel', 'Zoom'], ['Right-drag', 'Pan'],
        ['1 – 0', 'Pick a building'], ['F / X', 'Walkway / demolish'], ['Tab', 'Next tier'], ['R', 'Rotate building'],
        ['Click', 'Inspect building'], ['Space', 'Pause'], ['P', 'Diplomacy'], ['T', 'Trade routes'], ['H', 'This list'], ['Esc', 'Cancel or close'],
      ].map(([k, v]) => `<div><dt><span class="kbd">${k}</span></dt><dd>${v}</dd></div>`).join('')}</dl>`;

    // --- Bottom left: island card --------------------------------------------------------
    this.card = el('section', 'panel card-isle');
    this.card.setAttribute('aria-label', 'Region and workforce');
    const regions = el('div', 'segmented regions');
    regions.setAttribute('role', 'group');
    regions.setAttribute('aria-label', 'Region');
    for (const r of ['shallows', 'ember'] as Region[]) {
      const b = this.segButton(REGION_NAMES[r]);
      b.onclick = () => {
        if (r === 'ember' && !this.unlocked('reefborn')) this.toast('Ember Reach opens with your first Specialists', 'info');
        else actions.setRegion(r);
      };
      this.regionButtons.set(r, b);
      regions.append(b);
    }
    this.card.append(el('div', 'card-body'), regions);

    // --- Right: building inspector ---------------------------------------------------------
    this.inspector = el('section', 'panel inspector');
    this.inspector.setAttribute('aria-label', 'Selected building');
    this.inspector.hidden = true;
    this.inspector.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-action="close"]')) actions.closeInspector();
      if (t.closest('[data-action="upgrade"]')) actions.upgradeSelected();
      if (t.closest('[data-action="pause"]')) actions.togglePause();
    });

    // --- Bottom centre: the build menu -------------------------------------------------------
    const build = el('section', 'build');
    build.setAttribute('aria-label', 'Build');
    const top = el('div', 'panel build-top');
    const tools = el('div', 'tools');
    tools.append(
      this.toolButton('walkway', 'Walkway', 'F', () => actions.setMode({ kind: 'walkway' })),
      this.toolButton('demolish', 'Demolish', 'X', () => actions.setMode({ kind: 'demolish' })),
    );
    const plate = el('div', 'plate', `${GL.hammer}<span>Construction</span>`);
    this.cats = el('div', 'cats');
    top.append(tools, plate, this.cats);
    const body = el('div', 'panel build-body');
    this.tiles = el('div', 'tiles');
    this.tiles.setAttribute('role', 'tabpanel');
    const foot = el('div', 'build-foot');
    foot.setAttribute('role', 'tablist');
    foot.setAttribute('aria-label', 'Tiers');
    for (const era of ERAS) {
      const t = el('button', 'tier-tab', '') as HTMLButtonElement;
      t.type = 'button';
      t.setAttribute('role', 'tab');
      t.onclick = () => {
        if (this.unlocked(era.id)) actions.setTab(era.id);
        else this.toast(era.id === 'reefborn' ? 'Ember Reach opens with your first Specialists' : `Unlocks with your first ${era.name}`, 'info');
      };
      this.tabs.set(era.id, t);
      foot.append(t);
    }
    body.append(this.tiles, foot);
    build.append(top, body);

    // --- Bottom right: info card ---------------------------------------------------------------
    this.info = el('aside', 'panel info');
    this.info.setAttribute('aria-live', 'polite');
    this.info.hidden = true;

    this.hintEl = el('div', 'cursor-hint');
    this.fps = el('div', 'fps num');

    root.append(fin, this.oceanPop, isle, this.notice, clockBar, rail, this.goals, ...this.drawers.values(),
      this.card, this.leaders.el, this.leaders.dialogEl, this.comm.el, this.inspector, build, this.info, this.hintEl, this.fps);

    this.renderTab();

    window.addEventListener('pointermove', (e) => {
      this.hintEl.style.transform = `translate(${e.clientX + 18}px, ${e.clientY + 16}px)`;
    });
    window.addEventListener('keydown', (e) => {
      const t = e.target;
      if (t instanceof HTMLSelectElement || t instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyT') this.go(this.view === 'routes' ? 'city' : 'routes');
      if (e.code === 'KeyP') this.go(this.view === 'diplomacy' ? 'city' : 'diplomacy');
      if (e.code === 'KeyH') this.go(this.view === 'help' ? 'city' : 'help');
      if (e.code === 'Escape') {
        if (!this.oceanPop.hidden) this.toggleOceanPop(false);
        else if (!this.islePop.hidden) this.toggleIslePop(false);
        else if (this.view !== 'city') this.go('city', true);
      }
    });
    window.addEventListener('hashchange', () => this.applyHash());
    this.applyHash();
    this.checkFonts();
  }

  /** Report whether the typefaces loaded (they fall back to system fonts if not). */
  private checkFonts() {
    if (!document.fonts) return;
    Promise.all([document.fonts.load('500 14px "Source Sans 3 Variable"'), document.fonts.load('600 16px "Crimson Pro Variable"')]).then(([sans, serif]) => {
      console.assert(sans.length > 0, 'fonts: Source Sans 3 did not load');
      console.assert(serif.length > 0, 'fonts: Crimson Pro did not load');
    }, (err) => console.assert(false, `fonts: ${err}`));
  }

  private iconButton(icon: string, label: string) {
    const b = el('button', 'ibtn', icon) as HTMLButtonElement;
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    return b;
  }

  private segButton(label: string) {
    const b = el('button', '', label) as HTMLButtonElement;
    b.type = 'button';
    b.setAttribute('aria-pressed', 'false');
    return b;
  }

  private drawer(view: View, title: string, sub: string) {
    const d = el('section', 'panel drawer');
    d.hidden = true;
    d.setAttribute('aria-labelledby', `drawer-${view}`);
    d.innerHTML = `<div class="drawer-head">
        <div><h2 class="title" id="drawer-${view}" tabindex="-1">${title}</h2><p class="sub">${sub}</p></div>
        <button type="button" class="ibtn" data-close aria-label="Close ${title} (Esc)">${GL.close}</button>
      </div><div class="drawer-body"></div>`;
    d.querySelector('[data-close]')!.addEventListener('click', () => this.go('city', true));
    this.drawers.set(view, d);
    return d;
  }

  // --- Views and hash routes ---------------------------------------------------------------

  private go(view: View, returnFocus = false) {
    const prev = this.view;
    if (location.hash !== `#/${view}`) location.hash = `/${view}`;
    else this.applyHash();
    if (returnFocus && prev !== 'city') this.railLinks.get(prev)?.focus({ preventScroll: true });
  }

  private applyHash() {
    const id = location.hash.replace(/^#\/?/, '') as View;
    const view: View = VIEWS.some((v) => v.id === id) ? id : 'city';
    const changed = view !== this.view;
    this.view = view;
    for (const [v, d] of this.drawers) d.hidden = v !== view;
    for (const [v, a] of this.railLinks) {
      if (v === view) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    document.body.dataset.view = view;
    document.body.classList.toggle('drawer-open', view !== 'city');
    if (view === 'routes' && changed) {
      this.lastRoutesKey = '';
      this.routesBody.innerHTML = `<div class="empty">Loading routes…</div>`;
    }
    if (view === 'stats') this.renderStats();
    if (changed && view !== 'city') this.drawers.get(view)?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }

  // --- Build menu -----------------------------------------------------------------------------

  private toolButton(key: 'walkway' | 'demolish', name: string, hotkey: string, onClick: () => void) {
    const b = el('button', 'tool', `${GL[key]}<span class="tool-name">${name}</span><span class="kbd-mini">${hotkey}</span>`) as HTMLButtonElement;
    b.type = 'button';
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-label', `${name} (${hotkey})`);
    b.onclick = onClick;
    this.watchHover(b, key);
    this.buttons.set(key, b);
    return b;
  }

  private watchHover(b: HTMLElement, id: string) {
    b.addEventListener('mouseenter', () => this.hover(id));
    b.addEventListener('focus', () => this.hover(id));
    b.addEventListener('mouseleave', () => this.hover(null));
    b.addEventListener('blur', () => this.hover(null));
  }

  private tile(def: BuildingDef, hotkey: string) {
    const lock = this.lockedReason(def.id);
    const b = el('button', lock ? 'tile locked' : 'tile', `${buildingIcon(def.id)}${lock ? `<span class="tile-lock">${GL.lock}</span>` : ''}${hotkey ? `<span class="kbd-mini">${hotkey}</span>` : ''}`) as HTMLButtonElement;
    if (lock) b.title = lock;
    b.type = 'button';
    b.dataset.id = def.id;
    b.dataset.cat = def.category;
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-label', `${def.name}, ${costText(def)}${hotkey ? `, key ${hotkey}` : ''}`);
    b.onclick = () => this.actions.setMode({ kind: 'place', def });
    this.watchHover(b, def.id);
    this.buttons.set(def.id, b);
    return b;
  }

  /** Show the tiles for the current tier tab, grouped by category. */
  private renderTab() {
    for (const k of [...this.buttons.keys()]) if (k !== 'walkway' && k !== 'demolish') this.buttons.delete(k);
    const defs = buildableIn(this.tab, this.region);
    const items: HTMLElement[] = [];
    const cats: Category[] = [];
    defs.forEach((def, i) => {
      if (i > 0 && def.category !== defs[i - 1].category) items.push(el('span', 'tile-sep'));
      if (!cats.includes(def.category)) cats.push(def.category);
      items.push(this.tile(def, i < 9 ? String(i + 1) : i === 9 ? '0' : ''));
    });
    this.tiles.replaceChildren(...(items.length ? items : [el('div', 'empty', 'Nothing to build in this tier here yet')]));
    this.cats.replaceChildren(...cats.map((c) => {
      const b = this.iconButton(GL[c], CATEGORY_NAMES[c]);
      b.classList.add('cat');
      b.onclick = () => {
        const first = this.tiles.querySelector<HTMLElement>(`.tile[data-cat="${c}"]`);
        first?.scrollIntoView({ inline: 'start', block: 'nearest', behavior: 'smooth' });
        first?.focus({ preventScroll: true });
      };
      return b;
    }));
    for (const [era, t] of this.tabs) {
      const def = ERAS.find((e) => e.id === era)!;
      const locked = !this.unlocked(era);
      t.hidden = def.region !== this.region;
      t.classList.toggle('active', era === this.tab);
      t.setAttribute('aria-selected', String(era === this.tab));
      t.classList.toggle('locked', locked);
      t.setAttribute('aria-disabled', String(locked));
      t.innerHTML = `${def.name}${locked ? GL.lock : ''}`;
    }
    this.isleTier.innerHTML = buildingIcon(TIER_HOUSE[this.tab], 'obj');
    this.isleTier.title = ERAS.find((e) => e.id === this.tab)!.name;
    this.updateAffordable();
    this.setMode(this.mode);
  }

  setTab(era: Era) {
    if (era === this.tab) return;
    this.tab = era;
    this.renderTab();
  }

  /** Switch the build menu and region buttons to a region. */
  setRegion(region: Region) {
    for (const [r, b] of this.regionButtons) b.setAttribute('aria-pressed', String(r === region));
    if (region === this.region) return;
    this.region = region;
    this.renderTab();
  }

  /** Dim tiles the player can't pay for right now. */
  private updateAffordable() {
    const defs = buildableIn(this.tab, this.region);
    for (const b of this.tiles.querySelectorAll<HTMLElement>('.tile')) {
      const def = defs.find((d) => d.id === b.dataset.id);
      if (!def) continue;
      const mats = Object.entries(def.materials ?? {}).every(([g, n]) => (this.stock[g as Good] ?? 0) >= n);
      b.classList.toggle('poor', def.cost > this.econ.credits || !mats);
    }
  }

  // --- Info card (bottom right) ------------------------------------------------------------

  private hover(id: string | null) {
    this.hovered = id;
    this.renderInfo();
  }

  private renderInfo() {
    const m = this.mode;
    const id = this.hovered ?? (m.kind === 'place' ? m.def.id : m.kind === 'walkway' || m.kind === 'demolish' ? m.kind : null);
    if (!id) {
      this.info.hidden = true;
      this.lastCard = '';
      return;
    }
    let html: string;
    if (id === 'walkway') {
      html = this.infoHtml('walkway', 'Walkway', 'Logistics',
        `<span class="price"><span class="cr">${GL.coin}</span><span class="num">${WALKWAY_COST}</span></span><span class="per">per tile</span>`,
        'Connects buildings to a Logistics Hub. Goods and workers only reach buildings joined by walkways.', '', 'Click or drag to build');
    } else if (id === 'demolish') {
      html = this.infoHtml('demolish', 'Demolish', 'Tool', '<span class="per">Refunds half the credits</span>',
        'Removes a building or a walkway tile.', '', 'Click a building to remove it');
    } else {
      const def = buildableIn(this.tab, this.region).find((d) => d.id === id) ?? (m.kind === 'place' && m.def.id === id ? m.def : undefined);
      if (!def) return;
      const reqs = [
        def.needsDeposit ? depositName(def.needsDeposit) : '',
        def.needsEdge ? 'touching open water' : '',
        def.needsFertility ? `an island with ${def.needsFertility}` : '',
      ].filter(Boolean);
      const p = PRODUCERS[def.id];
      const goodsList = (gs: string[]) => gs.map((g) => `<span class="gchip">${goodIcon(g as Good, 'gico sm')}${GOODS[g as Good].name}</span>`).join('<span class="plus">+</span>');
      const chain = p
        ? `<div class="chain">${Object.keys(p.inputs).length ? goodsList(Object.keys(p.inputs)) : '<span class="muted">Nothing</span>'}<span class="arrow">→</span>${goodsList([p.output])}</div>
           <div class="meta">1 every ${p.cycle}s · ${p.workforce.amount} ${TIERS[p.workforce.tier].name}${p.needsPower ? ' · needs power' : ''}</div>`
        : POWER_RADIUS[def.id] ? `<div class="meta">Powers buildings within ${POWER_RADIUS[def.id]} tiles</div>`
        : SERVICE_RADIUS[def.id] ? `<div class="meta">Covers houses within ${SERVICE_RADIUS[def.id]} tiles</div>` : '';
      html = this.infoHtml(def.id, def.name, `${CATEGORY_NAMES[def.category]} · ${def.size[0]}×${def.size[1]}`, priceHtml(def), def.desc,
        chain + (reqs.length ? `<div class="req">Requires ${reqs.join(', ')}</div>` : ''), 'Click to place · R to rotate');
    }
    if (html !== this.lastCard) {
      this.info.innerHTML = html;
      this.lastCard = html;
    }
    this.info.hidden = false;
  }

  private infoHtml(icon: string, name: string, kind: string, cost: string, desc: string, extra: string, hint: string) {
    return `<div class="info-head">${buildingIcon(icon, 'obj')}<div><h3 class="title">${esc(name)}</h3><div class="sub">${kind}</div></div></div>
      <div class="info-row"><span class="label">Construction cost</span><div class="prices">${cost}</div></div>
      <p class="desc">${desc}</p>${extra}<div class="hint">${hint}</div>`;
  }

  // --- Trade routes ------------------------------------------------------------------

  // --- Diplomacy ----------------------------------------------------------------------

  get diplomacyVisible() {
    return this.view === 'diplomacy';
  }

  setDiplomacy(v: DiplomacyView) {
    const value = this.mandateCell.querySelector('.value')!;
    const delta = this.mandateCell.querySelector('.delta')!;
    const text = fmt(v.mandate);
    if (value.textContent !== text) value.textContent = text;
    const rate = `+${v.rate.toFixed(1)}`;
    if (delta.textContent !== rate) delta.textContent = rate;
    const a = DiplomacyPanel.alerts(v);
    this.railLinks.get('diplomacy')?.classList.toggle('alert', v.open && (a.leaders || a.platforms || a.council));
    if (this.view === 'diplomacy') this.diploPanel.render(v);
    this.leaders.render(v);
  }

  /** A rival leader speaks. */
  comment(faction: FactionId, text: string, kind: 'good' | 'bad' | 'info', clip?: string) {
    this.comm.say(faction, text, kind, clip);
  }

  /** Open the trade-routes drawer. */
  openRoutes() {
    if (this.view !== 'routes') this.go('routes');
  }

  get routesVisible() {
    return this.view === 'routes';
  }

  setRoutes(v: RoutesView) {
    if (this.view !== 'routes') return;
    if (v.key !== this.lastRoutesKey) {
      this.lastRoutesKey = v.key;
      this.routesBody.innerHTML = this.routesHtml(v);
    }
    // Live ship status, without rebuilding the panel (keeps open dropdowns stable).
    for (const s of v.ships) {
      const st = this.routesBody.querySelector<HTMLElement>(`[data-ship-status="${s.id}"]`);
      if (st) st.textContent = `${s.status} · ${s.cargo}`;
    }
  }

  private routesHtml(v: RoutesView) {
    const goodChip = (g: Good, route: number, stop: number, mode: 'load' | 'unload') =>
      `<button type="button" class="chip" data-action="toggleGood" data-route="${route}" data-stop="${stop}" data-mode="${mode}" data-good="${g}" aria-label="Remove ${GOODS[g].name}">
        ${goodIcon(g, 'gico sm')}${GOODS[g].name}${GL.close}</button>`;
    const goodSelect = (route: number, stop: number, mode: 'load' | 'unload') =>
      `<select class="mini" data-change="addGood" data-route="${route}" data-stop="${stop}" data-mode="${mode}" aria-label="Add a good to ${mode}">
        <option value="">Add ${mode}…</option>
        ${GOOD_IDS.map((g) => `<option value="${g}">${GOODS[g].name}</option>`).join('')}</select>`;
    const islandSelect = (route: number) =>
      `<select class="mini" data-change="addStop" data-route="${route}" aria-label="Add a stop">
        <option value="">Add stop…</option>
        ${v.islands.map((i) => `<option value="${i.id}">${esc(i.name)} (${REGION_NAMES[i.region]})</option>`).join('')}</select>`;
    const routes = v.routes.map((r) => `
      <div class="route">
        <div class="route-head"><span class="route-name">${esc(r.name)}</span>
          <button type="button" class="link danger" data-action="removeRoute" data-route="${r.id}">Delete</button></div>
        ${r.stops.map((st, i) => `
          <div class="stop ${st.ok ? '' : 'bad'}">
            <div class="stop-head"><span class="stop-n num">${i + 1}</span><span class="stop-name">${esc(st.name)}</span>${st.ok ? '' : `<span class="pill neg">${v.unlinked.some((u) => u.id === st.island) ? 'Pier not connected' : 'No Pier'}</span>`}
              <button type="button" class="ibtn" data-action="removeStop" data-route="${r.id}" data-stop="${i}" aria-label="Remove stop ${i + 1}">${GL.close}</button></div>
            <div class="stop-row"><span class="lbl">Unload</span>${st.unload.map((g) => goodChip(g, r.id, i, 'unload')).join('')}${goodSelect(r.id, i, 'unload')}</div>
            <div class="stop-row"><span class="lbl">Load</span>${st.load.map((g) => goodChip(g, r.id, i, 'load')).join('')}${goodSelect(r.id, i, 'load')}</div>
          </div>`).join('')}
        ${v.islands.length ? islandSelect(r.id) : '<div class="empty">Build a Pier to add stops</div>'}
      </div>`).join('');
    const ships = v.ships.map((s) => `
      <div class="ship">
        <div class="ship-head">${GL.ship}<span class="ship-name">${esc(s.name)}</span>
          <select class="mini" data-change="assign" data-ship="${s.id}" aria-label="Route for ${esc(s.name)}">
            <option value="">No route</option>
            ${v.routes.map((r) => `<option value="${r.id}" ${r.id === s.route ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}
          </select>
          <button type="button" class="link danger" data-action="sellShip" data-ship="${s.id}" title="Sell for half price">Sell</button></div>
        <div class="ship-status" data-ship-status="${s.id}">${esc(s.status)} · ${esc(s.cargo)}</div>
      </div>`).join('');
    const unlinked = v.unlinked.length
      ? `<div class="route-warn">${GL.warn}<span>${v.unlinked.map((u) => `<b>${esc(u.name)}</b>`).join(', ')}: the Pier has no walkway to a Logistics Hub, so ships can't call there. Lay a walkway from the Pier to a hub.</span></div>`
      : '';
    return `${unlinked}
      <h3 class="section">Fleet</h3>
      ${ships || '<div class="empty">No freighters yet. Buy one, then give it a route.</div>'}
      <button type="button" class="btn primary" data-action="buyShip">${GL.plus}Buy freighter <span class="price"><span class="cr">${GL.coin}</span><span class="num">${v.shipCost.toLocaleString()}</span></span></button>
      <h3 class="section">Routes</h3>
      ${routes || '<div class="empty">No routes yet. A route needs two islands with a Pier.</div>'}
      <button type="button" class="btn" data-action="addRoute">${GL.plus}New route</button>`;
  }

  private onRoutesClick(e: Event) {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!t) return;
    const d = t.dataset;
    const n = (k: string) => Number(d[k]);
    switch (d.action) {
      case 'buyShip': return this.actions.route({ kind: 'buyShip' });
      case 'sellShip': return this.actions.route({ kind: 'sellShip', ship: n('ship') });
      case 'addRoute': return this.actions.route({ kind: 'addRoute' });
      case 'removeRoute': return this.actions.route({ kind: 'removeRoute', route: n('route') });
      case 'removeStop': return this.actions.route({ kind: 'removeStop', route: n('route'), stop: n('stop') });
      case 'toggleGood':
        return this.actions.route({ kind: 'toggleGood', route: n('route'), stop: n('stop'), mode: d.mode as 'load' | 'unload', good: d.good as Good });
    }
  }

  private onRoutesChange(e: Event) {
    const t = e.target as HTMLSelectElement;
    const d = t.dataset;
    if (!d.change) return;
    const value = t.value;
    if (d.change === 'assign') {
      this.actions.route({ kind: 'assign', ship: Number(d.ship), route: value ? Number(value) : null });
      return;
    }
    if (!value) return;
    if (d.change === 'addStop') this.actions.route({ kind: 'addStop', route: Number(d.route), island: value });
    if (d.change === 'addGood') {
      this.actions.route({ kind: 'toggleGood', route: Number(d.route), stop: Number(d.stop), mode: d.mode as 'load' | 'unload', good: value as Good });
    }
  }

  /** Re-check which tabs are open (cheap: only re-renders on change). */
  setUnlocks(unlocked: (era: Era) => boolean, lockedReason: (id: string) => string | null = this.lockedReason) {
    this.unlocked = unlocked;
    this.lockedReason = lockedReason;
    const key = ERAS.map((e) => (unlocked(e.id) ? 1 : 0)).join('') + (lockedReason('commons') ? 'L' : '');
    if (key !== this.lastUnlocks) {
      this.lastUnlocks = key;
      this.renderTab();
    }
  }

  // --- Finances --------------------------------------------------------------------------------

  setEconomy(credits: number, income: number, upkeep: number, pop: Record<string, number>) {
    const now = performance.now();
    if (this.speed > 0) this.playTime += Math.min(1, (now - this.lastFrame) / 1000) * this.speed;
    this.lastFrame = now;

    this.credits.textContent = fmt(credits);
    this.credits.classList.toggle('negative', credits < 0);
    const net = income - upkeep;
    this.net.textContent = signed(net);
    this.net.className = `delta num ${net > 0 ? 'pos' : net < 0 ? 'neg' : ''}`;
    this.net.title = `Per minute: taxes ${fmt(income)}, upkeep ${fmt(upkeep)}`;
    const total = Object.values(pop).reduce((a, b) => a + b, 0);
    const shown = ERAS.filter((e) => (pop[e.id] ?? 0) > 0);
    const popHtml = `<span class="cell-ico">${GL.people}</span><span class="value num">${fmt(total)}</span>` +
      shown.map((e) => `<span class="tier" title="${e.name}: ${fmt(pop[e.id] ?? 0)}">${buildingIcon(TIER_HOUSE[e.id], 'obj')}<span class="num">${fmt(pop[e.id] ?? 0)}</span></span>`).join('');
    if (this.pop.innerHTML !== popHtml) this.pop.innerHTML = popHtml;

    if (this.lastPop !== null && total > this.lastPop) this.announceResidents(total - this.lastPop);
    this.lastPop = total;
    const affordChanged = Math.floor(credits / 50) !== Math.floor(this.econ.credits / 50);
    this.econ = { credits, net, pop: total };
    if (affordChanged) this.updateAffordable();

    if (this.history.offer({ t: this.playTime, credits, net, pop: total, ocean: this.ocean?.health ?? null })) {
      if (this.view === 'stats') this.renderStats();
    }
  }

  private announceResidents(n: number) {
    this.newResidents += Math.round(n);
    if (this.newResidents <= 0) return;
    this.notice.innerHTML = `${GL.people}<span class="num">+${fmt(this.newResidents)}</span> new resident${this.newResidents > 1 ? 's' : ''}`;
    this.notice.classList.add('show');
    clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => {
      this.notice.classList.remove('show');
      this.newResidents = 0;
    }, 4000);
  }

  setQuality(q: Quality) {
    for (const [k, b] of this.qualityButtons) b.setAttribute('aria-pressed', String(k === q));
  }

  setSpeed(speed: number) {
    this.speed = speed;
    this.lastFrame = performance.now();
    for (const [s, b] of this.speedButtons) b.setAttribute('aria-pressed', String(s === speed));
  }

  setForecast(f: ForecastView) {
    let icon: string, name: string, time: number, cls = '', title: string;
    if (f.storm) {
      icon = f.storm.active ? GL.storm : GL.warn;
      name = f.storm.active ? `Storm over ${f.storm.where}` : `Storm → ${f.storm.where}`;
      time = f.storm.seconds;
      title = f.storm.active ? `Storm over ${f.storm.where}` : `Storm heading to ${f.storm.where}`;
      cls = f.storm.active || f.storm.seconds < 120 ? 'storm' : 'warn';
    } else {
      icon = f.season === 'Storm Season' ? GL.rain : f.season === 'Trade Winds' ? GL.wind : GL.sun;
      name = f.season;
      time = f.seasonLeft;
      title = `${f.season}, ${clock(f.seasonLeft)} left`;
    }
    let html = `${icon}<span class="wx-name">${esc(name)}</span><span class="num wx-time">${clock(time)}</span>`;
    if (f.damaged) html += `<span class="dmg num" title="Buildings with storm damage">${GL.bolt}${f.damaged}</span>`;
    this.weather.title = `${title}. ${f.enabled ? 'Each year: Calm Season, Trade Winds, then Storm Season. Storm Walls shield buildings nearby.' : 'Storms begin once you have Operators.'}`;
    if (this.weather.innerHTML !== html) this.weather.innerHTML = html;
    this.weather.className = `weather ${cls}`;
  }

  setOcean(v: OceanView) {
    this.ocean = v;
    const h = Math.round(v.health), tgt = Math.round(v.target);
    const tone = oceanTone(h);
    const trend = tgt > h ? `<span class="trend up">${GL.up}</span>` : tgt < h ? `<span class="trend down">${GL.up}</span>` : '';
    const val = this.oceanCell.querySelector('.value')!;
    const html = `${h}${trend}`;
    if (val.innerHTML !== html) val.innerHTML = html;
    val.className = `value num ${tone}`;
    this.oceanCell.classList.toggle('bloom', v.blooming);
    this.oceanCell.classList.toggle('alarm', h < 50 || tgt < 40);
    this.oceanCell.title = `Ocean Health in ${v.region}: ${h}, ${tgt > h ? `rising to ${tgt}` : tgt < h ? `falling to ${tgt}` : 'steady'}${v.blooming ? '. Bloom!' : ''}`;
    this.oceanCell.setAttribute('aria-label', `${this.oceanCell.title}. Show details`);
    this.tideFill.style.width = `${Math.max(0, Math.min(100, v.health))}%`;
    this.tideFill.className = `tide-fill ${tone}`;
    if (!this.oceanPop.hidden) this.renderOceanPop();
  }

  private ecoMapOn = false;
  setEcoMap(on: boolean) {
    this.ecoMapOn = on;
    if (!this.oceanPop.hidden) this.renderOceanPop();
  }

  private toggleOceanPop(open = this.oceanPop.hidden) {
    this.oceanPop.hidden = !open;
    this.oceanCell.setAttribute('aria-expanded', String(open));
    if (open) {
      this.toggleIslePop(false);
      this.renderOceanPop();
    }
  }

  private renderOceanPop() {
    const v = this.ocean;
    if (!v) {
      this.oceanPop.innerHTML = '<div class="empty">Ocean readings arrive in a moment</div>';
      return;
    }
    const rows = v.impacts.slice(0, 5).map((i) =>
      `<li><span>${esc(i.name)}${i.count > 1 ? ` <span class="muted num">×${i.count}</span>` : ''}</span><span class="num ${i.total > 0 ? 'up' : 'down'}">${signed(i.total)}</span></li>`).join('');
    const past = this.history.ago(60, this.playTime)?.ocean;
    this.oceanPop.innerHTML = `<h2 class="title">Ocean Health</h2><div class="sub">${esc(v.region)}</div>
      <p class="effect ${v.blooming ? 'bloom' : ''}">${esc(v.effect)}</p>
      <dl class="figs"><div><dt>Now</dt><dd class="num">${Math.round(v.health)}</dd></div>
        <div><dt>Heading to</dt><dd class="num">${Math.round(v.target)}</dd></div>
        <div><dt>1 min ago</dt><dd class="num">${past == null ? '–' : Math.round(past)}</dd></div></dl>
      <h3 class="section">What moves it</h3>
      ${rows ? `<ul class="impacts">${rows}</ul>` : '<div class="empty">Nothing on this region affects the sea yet</div>'}
      <button type="button" class="btn" data-action="ecomap" aria-pressed="${this.ecoMapOn}">${GL.wave}${this.ecoMapOn ? 'Hide' : 'Show'} pollution map <kbd>O</kbd></button>`;
  }

  // --- Stats view ---------------------------------------------------------------------------

  /** Every good the island in view makes or needs: flow per minute, supply now and its recent trend. */
  private goodsTable() {
    const goods = [...this.lastGoods].filter((g) => g.demand > 0 || g.produced > 0)
      .sort((a, b) => (a.supply ?? 2) - (b.supply ?? 2));
    if (!goods.length) return '';
    const spark = (h: number[] | undefined) => {
      if (!h || h.length < 2) return '<span class="muted">…</span>';
      const W = 84, H = 22;
      const pts = h.map((v, i) => `${((i / (h.length - 1)) * W).toFixed(1)},${(H - 2 - Math.min(1, v) * (H - 4)).toFixed(1)}`).join(' ');
      const last = h.at(-1)!;
      return `<svg class="spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><line x1="0" x2="${W}" y1="${(H - 2 - 0.95 * (H - 4)).toFixed(1)}" y2="${(H - 2 - 0.95 * (H - 4)).toFixed(1)}" class="spark-goal"/><polyline points="${pts}" class="spark-line ${last < 0.95 ? 'short' : ''}"/></svg>`;
    };
    const rows = goods.map((g) => {
      const sup = g.supply === null ? '–' : `${Math.round(g.supply * 100)}%`;
      const short = g.supply !== null && g.supply < 0.95;
      return `<tr class="${short ? 'short' : ''}"><td class="g">${goodIcon(g.id, 'gico sm')}${esc(g.name)}</td>
        <td class="num">${g.produced ? `+${g.produced}` : '–'}</td><td class="num">${g.demand ? `−${g.demand.toFixed(1)}` : '–'}</td>
        <td class="num sup">${sup}</td><td>${spark(this.goodHist.get(g.id))}</td></tr>`;
    }).join('');
    return `<h3 class="section">Goods on ${esc(this.goodIsle)}</h3>
      <table class="goods-table"><thead><tr><th>Good</th><th class="num">Made/min</th><th class="num">Used/min</th><th class="num">Supply</th><th>Last 6 min</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="note">Short goods first. Supply under 95% stops houses upgrading; the dashed line is 95%.</p>`;
  }

  private renderStats() {
    const c = this.econ;
    const samples = this.history.all;
    const kpis = `<div class="kpis">
      <div class="kpi"><div class="kpi-label">Credits</div><div class="kpi-value num">${fmt(c.credits)}</div></div>
      <div class="kpi"><div class="kpi-label">Net per minute</div><div class="kpi-value num ${c.net < 0 ? 'neg' : ''}">${signed(c.net)}</div></div>
      <div class="kpi"><div class="kpi-label">Residents</div><div class="kpi-value num">${fmt(c.pop)}</div></div></div>`;
    if (samples.length < 3) {
      this.statsBody.innerHTML = `${kpis}${this.goodsTable()}<div class="empty">Recording. The charts appear after ${30 - Math.min(20, samples.length * 10)} more seconds of unpaused play.</div>`;
      return;
    }
    this.statsBody.innerHTML = `${kpis}${this.goodsTable()}
      <figure class="chart-card"><figcaption>Is the treasury growing?</figcaption><div class="chart" data-chart="credits"></div></figure>
      <figure class="chart-card"><figcaption>Are more people moving in?</figcaption><div class="chart" data-chart="pop"></div></figure>`;
    const now = samples.at(-1)!.t;
    const labels = samples.map((s) => (now - s.t < 1 ? 'now' : `−${clock(now - s.t)}`));
    const step = Math.max(1, Math.floor((samples.length - 1) / 3));
    const xAt = samples.map((_, i) => i).filter((i) => (samples.length - 1 - i) % step === 0);
    try {
      const C = window.Charts;
      C.line(this.statsBody.querySelector<HTMLElement>('[data-chart="credits"]')!, {
        labels, xAt, height: 150, endLabel: true, format: C.fmt.int, tickFormat: C.fmt.compact,
        series: [{ name: 'Credits', values: samples.map((s) => s.credits) }],
      });
      C.line(this.statsBody.querySelector<HTMLElement>('[data-chart="pop"]')!, {
        labels, xAt, height: 150, endLabel: true, format: C.fmt.int, tickFormat: C.fmt.compact,
        series: [{ name: 'Residents', values: samples.map((s) => s.pop), colour: getComputedStyle(this.statsBody).getPropertyValue('--chart-3').trim() || '#E8F6F8' }],
      });
    } catch (err) {
      console.error(err);
      for (const c of this.statsBody.querySelectorAll('.chart')) c.innerHTML = '<div class="empty error">This chart could not be drawn.</div>';
    }
  }

  // --- Island: goods strip, name tab, details and the island card --------------------------------

  /**
   * Keep the goods strip between the finances and clock bars: it never grows
   * over them. Goods that do not fit fold into a "+N" chip that opens the island's storage.
   */
  private fitStrip() {
    const fin = this.finBar.getBoundingClientRect(), clock = this.clockBar.getBoundingClientRect();
    const side = Math.max(fin.right, window.innerWidth - clock.left);
    const room = Math.max(160, window.innerWidth - 2 * side - 24);
    this.isleBar.style.maxWidth = `${room}px`;
    this.isleGoods.querySelector('.good-more')?.remove();
    const items = [...this.isleGoods.querySelectorAll<HTMLElement>('.good')];
    for (const it of items) it.hidden = false;
    // Room for the goods: the bar minus its two medallions and padding.
    const medals = this.isleBar.offsetWidth - this.isleGoods.offsetWidth;
    const avail = room - medals - 28;
    let used = 0, hidden = 0;
    for (const it of items) {
      used += it.offsetWidth + 2;
      if (used > avail - 52) { it.hidden = true; hidden++; }
    }
    if (hidden) {
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'good good-more';
      more.textContent = `+${hidden}`;
      more.title = `${hidden} more good${hidden > 1 ? 's' : ''}: open storage`;
      more.onclick = () => this.toggleIslePop();
      this.isleGoods.append(more);
    }
  }

  /** Supply history per good for the island in view (one sample per 10 s of play). */
  private goodHist = new Map<Good, number[]>();
  private goodIsle = '';
  private goodSampleAt = -1e9;
  private lastGoods: IslandView['goods'] = [];

  setIsland(v: IslandView & { claim?: string }) {
    this.stock = Object.fromEntries(v.goods.map((g) => [g.id, g.amount]));
    if (!v.claim && v.hubs) this.recordGoods(v);
    this.renderIsland(v);
  }

  /** Stats follow the last island of yours in view, not a rival's you fly past. */
  private recordGoods(v: IslandView) {
    this.lastGoods = v.goods;
    if (v.name !== this.goodIsle) { this.goodIsle = v.name; this.goodHist.clear(); this.goodSampleAt = -1e9; }
    if (this.playTime - this.goodSampleAt >= 10) {
      this.goodSampleAt = this.playTime;
      for (const g of v.goods) {
        if (g.supply === null && !g.produced) continue;
        const h = this.goodHist.get(g.id) ?? [];
        h.push(g.supply === null ? 1 : g.supply);
        if (h.length > 36) h.shift();
        this.goodHist.set(g.id, h);
      }
    }
  }

  private renderIsland(v: IslandView & { claim?: string }) {
    // Goods strip: every stored or needed good, with a warning tint when short.
    // Shortages first, so the goods that need attention stay visible when space runs out.
    const ordered = [...v.goods].sort((a, b) => Number(b.supply !== null && b.supply < 0.95) - Number(a.supply !== null && a.supply < 0.95));
    const strip = ordered.length
      ? ordered.map((g) => {
          const short = g.supply !== null && g.supply < 0.95;
          const flow = [g.produced ? `+${g.produced}/min` : '', g.demand ? `−${g.demand.toFixed(1)}/min` : ''].filter(Boolean).join(', ');
          return `<span class="good ${short ? 'short' : ''}" title="${esc(g.name)}: ${Math.floor(g.amount)} of ${v.capacity}${flow ? ` · ${flow}` : ''}${g.supply !== null ? ` · ${Math.round(g.supply * 100)}% supplied` : ''}">${goodIcon(g.id)}<span class="num">${Math.floor(g.amount)}</span></span>`;
        }).join('')
      : '<span class="isle-empty">No goods yet</span>';
    const tab = `<span class="isle-name">${esc(v.name)}</span>
      <span class="isle-sub">${v.claim ? `<span class="warn-text">${esc(v.claim)}</span>` : v.hubs ? `Storage ${v.capacity} · Grows ${v.fertility.length ? v.fertility.join(', ') : 'nothing'}` : '<span class="warn-text">No Logistics Hub here</span>'}</span>
      ${v.upgradable ? `<span class="badge-up" title="Houses ready to upgrade">${GL.up}${v.upgradable}</span>` : ''}${GL.chevron}`;
    if (strip + tab !== this.lastIsle) {
      this.isleGoods.innerHTML = strip;
      this.isleTab.innerHTML = tab;
      this.lastIsle = strip + tab;
      this.fitStrip();
    }
    this.isleTab.setAttribute('aria-label', `${v.name}: storage and upgrades`);

    // Details pop-over: storage with flows, then upgrades.
    const goods = v.goods.map((g) => {
      const pct = v.capacity ? Math.min(100, (g.amount / v.capacity) * 100) : 0;
      const supply = g.supply === null ? '' : `<span class="${g.supply < 0.95 ? 'short' : 'ok'}">${Math.round(g.supply * 100)}% supplied</span>`;
      const flow = [g.produced ? `+${g.produced}` : '', g.demand ? `−${g.demand.toFixed(1)}` : ''].filter(Boolean).join(' / ');
      return `<li class="srow">${goodIcon(g.id)}<div class="srow-main"><div class="srow-top"><span>${esc(g.name)}</span><span class="num amt">${Math.floor(g.amount)}</span></div>
        <div class="gauge"><div style="width:${pct}%"></div></div>
        <div class="srow-sub num">${flow ? `${flow} per min` : ''}${flow && supply ? ' · ' : ''}${supply}</div></div></li>`;
    }).join('');
    const pop = `<h2 class="title">${esc(v.name)}</h2><div class="sub">Storage ${v.capacity} per good · ${v.hubs} hub${v.hubs === 1 ? '' : 's'}</div>
      ${goods ? `<ul class="stock">${goods}</ul>` : '<div class="empty">No goods stored yet. Production buildings fill this list.</div>'}
      ${v.upgradable ? `<button type="button" class="btn primary" data-action="upgrade-all">${GL.up}Upgrade ${v.upgradable} house${v.upgradable > 1 ? 's' : ''}</button>` : ''}
      ${v.upgradeBlocked ? `<p class="note">${v.upgradeBlocked} more house${v.upgradeBlocked > 1 ? 's' : ''} could upgrade, but their workers are needed. Build more housing first.</p>` : ''}
      ${v.hubs ? `<h3 class="section">Drone logistics</h3><div class="logi ${v.logistics.worst.load > 1 ? 'bad' : ''}">
        <div class="srow-top"><span>Busiest hub</span><span class="num">${Math.round(v.logistics.worst.load * 100)}%</span></div>
        <div class="gauge"><div style="width:${Math.min(100, v.logistics.worst.load * 100)}%"></div></div>
        <div class="srow-sub">${v.logistics.worst.load > 1 ? 'Drones can\'t keep up: goods wait for pickup. Build another Logistics Hub among the busy producers.' : v.logistics.waiting ? `${v.logistics.waiting} producer${v.logistics.waiting > 1 ? 's' : ''} waiting for a drone` : 'Drones keep up with production'}</div></div>` : ''}
      ${v.workforce.some((w) => w.upgrades) ? `<h3 class="section">Hold tiers</h3><p class="note">A held tier is skipped by Upgrade all, so you keep its workers.</p>
        <div class="holds">${v.workforce.filter((w) => w.upgrades).map((w) => `<button type="button" class="chip hold" data-hold="${w.id}" aria-pressed="${w.held}">${w.held ? 'Held: ' : 'Hold '}${esc(w.name)}</button>`).join('')}</div>` : ''}`;
    if (pop !== this.lastIslePop) {
      this.lastIslePop = pop;
      if (!this.islePop.hidden) this.islePop.innerHTML = pop;
    }

    // Island card: workforce at a glance.
    const wf = v.workforce.map((w) => {
      const short = w.req > w.avail;
      const pct = w.avail ? Math.min(100, (w.req / w.avail) * 100) : w.req ? 100 : 0;
      return `<li class="wf ${short ? 'short' : ''}"><div class="wf-top"><span>${w.name}${w.held ? ' <span class="muted">(held)</span>' : ''}</span><span class="num">${fmt(w.req)} / ${fmt(w.avail)}</span></div><div class="gauge"><div style="width:${pct}%"></div></div>${short ? `<div class="wf-tip">${fmt(w.req - w.avail)} jobs empty: build more ${w.name} houses</div>` : ''}</li>`;
    }).join('');
    const card = `<h2 class="title">${REGION_NAMES[this.region]}</h2><div class="sub">Workers employed / available</div>
      ${wf ? `<ul class="wfs">${wf}</ul>` : '<div class="empty">No residents yet</div>'}`;
    const body = this.card.querySelector('.card-body')!;
    if (body.innerHTML !== card) body.innerHTML = card;
  }

  private toggleIslePop(open = this.islePop.hidden) {
    this.islePop.hidden = !open;
    this.isleTab.setAttribute('aria-expanded', String(open));
    if (open) {
      this.toggleOceanPop(false);
      this.islePop.innerHTML = this.lastIslePop;
    }
  }

  private setGoalsOpen(open: boolean, persist = true) {
    this.goals.hidden = !open;
    this.goalsLink.setAttribute('aria-pressed', String(open));
    if (persist) localStorage.setItem('pelagora.goals.collapsed', open ? '0' : '1');
  }

  setGoals(v: GoalView) {
    const current = v.items.findIndex((i) => !i.done);
    const count = `${v.doneCount} / ${v.items.length}`;
    if (this.goalsCount.textContent !== count) this.goalsCount.textContent = count;
    const html = current < 0
      ? `<li class="goal done"><span class="mark">${GL.check}</span><span class="goal-text">All goals complete. More arrive with the next stage.</span></li>`
      : v.items.slice(Math.max(0, current - 1), current + 3).map((g) => {
          const isCurrent = g === v.items[current];
          const cls = g.done ? 'done' : isCurrent ? 'current' : 'next';
          const prog = g.need > 1
            ? `<span class="goal-prog"><span class="gauge"><span style="width:${Math.min(100, (g.have / g.need) * 100)}%"></span></span><span class="num">${g.have} / ${g.need}</span></span>`
            : '';
          return `<li class="goal ${cls}"${isCurrent ? ' aria-current="step"' : ''}><span class="mark">${g.done ? GL.check : ''}</span>
            <span class="goal-text">${esc(g.text)}${prog}</span></li>`;
        }).join('');
    if (html !== this.lastGoals) {
      this.goalsBody.innerHTML = html;
      this.lastGoals = html;
    }
  }

  setInspect(v: InspectView | null) {
    document.body.classList.toggle('inspecting', !!v);
    if (!v) {
      this.inspector.hidden = true;
      this.lastInspect = '';
      return;
    }
    const rows = v.rows.map((r) => `<div class="kv"><dt>${r.label}</dt><dd class="num"${r.color ? ` style="color:${r.color}"` : ''}>${esc(r.value)}</dd></div>`).join('');
    const needs = v.needs
      ? `<h3 class="section">Needs</h3><ul class="needs">` +
        v.needs.map((n) => {
          const pct = Math.round(Math.max(0, Math.min(1, n.ratio)) * 100);
          const state = n.ratio >= 0.999 ? 'met' : n.ratio > 0 ? 'partial' : 'unmet';
          const gid = GOOD_IDS.find((g) => GOODS[g].name === n.name);
          return `<li class="need ${state}">
            <div class="need-top">${gid ? goodIcon(gid, 'gico sm') : `<span class="dot" style="background:${n.color}"></span>`}<span class="need-name">${esc(n.name)}</span>
            <span class="need-val num">${state === 'met' ? 'Met' : `${pct}%`}</span></div>
            <div class="gauge"><div style="width:${pct}%"></div></div></li>`;
        }).join('') + '</ul>'
      : '';
    const progress = v.progress !== undefined
      ? `<div class="cycle"><span class="label">Production cycle</span><div class="gauge"><div style="width:${Math.round(v.progress * 100)}%"></div></div></div>`
      : '';
    const upgrade = v.upgrade
      ? `<button type="button" class="btn primary" data-action="upgrade" ${v.upgrade.enabled ? '' : 'disabled'}>${GL.up}${esc(v.upgrade.label)}</button>
         ${v.upgrade.reason ? `<p class="note">${esc(v.upgrade.reason)}</p>` : ''}
         ${v.upgrade.warn && v.upgrade.enabled ? `<p class="note warn-note">${GL.warn}${esc(v.upgrade.warn)}</p>` : ''}`
      : '';
    const meter = v.meter
      ? `<div class="cycle ${v.meter.bad ? 'bad' : ''}"><span class="label">${esc(v.meter.label)} · ${esc(v.meter.text)}</span><div class="gauge"><div style="width:${Math.round(v.meter.ratio * 100)}%"></div></div></div>`
      : '';
    const html = `
      <div class="drawer-head">
        <div><h2 class="title">${esc(v.title)}</h2><p class="sub">${esc(v.subtitle)}</p></div>
        <button type="button" class="ibtn" data-action="close" aria-label="Close inspector (Esc)">${GL.close}</button>
      </div>
      <div class="status ${v.bad ? 'neg' : 'pos'}">${esc(v.status)}</div>
      ${progress}${meter}<dl class="kvs">${rows}</dl>${needs}${upgrade}
      ${v.paused !== undefined ? `<button type="button" class="btn" data-action="pause">${v.paused ? `${GL.play}Resume production` : `${GL.pause}Pause production`}</button>` : ''}`;
    if (html !== this.lastInspect) {
      this.inspector.innerHTML = html;
      this.lastInspect = html;
    }
    this.inspector.hidden = false;
  }

  private modeChip: HTMLElement | null = null;
  setMode(mode: Mode) {
    this.mode = mode;
    if (!this.modeChip) {
      this.modeChip = el('div', 'panel mode-chip');
      this.modeChip.setAttribute('role', 'status');
      this.modeChip.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('[data-done]')) this.actions.setMode({ kind: 'select' });
      });
      this.hintEl.parentElement?.append(this.modeChip);
    }
    const what = mode.kind === 'place' ? `Placing ${esc(mode.def.name)} · <kbd>R</kbd> rotate` : mode.kind === 'walkway' ? 'Laying walkways' : mode.kind === 'demolish' ? 'Demolishing' : '';
    this.modeChip.hidden = !what;
    if (what) this.modeChip.innerHTML = `<span>${what} · <kbd>Esc</kbd> or right-click to stop</span><button type="button" class="btn" data-done>Done</button>`;
    const active = mode.kind === 'place' ? mode.def.id : mode.kind;
    for (const [k, b] of this.buttons) {
      b.classList.toggle('active', k === active);
      b.setAttribute('aria-pressed', String(k === active));
    }
    document.body.dataset.mode = mode.kind;
    this.renderInfo();
  }

  setTime(t: TimeOfDay) {
    for (const [k, b] of this.timeButtons) b.setAttribute('aria-pressed', String(k === t));
    document.body.dataset.time = t;
  }

  hint(text: string | null, bad = false) {
    this.hintEl.textContent = text ?? '';
    this.hintEl.style.display = text ? 'block' : 'none';
    this.hintEl.classList.toggle('bad', bad);
  }

  /**
   * Long-lived messages (events, advice, diplomacy) go to the message feed; short
   * replies to the player's own clicks go to the quick line above the build menu.
   */
  toast(text: string, kind: 'bad' | 'good' | 'info' = 'bad', ms = 1800, source?: string) {
    if (ms < 3000 && !source) quickLine(text, kind, Math.max(ms, 2200));
    else notify(text, kind, Math.max(ms, 4000), source);
  }

  setFps(fps: number, drawCalls: number) {
    this.fps.textContent = `${fps.toFixed(0)} fps · ${drawCalls} draws`;
  }
}
