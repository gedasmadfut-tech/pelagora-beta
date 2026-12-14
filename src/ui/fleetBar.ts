import type { FactionId } from '../data/diplomacy';
import { FACTIONS } from '../data/diplomacy';
import { GOODS } from '../data/goods';
import type { RivalShip } from '../sim/rivalFleet';
import type { Ship } from '../sim/shipping';

type Tab = 'all' | 'idle' | 'route' | 'rivals';
const TABS: [Tab, string][] = [['all', 'Ships'], ['idle', 'Idle'], ['route', 'On route'], ['rivals', 'Rivals']];

const HULL = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 14.5h19l-3 5h-13z" fill="currentColor"/><path d="M6 14.5V9h6.5v5.5M12.5 11h4.5v3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * A ship toolbar under the sector chart: tabs for your freighters by what they
 * are doing, and the rival traffic at sea. Click a ship to follow it.
 */
export class FleetBar {
  readonly el: HTMLElement;
  private tab: Tab = 'all';
  private readonly tabs = new Map<Tab, HTMLButtonElement>();
  private readonly list: HTMLElement;
  private lastHtml = '';
  private readonly where = new Map<string, { x: number; z: number }>();

  constructor(host: HTMLElement, private readonly onPick: (x: number, z: number) => void, private readonly onRoutes: () => void) {
    this.el = document.createElement('div');
    this.el.className = 'fleet';
    const bar = document.createElement('div');
    bar.className = 'fleet-tabs';
    for (const [t, label] of TABS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `${label}<span class="fleet-n num"></span>`;
      b.onclick = () => {
        const open = !(this.tab === t && this.el.classList.contains('open'));
        this.tab = t;
        this.lastHtml = '';
        this.el.classList.toggle('open', open);
        for (const [k, x] of this.tabs) x.setAttribute('aria-pressed', String(open && k === t));
      };
      b.setAttribute('aria-pressed', 'false');
      b.title = t === 'rivals' ? 'Rival ships at sea' : t === 'idle' ? 'Your freighters without work' : t === 'route' ? 'Your freighters sailing a route' : 'All your freighters';
      this.tabs.set(t, b);
      bar.append(b);
    }
    this.list = document.createElement('div');
    this.list.className = 'fleet-list';
    this.list.addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-sid]');
      const at = t && this.where.get(t.dataset.sid!);
      if (at) return this.onPick(at.x, at.z);
      if ((e.target as HTMLElement).closest('[data-routes]')) this.onRoutes();
    });
    this.el.append(bar, this.list);
    host.append(this.el);
  }

  update(mine: Ship[], rivals: RivalShip[]) {
    const idle = mine.filter((s) => s.route === null || s.state === 'idle');
    const route = mine.filter((s) => s.route !== null && s.state !== 'idle');
    const counts: Record<Tab, number> = { all: mine.length, idle: idle.length, route: route.length, rivals: rivals.length };
    for (const [k, b] of this.tabs) {
      const n = b.querySelector<HTMLElement>('.fleet-n')!;
      const v = counts[k] ? String(counts[k]) : '';
      if (n.textContent !== v) n.textContent = v;
    }
    this.where.clear();
    for (const s of mine) this.where.set(`m${s.id}`, s);
    for (const s of rivals) this.where.set(`r${s.id}`, s);
    let html = '';
    if (this.tab === 'rivals') {
      const by = new Map<FactionId, RivalShip[]>();
      for (const s of rivals) by.set(s.faction, [...(by.get(s.faction) ?? []), s]);
      html = [...by].map(([f, list]) => list.slice(0, 8).map((s) => {
        const job = s.job.kind === 'contract' ? 'Contract run' : s.job.kind === 'trader' ? 'Trader' : s.job.kind === 'request' ? 'Collecting' : 'Coastal trade';
        return `<button type="button" class="fleet-chip rival" style="--fc:${FACTIONS[f].color}" data-sid="r${s.id}" title="${esc(FACTIONS[f].name)}: ${job}">${HULL}<span>${esc(FACTIONS[f].short)}</span><i>${job}</i></button>`;
      }).join('')).join('') || '<span class="fleet-empty">No rival ships at sea.</span>';
    } else {
      const list = this.tab === 'idle' ? idle : this.tab === 'route' ? route : mine;
      html = list.map((s) => {
        const cargo = s.cargo.filter(Boolean).map((c) => GOODS[c!.good].name).join(', ');
        const what = s.state === 'docked' ? 'Docked' : s.state === 'crossing' ? 'Crossing the strait' : s.state === 'idle' ? 'Idle' : 'Sailing';
        return `<button type="button" class="fleet-chip ${s.state}" data-sid="m${s.id}" title="${esc(s.name)}: ${what}${cargo ? ` · ${esc(cargo)}` : ''}">${HULL}<span>${esc(s.name)}</span><i>${what}</i></button>`;
      }).join('') || `<span class="fleet-empty">${mine.length ? 'None.' : 'No freighters yet.'}</span>`;
      html += `<button type="button" class="link fleet-manage" data-routes>Manage fleet and routes <kbd>T</kbd></button>`;
    }
    if (html !== this.lastHtml) {
      this.lastHtml = html;
      this.list.innerHTML = html;
    }
  }
}
