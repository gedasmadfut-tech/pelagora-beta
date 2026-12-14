import { FACTIONS, attitudeLabel, type FactionId } from '../data/diplomacy';
import { REGION_NAMES } from '../data/buildings';
import { GOODS } from '../data/goods';
import type { DiplomacyView } from '../sim/diplomacy';
import { GL, goodIcon } from './icons';
import { leaderPortrait, speakLine, stopVoice } from './leaders';

export type DiploAction =
  | { kind: 'claim'; platform: string } | { kind: 'bid' }
  | { kind: 'accept'; id: number } | { kind: 'decline'; id: number }
  | { kind: 'embargo'; faction: FactionId } | { kind: 'lobby'; faction: FactionId }
  | { kind: 'stance'; stance: 'for' | 'against' } | { kind: 'buyVote' }
  | { kind: 'buyShare'; platform: string } | { kind: 'sellShare'; platform: string }
  | { kind: 'goto'; platform: string }
  | { kind: 'gift'; faction: FactionId } | { kind: 'hail'; faction: FactionId }
  | { kind: 'treaty'; faction: FactionId; treaty: 'trade' | 'alliance' }
  | { kind: 'fulfil'; faction: FactionId } | { kind: 'refuse'; faction: FactionId }
  | { kind: 'project'; project: 'restore' | 'grant' | 'ship' };

type Tab = 'overview' | 'leaders' | 'council' | 'platforms';
const TABS: [Tab, string][] = [['overview', 'Overview'], ['leaders', 'Leaders'], ['council', 'Council'], ['platforms', 'Islands']];

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const fmt = (n: number) => Math.round(n).toLocaleString();
const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const md = (n: number) => `<span class="md">${GL.mandate}<span class="num">${fmt(n)}</span></span>`;
const cr = (n: number) => `<span class="price"><span class="cr">${GL.coin}</span><span class="num">${fmt(n)}</span></span>`;
const pretty = (s: string) => s[0].toUpperCase() + s.slice(1).replace(/([A-Z])/g, ' $1').toLowerCase();
const YOU = `<span class="portrait sm you-mark"><img src="${import.meta.env.BASE_URL}brand/pelagora-wave-mark.svg" alt=""></span>`;
const SPEAK = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

/** What wins each leader over, and what turns them against you. */
const TEMPER: Record<FactionId, { likes: string; hates: string }> = {
  halvorsen: { likes: 'Contracts delivered on time, exclusive deals, gifts', hates: 'Missed quotas, buying their shares, embargoes' },
  choir: { likes: 'A healthy sea around your islands, kept promises', hates: 'Polluted water, outbidding them at auction' },
  harbors: { likes: 'Steady trade of any kind, gifts', hates: 'Embargoes, share takeovers' },
};
const MOODS = ['Hostile', 'Wary', 'Neutral', 'Cordial', 'Allied'];
const SHIP = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 15h18l-2.5 4.5h-13z M6 15V9h7v6 M13 11h4v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';

/**
 * The Politics drawer. Overview shows the race for the Sector Charter and
 * what needs you; Leaders has one card per rival with their mood, what they
 * want and what you can do; Council is the vote; Islands lists platforms.
 * Timers and bars update in place, so buttons are not rebuilt every tick.
 */
export class DiplomacyPanel {
  private tab: Tab = 'overview';
  private lastHtml = '';
  private live = new Map<string, string>();
  private liveW = new Map<string, number>();
  private readonly tabs = new Map<Tab, HTMLButtonElement>();
  private readonly body: HTMLElement;
  private last: DiplomacyView | null = null;

  constructor(host: HTMLElement, private readonly act: (a: DiploAction) => void) {
    const seg = document.createElement('div');
    seg.className = 'segmented diplo-tabs';
    seg.setAttribute('role', 'tablist');
    for (const [t, label] of TABS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.innerHTML = `${label}<span class="tab-dot" hidden></span>`;
      b.onclick = () => this.setTab(t);
      this.tabs.set(t, b);
      seg.append(b);
    }
    this.body = document.createElement('div');
    this.body.className = 'diplo-body';
    this.body.addEventListener('click', (e) => this.onClick(e));
    host.append(seg, this.body);
    this.setTab('overview');
  }

  setTab(t: Tab) {
    this.tab = t;
    for (const [k, b] of this.tabs) b.setAttribute('aria-pressed', String(k === t));
    this.lastHtml = '';
    this.body.scrollTop = 0;
    if (this.last) this.render(this.last);
  }

  /** Attention dots for the rail icon: open offers, an auction you are losing, an undecided vote. */
  static alerts(v: DiplomacyView) {
    return {
      overview: false,
      leaders: v.offers.length > 0 || v.rivals.some((r) => r.request),
      platforms: !!v.auction && v.auction.leader !== 'player',
      council: !!v.vote && !v.vote.stance,
    };
  }

  render(v: DiplomacyView) {
    this.last = v;
    const a = DiplomacyPanel.alerts(v);
    for (const [k, b] of this.tabs) b.querySelector<HTMLElement>('.tab-dot')!.hidden = !a[k];
    this.live.clear();
    this.liveW.clear();
    let html: string;
    if (this.tab === 'overview') html = this.overviewHtml(v);
    else if (this.tab === 'platforms') html = this.platformsHtml(v);
    else if (!v.open) html = `<div class="empty">The rival leaders take notice of you once your first Operators move in. Until then, watch the race on the Overview and claim islands with Mandate.</div>`;
    else html = this.tab === 'leaders' ? this.leadersHtml(v) : this.councilHtml(v);
    if (html !== this.lastHtml) {
      this.lastHtml = html;
      this.body.innerHTML = html;
    }
    for (const [id, text] of this.live) {
      const e = this.body.querySelector<HTMLElement>(`[data-live="${id}"]`);
      if (e && e.textContent !== text) e.textContent = text;
    }
    for (const [id, w] of this.liveW) {
      const e = this.body.querySelector<HTMLElement>(`[data-livew="${id}"]`);
      if (e) e.style.width = `${Math.round(w * 1000) / 10}%`;
    }
  }

  /** A value that changes every tick, filled in after the structure is drawn. */
  private l(id: string, text: string) {
    this.live.set(id, text);
    return `<span data-live="${id}"></span>`;
  }
  private w(id: string, frac: number) {
    this.liveW.set(id, Math.max(0, Math.min(1, frac)));
    return `data-livew="${id}"`;
  }

  private mandateBar(v: DiplomacyView) {
    return `<div class="mandate-bar">
      <span class="cell-ico mandate">${GL.mandate}</span>
      <div class="mb-main"><span class="mb-label">Mandate</span><span class="mb-value num">${this.l('md', fmt(v.mandate))}</span></div>
      <span class="mb-rate num">${this.l('mdr', `+${v.rate.toFixed(1)}/min`)}</span>
    </div>`;
  }

  // --- Overview: the Charter race ---------------------------------------------------------------

  private overviewHtml(v: DiplomacyView) {
    const won = v.charter
      ? `<div class="charter-won ${v.charter.winner === 'player' ? 'pos' : 'neg'}">${v.charter.winner === 'player' ? 'You won the Sector Charter.' : `${esc(v.charter.name)} won the Sector Charter.`} <span class="sub">The race is over, but the sector lives on.</span></div>`
      : '';
    const rows = v.standings.map((r, i) => {
      const me = r.id === 'player';
      const face = me ? YOU : leaderPortrait(r.id as FactionId, 'portrait sm');
      return `<li class="race-row ${me ? 'you' : ''}" style="--fc:${r.color}">
        <span class="race-rank num">${i + 1}</span>${face}
        <div class="race-main">
          <div class="race-top"><span class="race-name">${esc(r.name)}</span><span class="race-tier">${r.tier}</span>${'home' in r && r.home ? `<button type="button" class="link" data-act="goto" data-p="${r.home}" title="Fly the camera to their home town">Visit</button>` : ''}</div>
          <div class="race-bar"><span ${this.w(`rb${r.id}`, r.progress)}></span></div>
          <div class="race-sub sub"><span class="num">${this.l(`rp${r.id}`, `${fmt(r.pop)} residents`)}</span> · ${r.islands} island${r.islands === 1 ? '' : 's'} · <span class="num">${this.l(`rbn${r.id}`, `${r.buildings}`)}</span> buildings</div>
        </div></li>`;
    }).join('');
    const todo: string[] = [];
    if (v.open) {
      if (v.vote && !v.vote.stance) todo.push(`<button type="button" class="todo" data-act="tab" data-t="council">${GL.diplomacy}<span>The Council votes on <b>${esc(v.vote.resolution.name)}</b>. Pick a side.</span></button>`);
      for (const r of v.rivals) if (r.request) todo.push(`<button type="button" class="todo" data-act="tab" data-t="leaders">${GL.coin}<span><b>${esc(r.leader)}</b> asks for ${r.request.amount} ${esc(r.request.name)}.</span></button>`);
      if (v.offers.length) todo.push(`<button type="button" class="todo" data-act="tab" data-t="leaders">${GL.coin}<span><b>${v.offers.length} trade offer${v.offers.length > 1 ? 's' : ''}</b> waiting for your signature.</span></button>`);
      if (v.auction && v.auction.leader !== 'player') todo.push(`<button type="button" class="todo" data-act="tab" data-t="platforms">${GL.flag}<span>${esc(FACTIONS[v.auction.faction].short)} are bidding for <b>${esc(v.auction.name)}</b>.</span></button>`);
    }
    return `${won}
      <article class="race">
        <div class="res-kicker">${GL.flag}The Sector Charter</div>
        <p class="race-goal">The first collective to house <b class="num">${fmt(v.charterPop)}</b> residents, <b class="num">${fmt(v.charterVisionaries)}</b> of them <b>Visionaries</b>, is named first in the sector (you have <b class="num">${fmt(Math.floor(v.visionaries))}</b> Visionaries). Rivals start from a single hub, just like you, and grow as you do.</p>
        <ol class="race-list">${rows}</ol>
      </article>
      ${v.effects.length ? `<h3 class="section">In effect</h3><ul class="effects">${v.effects.map((e) => `<li class="effect ${e.kind}" style="--fc:${FACTIONS[e.faction].color}">${leaderPortrait(e.faction, 'portrait sm')}<div><b>${esc(e.name)}</b><span class="sub">${esc(e.effect)}</span></div></li>`).join('')}</ul>` : ''}
      ${todo.length ? `<h3 class="section">Needs you</h3><div class="todos">${todo.join('')}</div>` : v.open ? '<p class="note">Nothing needs you right now.</p>' : ''}
      ${v.open ? this.mandateBar(v) : ''}
      ${v.open ? `<h3 class="section">Council projects</h3><p class="note">Spend Mandate on the sector. Each project costs more every time you fund it.</p>
        <div class="projects">${v.projects.map((p) => `<div class="project"><div><b>${esc(p.name)}</b><span class="sub">${esc(p.effect)}</span></div>
          <button type="button" class="btn mini" data-act="project" data-k="${p.id}">${md(p.cost)}</button></div>`).join('')}</div>` : ''}`;
  }

  // --- Leaders ---------------------------------------------------------------------------------------

  private leadersHtml(v: DiplomacyView) {
    return v.rivals.map((r) => {
      const offers = v.offers.filter((o) => o.faction === r.id).map((o) => {
        const g = GOODS[o.good].name;
        const what = o.kind === 'export'
          ? `They buy <b>${o.amount} ${esc(g)}</b> from you`
          : `They sell you <b>${o.amount} ${esc(g)}</b>, to ${esc(o.islandName)}`;
        return `<div class="offer">
          <div class="offer-top">${goodIcon(o.good, 'gico')}<div class="offer-main"><div>${what}</div>
            <div class="sub">${o.kind === 'export' ? 'You earn' : 'You pay'} ${cr(o.total)} over 6 min${o.exclusive ? ' · <span class="pill warn">Exclusive</span>' : ''}</div></div></div>
          <div class="offer-actions"><span class="sub">Expires in ${this.l(`oe${o.id}`, clock(o.left))}</span>
            <button type="button" class="link" data-act="decline" data-id="${o.id}">Decline</button>
            <button type="button" class="btn mini primary" data-act="accept" data-id="${o.id}">Sign</button></div>
        </div>`;
      }).join('');
      const contracts = v.contracts.filter((c) => c.faction === r.id).map((c) => {
        const g = GOODS[c.good].name;
        const behind = c.kind === 'export' && c.done / c.amount < c.due - 0.15;
        return `<div class="contract ${behind ? 'behind' : ''}">
          ${goodIcon(c.good, 'gico sm')}<div class="offer-main">
          <div class="contract-top"><span>${c.kind === 'export' ? 'Delivering' : 'Receiving'} ${esc(g)}</span><span class="num">${this.l(`cd${c.id}`, `${Math.floor(c.done)} / ${c.amount}`)}</span></div>
          <div class="gauge"><div ${this.w(`cw${c.id}`, c.done / c.amount)}></div></div>
          <div class="sub ship-status">${SHIP}${this.l(`cs${c.id}`, c.status)}</div>
          <div class="sub">${behind ? '<span class="warn-text">Behind schedule: missing units cost a penalty</span> · ' : ''}${this.l(`cl${c.id}`, clock(c.left))} left${c.exclusive ? ' · Exclusive' : ''}</div></div></div>`;
      }).join('');
      const pos = (r.attitude + 100) / 200;
      const mood = attitudeLabel(r.attitude);
      const state = r.sanction ? '<span class="pill neg">Sanctioning you</span>' : r.embargo ? '<span class="pill neg">Under your embargo</span>' : '';
      const t = TEMPER[r.id];
      const home = v.platforms.find((p) => p.owner === r.id && p.home);
      const giftOk = !r.embargo && r.giftWait <= 0 && v.credits >= r.giftCost;
      return `<article class="leader-card" style="--fc:${r.color}">
        <div class="leader-head">${leaderPortrait(r.id, 'portrait xl')}
          <div class="leader-id"><h3 class="leader-name">${esc(r.leader)}</h3><div class="sub">${esc(r.title)}</div><div class="leader-fac">${esc(r.name)}</div>
            <button type="button" class="btn mini hail" data-act="hail" data-f="${r.id}" title="Hear what ${esc(r.leader)} thinks of you">${SPEAK}Hail</button></div></div>
        <div class="rel">
          <div class="rel-top"><span class="label">Relationship</span><span class="rel-now ${r.attitude >= 20 ? 'pos' : r.attitude <= -20 ? 'neg' : ''}">${mood}</span>${state}</div>
          <div class="rel-scale"><span class="rel-mark" style="left:${(pos * 100).toFixed(1)}%"></span>${MOODS.map((m) => `<i class="${m === mood ? 'on' : ''}">${m}</i>`).join('')}</div>
        </div>
        <dl class="leader-stats">
          <div><dt>Tier</dt><dd>${r.tier}</dd></div>
          <div><dt>Residents</dt><dd class="num">${this.l(`lp${r.id}`, fmt(r.pop))}</dd></div>
          <div><dt>Islands</dt><dd class="num">${r.platforms.length}</dd></div>
          <div><dt>Council</dt><dd class="num">${r.votes} vote${r.votes > 1 ? 's' : ''}</dd></div>
        </dl>
        ${this.treatyHtml(v, r)}
        ${r.request ? `<div class="request">
          <div class="res-kicker">${GL.coin}Request · ${this.l(`rq${r.id}`, clock(r.request.left))} left</div>
          <p>Send <b>${r.request.amount} ${esc(r.request.name)}</b> from ${esc(r.request.islandName)} <span class="sub">(you have ${r.request.have})</span></p>
          <p class="sub">Reward: ${cr(r.request.pay)} · ${md(8)} · <span class="pos-text">+15 relationship</span>. Ignoring it costs 6.</p>
          <div class="offer-actions"><button type="button" class="link" data-act="refuse" data-f="${r.id}">Refuse</button>
            <button type="button" class="btn mini primary" data-act="fulfil" data-f="${r.id}" ${r.request.have >= r.request.amount ? '' : 'disabled'}>Send goods</button></div>
        </div>` : ''}
        <div class="temper"><div><span class="pos-text">Likes</span> ${esc(t.likes)}</div><div><span class="neg-text">Dislikes</span> ${esc(t.hates)}</div></div>
        ${offers || contracts ? `<div class="deals">${offers}${contracts}</div>` : `<div class="deals-empty sub">${r.embargo ? 'No trade while your embargo stands.' : r.sanction ? 'They refuse to trade until your waters recover.' : 'No offers right now. They make one every few minutes.'}</div>`}
        <div class="leader-actions">
          <button type="button" class="btn mini" data-act="gift" data-f="${r.id}" ${giftOk ? '' : 'disabled'} title="${r.giftWait > 0 ? 'You sent a gift recently' : 'Warms their attitude by 15. It fades over about half an hour.'}">${r.giftWait > 0 ? `Gift again in ${this.l(`gw${r.id}`, clock(r.giftWait))}` : `Send gift ${cr(r.giftCost)}`}</button>
          ${home ? `<button type="button" class="btn mini" data-act="goto" data-p="${home.id}">Visit ${esc(home.name)}</button>` : ''}
          <button type="button" class="link ${r.embargo ? '' : 'danger'}" data-act="embargo" data-f="${r.id}" title="${r.embargo ? 'Resume trade' : 'Cut trade: cancels contracts, makes their shares cheaper and costs them a Council vote. They will resent it.'}">${r.embargo ? 'Lift embargo' : 'Embargo'}</button>
        </div>
      </article>`;
    }).join('');
  }

  /** Trade Pact → Alliance, and what Hostile costs you. */
  private treatyHtml(v: DiplomacyView, r: DiplomacyView['rivals'][number]) {
    const T = v.treaties;
    const step = (kind: 'trade' | 'alliance', signed: boolean, check: { ok: boolean; reason?: string }, effect: string) => `
      <li class="treaty ${signed ? 'signed' : ''}">
        <div class="treaty-main"><b>${T[kind].name}</b><span class="sub">${esc(effect)}</span></div>
        ${signed ? '<span class="pill pos">Signed</span>'
          : `<button type="button" class="btn mini ${check.ok ? 'primary' : ''}" data-act="treaty" data-f="${r.id}" data-k="${kind}" ${check.ok ? '' : 'disabled'} title="${esc(check.reason ?? `Needs ${T[kind].minAttitude} relationship`)}">Sign ${md(T[kind].cost)}</button>`}
      </li>`;
    return `<div class="treaties">
      <div class="label">Treaties${r.ships ? ` · <span class="sub">${SHIP}${r.ships} ship${r.ships > 1 ? 's' : ''} at sea</span>` : ''}</div>
      <ul>${step('trade', r.treaty !== 'none', r.canTrade, T.trade.effect)}
      ${step('alliance', r.treaty === 'alliance', r.canAlly, `${r.perk.name}: ${r.perk.effect} They always vote with you, +1 Mandate/min.`)}</ul>
      <div class="hostile-note ${r.hostile ? 'on' : ''}"><span class="neg-text">${r.hostile ? 'Hostile now' : 'If Hostile'}:</span> ${esc(r.hostileAct.name)}. ${esc(r.hostileAct.effect)}</div>
    </div>`;
  }

  // --- Council ----------------------------------------------------------------------------------

  private councilHtml(v: DiplomacyView) {
    const vote = v.vote;
    const inForce = v.inForce
      ? `<div class="in-force"><span class="label">In force</span><b>${esc(v.inForce.name)}</b><span class="muted"> · ${esc(v.inForce.effect)} · ${this.l('if', clock(v.inForce.left))} left</span></div>`
      : `<div class="in-force muted">No resolution is in force.</div>`;
    if (!vote) return this.mandateBar(v) + inForce;
    const total = Math.max(1, vote.yes + vote.no);
    const posLabel = (p: number, promised: boolean) =>
      promised ? '<span class="pill pos">Promised</span>' : p > 0 ? '<span class="pill pos">For</span>' : p < 0 ? '<span class="pill neg">Against</span>' : '<span class="pill">Undecided</span>';
    const rows = vote.positions.map((p) => {
      const f = FACTIONS[p.id];
      const promised = vote.lobbied.includes(p.id);
      const canLobby = !!vote.stance && !promised;
      return `<li class="voter">${leaderPortrait(p.id, 'portrait sm')}
        <div class="voter-main"><span class="voter-name">${esc(f.leader)}</span><span class="sub">${esc(f.short)} · ${p.votes} vote${p.votes > 1 ? 's' : ''}</span></div>
        ${posLabel(p.pos, promised)}
        <button type="button" class="btn mini" data-act="lobby" data-f="${p.id}" ${canLobby ? '' : 'disabled'} title="${vote.stance ? 'Spend Mandate to win their vote. Friendlier rivals agree more often.' : 'Choose your side first'}">Lobby ${md(v.lobbyCost)}</button></li>`;
    }).join('');
    return `${this.mandateBar(v)}
      <article class="res-card">
        <div class="res-kicker">${GL.diplomacy}Ocean Council · vote closes in ${this.l('vl', clock(vote.left))}</div>
        <h3 class="res-name">${esc(vote.resolution.name)}</h3>
        <p class="res-effect">${esc(vote.resolution.effect)} <span class="muted">If passed, it holds for the next season.</span></p>
        <div class="tally" aria-label="For ${vote.yes}, against ${vote.no}">
          <div class="tally-bar"><span class="yes" style="width:${(vote.yes / total) * 100}%"></span><span class="no" style="width:${(vote.no / total) * 100}%"></span></div>
          <div class="tally-nums"><span class="pos">For <b class="num">${vote.yes}</b></span><span class="${vote.yes > vote.no ? 'pos' : 'neg'} verdict">${vote.yes > vote.no ? 'Passing' : 'Failing'}</span><span class="neg">Against <b class="num">${vote.no}</b></span></div>
        </div>
        <div class="segmented stance" role="group" aria-label="Your vote">
          <button type="button" data-act="stance" data-v="for" aria-pressed="${vote.stance === 'for'}">Vote for</button>
          <button type="button" data-act="stance" data-v="against" aria-pressed="${vote.stance === 'against'}">Vote against</button>
        </div>
        <ul class="voters">
          <li class="voter you">${YOU}
            <div class="voter-main"><span class="voter-name">Your collective</span><span class="sub">${vote.mine} vote${vote.mine > 1 ? 's' : ''}${vote.bought ? `, ${vote.bought} bought` : ''}</span></div>
            ${vote.stance ? posLabel(vote.stance === 'for' ? 1 : -1, false) : '<span class="pill">Undecided</span>'}
            <button type="button" class="btn mini" data-act="buyVote" title="An extra vote at this Council">+1 vote ${md(vote.voteCost)}</button></li>
          ${rows}
        </ul>
        <p class="note">Undecided leaders follow their mood: Cordial ones side with you, Wary ones against. A gift before the vote can tip them.</p>
      </article>
      ${inForce}`;
  }

  // --- Platforms ------------------------------------------------------------------------------------

  private platformsHtml(v: DiplomacyView) {
    const a = v.auction;
    const auction = a
      ? `<article class="auction ${a.leader === 'player' ? 'leading' : ''}" style="--fc:${FACTIONS[a.faction].color}">
          <div class="res-kicker">${GL.flag}Auction · ends in ${this.l('al', clock(a.left))}</div>
          <h3 class="res-name">${esc(a.name)}</h3>
          <p class="sub">${esc(FACTIONS[a.faction].name)} want this platform. Highest Mandate bid wins it.</p>
          <div class="bid-row"><div><span class="label">Highest bid</span><div class="bid-high">${md(a.high)} <span class="sub">${a.leader === 'player' ? 'yours' : esc(FACTIONS[a.faction].short)}</span></div></div>
            ${a.leader === 'player'
              ? '<span class="pill pos">You lead</span>'
              : `<button type="button" class="btn primary bid" data-act="bid" ${v.mandate >= a.next ? '' : 'disabled'}>Bid ${md(a.next)}</button>`}</div>
          <p class="note">Your bid is held from your Mandate until the auction ends. Bids in the last 15 seconds extend it.</p>
        </article>`
      : v.open && v.nextAuction !== null ? `<div class="in-force muted">${v.frozen ? 'The Platform Moratorium halts auctions this season.' : `Next platform auction in ${this.l('na', clock(v.nextAuction))}.`}</div>` : '';
    const traits = (p: DiplomacyView['platforms'][number]) =>
      [...p.fertility.map((f) => `Grows ${pretty(f)}`), ...p.deposits.map((d) => pretty(d === 'ruin' ? 'ruin salvage' : d === 'rareEarth' ? 'rare earths' : d))].join(' · ');
    const row = (p: DiplomacyView['platforms'][number]) => {
      let action = '';
      let status = '';
      if (p.owner === 'player') status = '<span class="pill pos">Yours</span>';
      else if (!p.owner) {
        status = p.locked ? '<span class="pill">Locked</span>' : '<span class="pill">Unclaimed</span>';
        if (!p.locked) action = a?.platform === p.id
          ? '<span class="sub">At auction</span>'
          : `<button type="button" class="btn mini primary" data-act="claim" data-p="${p.id}" ${v.available >= v.claimCost && !v.frozen ? '' : 'disabled'}>Claim ${md(v.claimCost)}</button>`;
      } else {
        const f = FACTIONS[p.owner];
        status = `<span class="pill" style="--fc:${f.color}"><i class="swatch"></i>${esc(f.short)}</span>`;
        const pips = Array.from({ length: p.home ? 3 : 5 }, (_, i) => `<i class="pip ${i < p.shares ? 'on' : ''}"></i>`).join('');
        action = `<div class="shares"><span class="pips" title="${p.shares} of ${p.home ? '5 (3 for sale)' : 5} shares">${pips}</span>
          ${p.shares < p.maxShares ? `<button type="button" class="btn mini" data-act="buyShare" data-p="${p.id}" title="${p.home ? 'A home platform: shares pay dividends, but it cannot be taken over' : 'Own all 5 shares to take the platform over, buildings and all'}">Buy share ${cr(p.sharePrice)}</button>` : ''}
          ${p.shares ? `<button type="button" class="link" data-act="sellShare" data-p="${p.id}">Sell</button>` : ''}</div>`;
      }
      return `<li class="plat">
        <div class="plat-top"><button type="button" class="plat-name" data-act="goto" data-p="${p.id}" title="Show on the map">${esc(p.name)}</button>${status}</div>
        <div class="sub">${REGION_NAMES[p.region]}${traits(p) ? ` · ${traits(p)}` : ''}${p.dividend ? ` · <span class="pos-text">+${fmt(p.dividend)} cr/min dividends</span>` : ''}</div>
        ${action ? `<div class="plat-action">${action}</div>` : ''}</li>`;
    };
    const groups: [string, DiplomacyView['platforms']][] = [
      ['Unclaimed', v.platforms.filter((p) => !p.owner)],
      ['Rival platforms', v.platforms.filter((p) => p.owner && p.owner !== 'player')],
      ['Your platforms', v.platforms.filter((p) => p.owner === 'player')],
    ];
    return `${v.open ? this.mandateBar(v) : ''}${auction}
      ${groups.filter(([, list]) => list.length).map(([name, list]) => `<h3 class="section">${name}</h3><ul class="plats">${list.map(row).join('')}</ul>`).join('')}`;
  }

  private onClick(e: Event) {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!t || (t as HTMLButtonElement).disabled) return;
    const d = t.dataset;
    switch (d.act) {
      case 'claim': return this.act({ kind: 'claim', platform: d.p! });
      case 'bid': return this.act({ kind: 'bid' });
      case 'accept': return this.act({ kind: 'accept', id: Number(d.id) });
      case 'decline': return this.act({ kind: 'decline', id: Number(d.id) });
      case 'embargo': return this.act({ kind: 'embargo', faction: d.f as FactionId });
      case 'lobby': return this.act({ kind: 'lobby', faction: d.f as FactionId });
      case 'stance': return this.act({ kind: 'stance', stance: d.v as 'for' | 'against' });
      case 'buyVote': return this.act({ kind: 'buyVote' });
      case 'buyShare': return this.act({ kind: 'buyShare', platform: d.p! });
      case 'sellShare': return this.act({ kind: 'sellShare', platform: d.p! });
      case 'goto': return this.act({ kind: 'goto', platform: d.p! });
      case 'gift': return this.act({ kind: 'gift', faction: d.f as FactionId });
      case 'hail': return this.act({ kind: 'hail', faction: d.f as FactionId });
      case 'treaty': return this.act({ kind: 'treaty', faction: d.f as FactionId, treaty: d.k as 'trade' | 'alliance' });
      case 'fulfil': return this.act({ kind: 'fulfil', faction: d.f as FactionId });
      case 'refuse': return this.act({ kind: 'refuse', faction: d.f as FactionId });
      case 'project': return this.act({ kind: 'project', project: d.k as 'restore' | 'grant' | 'ship' });
      case 'tab': return this.setTab(d.t as Tab);
    }
  }
}

/**
 * A leader's message, like the character notifications in island builders:
 * their portrait, name and a line of speech, optionally read aloud.
 */
export class CommCard {
  readonly el: HTMLElement;
  private queue: { f: FactionId; text: string; kind: string; clip?: string }[] = [];
  private timer = 0;
  private showing = false;
  voices = localStorage.getItem('pelagora.voices') !== 'off';

  private current: FactionId | null = null;

  constructor(onOpen: (f: FactionId) => void) {
    this.el = document.createElement('aside');
    this.el.className = 'panel comm';
    this.el.hidden = true;
    this.el.setAttribute('role', 'status');
    this.el.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-dismiss]')) return this.next();
      const f = this.current;
      this.next();
      if (f) onOpen(f);
    });
  }

  setVoices(on: boolean) {
    this.voices = on;
    localStorage.setItem('pelagora.voices', on ? 'on' : 'off');
    if (!on) stopVoice();
  }

  say(f: FactionId, text: string, kind: 'good' | 'bad' | 'info', clip?: string) {
    this.queue.push({ f, text, kind, clip });
    if (this.queue.length > 3) this.queue.shift();
    if (!this.showing) this.next();
  }

  private next() {
    clearTimeout(this.timer);
    const m = this.queue.shift();
    if (!m) {
      this.showing = false;
      this.el.hidden = true;
      return;
    }
    this.showing = true;
    this.current = m.f;
    const fac = FACTIONS[m.f];
    this.el.style.setProperty('--fc', fac.color);
    this.el.dataset.kind = m.kind;
    this.el.innerHTML = `${leaderPortrait(m.f, 'portrait lg')}
      <div class="comm-main"><div class="comm-who"><span class="comm-name">${esc(fac.leader)}</span><span class="sub">${esc(fac.name)}</span></div>
      <p class="comm-text">“${esc(m.text)}”</p><span class="comm-hint">Click to talk</span></div>
      <button type="button" class="ibtn comm-x" data-dismiss aria-label="Dismiss">${GL.close}</button>`;
    this.el.hidden = false;
    this.el.classList.remove('in');
    void this.el.offsetWidth;
    this.el.classList.add('in');
    if (this.voices) speakLine(m.f, m.clip, m.text);
    this.timer = window.setTimeout(() => this.next(), Math.max(7000, m.text.length * 75));
  }

}
