import type { FactionId } from '../data/diplomacy';
import { GOODS } from '../data/goods';
import type { DiplomacyView } from '../sim/diplomacy';
import type { DiploAction } from './diplomacyPanel';
import { GL, goodIcon } from './icons';
import { leaderPortrait } from './leaders';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const fmt = (n: number) => Math.round(n).toLocaleString();
const cr = (n: number) => `<span class="price"><span class="cr">${GL.coin}</span><span class="num">${fmt(n)}</span></span>`;
const md = (n: number) => `<span class="md">${GL.mandate}<span class="num">${fmt(n)}</span></span>`;
const mins = (s: number) => (s >= 90 ? `${Math.round(s / 60)} min` : `${Math.max(0, Math.round(s))} s`);

type Rival = DiplomacyView['rivals'][number];

/** Plain words for how a leader feels about you. */
function mood(a: number) {
  if (a >= 50) return { word: 'Loyal friend', cls: 'm5' };
  if (a >= 20) return { word: 'Friendly', cls: 'm4' };
  if (a > -20) return { word: 'Neutral', cls: 'm3' };
  if (a > -50) return { word: 'Annoyed', cls: 'm2' };
  return { word: 'Hostile', cls: 'm1' };
}

/** What wins each leader over, in one line. */
const WANTS: Record<FactionId, string> = {
  halvorsen: 'Values reliable deliveries and gifts. Hates missed contracts.',
  choir: 'Values a clean, healthy sea. Hates pollution.',
  harbors: 'Values lots of trade and gifts. Hates embargoes.',
};

/**
 * The leaders, always on screen: a portrait per rival under the clock, ringed
 * in how they feel about you, with a badge when they want something. A click
 * opens a short conversation with that leader.
 */
export class LeaderBar {
  readonly el: HTMLElement;
  private readonly dialog: HTMLElement;
  private open: FactionId | null = null;
  private last: DiplomacyView | null = null;
  private lastStrip = '';
  private lastDialog = '';

  constructor(private readonly act: (a: DiploAction) => void, private readonly openPolitics: () => void) {
    this.el = document.createElement('nav');
    this.el.className = 'leaders-strip';
    this.el.setAttribute('aria-label', 'Rival leaders');
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-f]');
      if (b) this.show(this.open === b.dataset.f ? null : (b.dataset.f as FactionId));
    });
    this.dialog = document.createElement('section');
    this.dialog.className = 'panel leader-dialog';
    this.dialog.hidden = true;
    this.dialog.setAttribute('role', 'dialog');
    this.dialog.addEventListener('click', (e) => this.onClick(e));
    window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && this.open) this.show(null); });
  }

  get dialogEl() {
    return this.dialog;
  }

  show(f: FactionId | null) {
    this.open = f;
    this.lastDialog = '';
    this.dialog.hidden = !f;
    if (this.last) this.render(this.last);
  }

  render(v: DiplomacyView) {
    this.last = v;
    this.el.hidden = !v.open;
    const strip = v.rivals.map((r) => {
      const m = mood(r.attitude);
      const wants = v.offers.filter((o) => o.faction === r.id).length + (r.request ? 1 : 0);
      return `<button type="button" class="lead ${m.cls} ${this.open === r.id ? 'on' : ''}" data-f="${r.id}" style="--fc:${r.color}" title="${esc(r.leader)} · ${m.word}${wants ? ` · ${wants} waiting` : ''}">
        ${leaderPortrait(r.id, 'portrait lead-face')}<span class="lead-ring"></span>${wants ? `<span class="lead-badge num">${wants}</span>` : ''}${r.treaty === 'alliance' ? '<span class="lead-tag">Ally</span>' : r.hostile ? '<span class="lead-tag bad">Hostile</span>' : ''}
      </button>`;
    }).join('');
    if (strip !== this.lastStrip) {
      this.lastStrip = strip;
      this.el.innerHTML = strip;
    }
    if (!this.open) return;
    const r = v.rivals.find((x) => x.id === this.open);
    if (!r) return;
    const html = this.dialogHtml(v, r);
    if (html !== this.lastDialog) {
      this.lastDialog = html;
      this.dialog.style.setProperty('--fc', r.color);
      this.dialog.innerHTML = html;
    }
  }

  private dialogHtml(v: DiplomacyView, r: Rival) {
    const m = mood(r.attitude);
    const hearts = Array.from({ length: 5 }, (_, i) => `<i class="${i < Number(m.cls[1]) ? 'on' : ''}"></i>`).join('');
    const deals: string[] = [];
    for (const o of v.offers.filter((x) => x.faction === r.id)) {
      const g = GOODS[o.good].name;
      deals.push(`<div class="ld-deal">${goodIcon(o.good, 'gico')}
        <div class="ld-deal-text">${o.kind === 'export' ? `Buy <b>${o.amount} ${esc(g)}</b> from you` : `Sell you <b>${o.amount} ${esc(g)}</b>`}
          <span class="sub">${o.kind === 'export' ? 'You earn' : 'You pay'} ${cr(o.total)} · ships deliver it over 6 min</span></div>
        <button type="button" class="btn mini" data-act="decline" data-id="${o.id}">No</button>
        <button type="button" class="btn mini primary" data-act="accept" data-id="${o.id}">Deal</button></div>`);
    }
    if (r.request) {
      const q = r.request;
      const ok = q.have >= q.amount;
      deals.push(`<div class="ld-deal ask">${goodIcon(q.good, 'gico')}
        <div class="ld-deal-text">Asks for <b>${q.amount} ${esc(q.name)}</b> as a favour
          <span class="sub">${ok ? `They pay ${cr(q.pay)} and like you more` : `You have only ${q.have} on ${esc(q.islandName)}`} · ${mins(q.left)} left</span></div>
        <button type="button" class="btn mini" data-act="refuse" data-f="${r.id}">No</button>
        <button type="button" class="btn mini primary" data-act="fulfil" data-f="${r.id}" ${ok ? '' : 'disabled'}>Send</button></div>`);
    }
    const running = v.contracts.filter((c) => c.faction === r.id).map((c) =>
      `<div class="ld-run">${goodIcon(c.good, 'gico sm')}<span>${c.kind === 'export' ? 'Sending' : 'Receiving'} ${esc(GOODS[c.good].name)} <b class="num">${Math.floor(c.done)}/${c.amount}</b></span><span class="sub">${esc(c.status)}</span></div>`).join('');

    // One next step on the treaty ladder, in plain words.
    let pact = '';
    if (r.treaty === 'alliance') pact = `<div class="ld-pact on"><b>You are allies.</b> ${esc(r.perk.effect)}</div>`;
    else {
      const kind = r.treaty === 'trade' ? 'alliance' : 'trade';
      const chk = kind === 'trade' ? r.canTrade : r.canAlly;
      const t = v.treaties[kind];
      const what = kind === 'trade' ? 'Their ships will come to your piers to trade, and their deals pay more.' : `${r.perk.effect} They will also vote with you.`;
      pact = `<div class="ld-pact">${r.treaty === 'trade' ? '<span class="pill pos">Trade Pact signed</span>' : ''}
        <div><b>${kind === 'trade' ? 'Trade Pact' : 'Alliance'}:</b> ${esc(what)}</div>
        <button type="button" class="btn mini ${chk.ok ? 'primary' : ''}" data-act="treaty" data-f="${r.id}" data-k="${kind}" ${chk.ok ? '' : 'disabled'}>Sign ${md(t.cost)}</button>
        ${chk.ok ? '' : `<span class="sub">${esc(chk.reason ?? '')}</span>`}</div>`;
    }
    const warn = r.hostile ? `<div class="ld-warn">${esc(r.hostileAct.name)}: ${esc(r.hostileAct.effect)}</div>`
      : r.sanction ? '<div class="ld-warn">They refuse to trade until your sea is cleaner.</div>'
      : r.embargo ? '<div class="ld-warn">You have cut trade with them (embargo).</div>' : '';
    const giftOk = !r.embargo && r.giftWait <= 0 && v.credits >= r.giftCost;
    return `<button type="button" class="ibtn ld-x" data-act="close" aria-label="Close">${GL.close}</button>
      <header class="ld-head">${leaderPortrait(r.id, 'portrait ld-face')}
        <div><h2 class="ld-name">${esc(r.leader)}</h2><div class="sub">${esc(r.name)}</div>
        <div class="ld-mood ${m.cls}"><span class="ld-hearts">${hearts}</span>${m.word}</div>
        <p class="ld-wants">${esc(WANTS[r.id])}</p></div></header>
      ${warn}
      ${deals.length ? `<h3 class="ld-h">Waiting for you</h3>${deals.join('')}` : ''}
      ${running ? `<h3 class="ld-h">Deals in progress</h3>${running}` : ''}
      <h3 class="ld-h">Agreements</h3>${pact}
      <div class="ld-actions">
        <button type="button" class="btn mini" data-act="gift" data-f="${r.id}" ${giftOk ? '' : 'disabled'}>Send a gift ${cr(r.giftCost)}</button>
        <button type="button" class="btn mini" data-act="hail" data-f="${r.id}">Talk</button>
        <button type="button" class="link ${r.embargo ? '' : 'danger'}" data-act="embargo" data-f="${r.id}">${r.embargo ? 'Lift embargo' : 'Embargo'}</button>
        <button type="button" class="link" data-act="politics">Council &amp; islands</button>
      </div>`;
  }

  private onClick(e: Event) {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!t || (t as HTMLButtonElement).disabled) return;
    const d = t.dataset;
    const f = d.f as FactionId;
    switch (d.act) {
      case 'close': return this.show(null);
      case 'politics': this.show(null); return this.openPolitics();
      case 'accept': return this.act({ kind: 'accept', id: Number(d.id) });
      case 'decline': return this.act({ kind: 'decline', id: Number(d.id) });
      case 'fulfil': return this.act({ kind: 'fulfil', faction: f });
      case 'refuse': return this.act({ kind: 'refuse', faction: f });
      case 'treaty': return this.act({ kind: 'treaty', faction: f, treaty: d.k as 'trade' | 'alliance' });
      case 'gift': return this.act({ kind: 'gift', faction: f });
      case 'hail': return this.act({ kind: 'hail', faction: f });
      case 'embargo': return this.act({ kind: 'embargo', faction: f });
    }
  }
}

