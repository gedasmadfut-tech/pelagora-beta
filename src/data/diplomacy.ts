import type { Good } from './goods';
import type { TierId } from './economy';

/**
 * Stage 6: rival collectives, contracts, platform claims, shares and the
 * Ocean Council. No combat: rivals compete with Mandate, credits and votes.
 */

export type FactionId = 'halvorsen' | 'choir' | 'harbors';

export interface Faction {
  id: FactionId;
  name: string;
  short: string;
  leader: string;
  title: string;
  /** Banner colour. */
  color: string;
  /** Emblem drawn in the portrait medallion (SVG paths, 40×40). */
  emblem: string;
  blurb: string;
  /** Their home platform on the map. */
  home: string;
  /** Mandate gained per minute. */
  mandatePerMin: number;
  /** Highest bid they will make, as a multiple of the claim price. */
  bidReach: number;
  /** Council votes before outposts and embargoes. */
  votes: number;
  /** Attitude they drift toward over time. */
  baseAttitude: number;
  /** Price multipliers: what they pay you for goods, and what they charge. */
  buyMul: number;
  sellMul: number;
  /** Chance a delivery or payment slips (Nine Harbors). */
  unreliable: number;
  /** Attitude lost when you buy a share of one of their platforms. */
  shareAnger: number;
  /** Speech settings for their voiced lines. */
  voice: { pitch: number; rate: number };
  /** The buildings their towns are made of. */
  town: string[];
}

export const FACTIONS: Record<FactionId, Faction> = {
  halvorsen: {
    id: 'halvorsen', name: 'Halvorsen Deepworks', short: 'Halvorsen', leader: 'Saga Halvorsen', title: 'Managing Director',
    color: '#7FA3C8',
    emblem: '<path d="M20 5 L33 20 L20 35 L7 20 Z" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M20 12 V28 M14 20 H26" stroke="currentColor" stroke-width="2.4"/>',
    blurb: 'Corporate, efficient and cold. Pays well for steady supply and wants exclusive deals.',
    home: 'ironkeel', mandatePerMin: 6, bidReach: 2.4, votes: 3, baseAttitude: 0, buyMul: 1.3, sellMul: 1.0, unreliable: 0,
    shareAnger: 12, voice: { pitch: 0.8, rate: 1.02 },
    town: ['housing2', 'housing2', 'recycler', 'fillet', 'desal', 'solar', 'housing2', 'brewery', 'tailor'],
  },
  choir: {
    id: 'choir', name: 'The Coral Choir', short: 'Coral Choir', leader: 'Ilo Marest', title: 'First Cantor',
    color: '#E58B6C',
    emblem: '<path d="M20 33 C9 33 7 22 13 17 C18 13 25 16 24 22 C23 26 18 26 17 22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M20 33 V7 M20 15 L27 10 M20 21 L12 15" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    blurb: 'Eco-spiritual reef keepers. Warm while the sea is healthy, they sanction polluters.',
    home: 'canticle', mandatePerMin: 4, bidReach: 1.7, votes: 3, baseAttitude: 10, buyMul: 1.25, sellMul: 1.1, unreliable: 0,
    shareAnger: 8, voice: { pitch: 1.25, rate: 0.92 },
    town: ['housing', 'housing', 'teaDryer', 'commons', 'housing', 'desal', 'housing', 'press'],
  },
  harbors: {
    id: 'harbors', name: 'Nine Harbors Syndicate', short: 'Nine Harbors', leader: 'Tamsin Vey', title: 'Broker of the Ninth Quay',
    color: '#B793DD',
    emblem: '<circle cx="20" cy="20" r="13" fill="none" stroke="currentColor" stroke-width="2.2"/>' +
      [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
        const a = (i / 9) * Math.PI * 2 - Math.PI / 2;
        return `<circle cx="${(20 + Math.cos(a) * 8).toFixed(1)}" cy="${(20 + Math.sin(a) * 8).toFixed(1)}" r="1.7" fill="currentColor"/>`;
      }).join(''),
    blurb: 'Opportunistic traders. Cheap goods, quick money, and contracts that sometimes slip.',
    home: 'ninefold', mandatePerMin: 5, bidReach: 1.5, votes: 2, baseAttitude: 15, buyMul: 1.15, sellMul: 0.72, unreliable: 0.2,
    shareAnger: 3, voice: { pitch: 1.05, rate: 1.12 },
    town: ['housing2', 'brewery', 'housing2', 'desal', 'housing', 'fiberMill', 'housing2', 'press'],
  },
};
export const FACTION_IDS = Object.keys(FACTIONS) as FactionId[];

/** What a unit of each good is worth in contracts. */
export const GOOD_VALUE: Record<Good, number> = {
  water: 4, kelp: 4, nutrientBars: 10, kelpTea: 14, scrap: 8, fish: 6, proteinFillets: 16, algae: 5, fiber: 9,
  workwear: 22, synthAle: 20, alloy: 24, silica: 10, smartGlass: 40, bioplastic: 18, bioGoods: 45, wafers: 50,
  microchips: 90, climatePods: 120, coral: 8, coralBread: 22, saltcane: 8, seaRum: 30, coolantGel: 20,
  coolingSuits: 50, rareEarths: 40, coffeeCherries: 12, heirloomCoffee: 60,
};

/** Mandate per resident per minute, by tier; plus a base. */
export const MANDATE_PER_RESIDENT: Record<TierId, number> = {
  settlers: 0.01, operators: 0.025, specialists: 0.05, visionaries: 0.1, reefborn: 0.03, ventkeepers: 0.06,
};
export const MANDATE_BASE = 1;
export const START_MANDATE = 20;

/** Mandate to claim a platform: grows with each one you already hold. */
export const claimPrice = (extraOwned: number) => 30 + 20 * extraOwned;

export const CONTRACT_TIME = 360;
export const OFFER_TIME = 150;
export const AUCTION_TIME = 120;
/** Seconds between platform auctions. */
export const AUCTION_EVERY = 300;
export const SHARES = 5;
/** Home platforms: at most this many shares are for sale. */
export const HOME_SHARES = 3;
export const SHARE_DIVIDEND = 0.025;
export const LOBBY_COST = 15;
export const VOTE_COST = 10;
export const SEASON_LENGTH = 600;

export type ResolutionId = 'dredgeTax' | 'openLanes' | 'reefZone' | 'freePort' | 'moratorium' | 'housingBond';

export interface Resolution {
  id: ResolutionId;
  name: string;
  effect: string;
  /** Where each faction stands without lobbying: +1 for, −1 against, 0 open. */
  stance: Record<FactionId, -1 | 0 | 1>;
}

export const RESOLUTIONS: Record<ResolutionId, Resolution> = {
  dredgeTax: {
    id: 'dredgeTax', name: 'Dredging Tax', effect: 'Polluting buildings cost 25% more upkeep.',
    stance: { halvorsen: -1, choir: 1, harbors: 0 },
  },
  openLanes: {
    id: 'openLanes', name: 'Open Shipping Lanes', effect: 'Freighters sail 25% faster. Contracts pay 10% more.',
    stance: { halvorsen: 1, choir: -1, harbors: 1 },
  },
  reefZone: {
    id: 'reefZone', name: 'Reef Protection Zone', effect: 'Ocean Health targets +10 in both regions. Dredges work 25% slower.',
    stance: { halvorsen: -1, choir: 1, harbors: 0 },
  },
  freePort: {
    id: 'freePort', name: 'Free Port Accord', effect: 'Trade contracts pay 20% more. No exclusive deals.',
    stance: { halvorsen: -1, choir: 0, harbors: 1 },
  },
  moratorium: {
    id: 'moratorium', name: 'Platform Moratorium', effect: 'No platform claims or auctions.',
    stance: { halvorsen: -1, choir: 1, harbors: -1 },
  },
  housingBond: {
    id: 'housingBond', name: 'Housing Bond', effect: 'Residents pay 10% more tax. All upkeep +5%.',
    stance: { halvorsen: 0, choir: 0, harbors: 1 },
  },
};
export const RESOLUTION_IDS = Object.keys(RESOLUTIONS) as ResolutionId[];


// --- Treaties, alliance perks and hostile acts ------------------------------------------------------

export type TreatyId = 'none' | 'trade' | 'alliance';

/** Treaties you sign with a rival. Each needs a warmer relationship than the last. */
export const TREATIES = {
  trade: {
    name: 'Trade Pact', cost: 40, minAttitude: 15, breakBelow: -10,
    effect: 'Their trader ships call at your piers to buy your surplus and sell you what you lack. Their contracts pay 15% more.',
  },
  alliance: {
    name: 'Alliance', cost: 120, minAttitude: 50, breakBelow: 20,
    effect: 'Their perk applies to your whole collective, they always vote with you on the Council and send +1 Mandate a minute.',
  },
} as const;

/** What each rival gives you as an ally. */
export const ALLIANCE_PERK: Record<FactionId, { name: string; effect: string }> = {
  halvorsen: { name: 'Deepworks Engineering', effect: 'Industrial buildings cost 20% less upkeep.' },
  choir: { name: 'Reef Covenant', effect: 'Ocean Health targets +10, and marine farms yield 15% more.' },
  harbors: { name: 'Ninth Quay Charter', effect: 'Your freighters sail 25% faster, and traders pay 15% more.' },
};

/** What each rival does to you while Hostile. */
export const HOSTILE_ACT: Record<FactionId, { name: string; effect: string }> = {
  halvorsen: { name: 'Supplier squeeze', effect: 'Your industrial buildings cost 20% more upkeep.' },
  choir: { name: 'Reef protest', effect: 'Your marine farms yield 20% less.' },
  harbors: { name: 'Raiding crews', effect: 'Every few minutes a crew skims cargo off a freighter, or credits off your books.' },
};

/** Buildings counted as industry for Halvorsen's perk and squeeze. */
export const INDUSTRY = new Set(['dredge', 'recycler', 'silicaDredge', 'glassworks', 'bioReactor', 'moulding', 'waferPlant', 'chipFab', 'podAssembly', 'fiberMill', 'tailor', 'fillet', 'brewery', 'press']);

/** Seconds between a rival's requests for help, and how long one stays open. */
export const REQUEST_EVERY = 420;
export const REQUEST_TIME = 200;
/** Seconds between trader-ship visits under a Trade Pact. */
export const TRADER_EVERY = 210;
/** Seconds between hostile acts. */
export const HOSTILE_EVERY = 300;

export function attitudeLabel(a: number) {
  if (a >= 50) return 'Allied';
  if (a >= 20) return 'Cordial';
  if (a > -20) return 'Neutral';
  if (a > -50) return 'Wary';
  return 'Hostile';
}

type Lines = Record<string, string[]>;

/** What each leader says. `{p}` is a platform, `{g}` a good, `{n}` a number. */
export const LINES: Record<FactionId, Lines> = {
  halvorsen: {
    hello: ['Director Halvorsen, Deepworks. I\'ve read your balance sheet. It was… brief. Let\'s see if you grow into it.'],
    auction: ['Deepworks has filed for {p}. Our surveyors were there before your coffee was cold.', '{p} has been on our books for months. The auction is merely a formality.'],
    outbid: ['How enterprising. Deepworks raises. Do try to keep up.', 'Bidding with borrowed Mandate? Interesting strategy. Raising.'],
    wonAuction: ['{p} is ours. I\'ll have the signage changed by morning.'],
    lostAuction: ['Take it. I\'ve seen the maintenance reports. You\'ll be begging me to buy it back.'],
    offer: ['Deepworks requires {g}. Consistent volume, punctual delivery. Can you manage that?', 'A supply contract for {g}. I suggest you read it carefully. Then sign it.'],
    exclusive: ['An exclusive contract for {g}. While it runs, you\'re ours. Commercially speaking.'],
    done: ['Delivered in full. On schedule. You may yet be worth knowing.'],
    failed: ['Your delivery failed. The penalty is deducted. I trust it won\'t happen again.'],
    share: ['Buying our shares, are we? Charming. My lawyers adore a challenge.'],
    takeover: ['You bought {p} out from under me. Well played. Enjoy it while it lasts.'],
    embargo: ['An embargo. How quaint. Deepworks has weathered worse storms than you.'],
    lift: ['Trade resumes. Let the record show I was the reasonable one.'],
    lobbyYes: ['Deepworks will vote with you on {p}. I keep a ledger of favours.'],
    lobbyNo: ['On {p}? Absolutely not. It doesn\'t add up.'],
    voteWon: ['The Council reached the correct conclusion. Eventually.'],
    voteLost: ['The Council has chosen poorly. Deepworks will be here to clean up the mess.'],
    gift: ['A transfer, with no invoice attached? Highly irregular. And appreciated.'],
    friendly: ['Clean books, quotas met, no surprises. I could almost call you a colleague.'],
    cold: ['You\'ll get nothing from me until your conduct improves. My door is closed.'],
    pact: ['A trade pact. Clean terms, mutual benefit. Do not make me regret it.'],
    alliance: ['An alliance with Deepworks. Our engineers are at your disposal. Use them well.'],
    request: ['Deepworks has a shortfall of {g}. Cover it, and I will remember.'],
    thanks: ['Received in full. That is how partners behave.'],
    hostile: ['Your suppliers have found new priorities. Ours.'],
    broken: ['Our agreement is void. You know why.'],
  },
  choir: {
    hello: ['Welcome, little hull. The reef has heard you coming for days. Sail softly, and we will sing you home.'],
    auction: ['The Choir will keep {p}. The water asks for gardeners, not landlords.', 'We bid on {p}. Something lives beneath it that you have not yet noticed.'],
    outbid: ['You want it so badly? Then the current carries our bid higher.', 'The tide turns. The Choir answers.'],
    wonAuction: ['{p} belongs to the reef now. Where your cranes would stand, the kelp will rise.'],
    lostAuction: ['It is yours, then. Tread lightly. The water remembers every footstep.'],
    offer: ['Our singers have need of {g}. Will you share with your neighbours?', 'An exchange: {g} for the Choir, and honest credit for you. The sea likes balance.'],
    done: ['Every crate arrived. Tonight, your name is in our song.'],
    failed: ['You promised, and the sea stayed empty. The reef remembers promises.'],
    share: ['Shares in a reef? Child, you cannot own a song. But you may listen.'],
    takeover: ['You have taken {p}. We will sing of it, slowly, and sadly.'],
    embargo: ['You close your harbours to us. The sea has never closed itself to anyone.'],
    lift: ['The harbours open. Good. Grudges are heavy, and we live underwater.'],
    lobbyYes: ['On {p}, our voices join yours. Sing loudly.'],
    lobbyNo: ['The reef will not agree. On {p}, we sing our own song.'],
    voteWon: ['The Council listened to the sea today. How rare. How lovely.'],
    voteLost: ['The Council has stopped its ears with gold. The tide will remind them.'],
    sanction: ['Your waters are choking, and the fish are leaving. Until they return, the Choir will neither trade with you nor vote for you.'],
    forgive: ['The water clears. We lift our sanctions. Keep it this way, little hull.'],
    praise: ['Can you hear it? The fish have come back to your platforms. Thank you.'],
    gift: ['A gift, given freely. The reef will remember it, as it remembers the rain.'],
    friendly: ['Your waters run clear, neighbour. Tonight the whole reef sings for your harbours.'],
    cold: ['Your cranes are loud and your waters are sick. Come back when you\'ve learned to listen.'],
    pact: ['Our boats will call at your piers now. Trade gently.'],
    alliance: ['The reef takes you in, neighbour. Your waters are ours to tend, too.'],
    request: ['The reef is hungry for {g}. Will you send some to us?'],
    thanks: ['The crates arrived. Tonight the whole reef sings for you.'],
    hostile: ['Our divers stand between your nets and the fish. The sea is not yours to empty.'],
    broken: ['We cannot sing beside you any longer.'],
  },
  harbors: {
    hello: ['Welcome to Nine Harbors, darling! Anything you want, we have it. Or we know a fella.'],
    auction: ['Nine Harbors has bid on {p}. Nothing personal, sugar. It\'s just a steal.', 'Ooh, {p}! I want it. Care to make it interesting?'],
    outbid: ['Oh, so you\'re playing? Fine. We raise.', 'More Mandate? Somebody\'s sweet on {p}.'],
    wonAuction: ['Sold, to the lady with the best smile! Pleasure doing business.'],
    lostAuction: ['Keep it, then. There\'s always another deal floating by.'],
    offer: ['Fresh {g}, straight from our holds. Don\'t ask where we got them. Interested?', 'We\'ll buy {g} off you. Prompt payment. Mostly.'],
    done: ['All square, partner! Come back anytime. Bring friends. Bring cash.'],
    failed: ['Short on the delivery? Happens to the best of us. Costs you, though.'],
    slip: ['A shipment fell off the boat. These things happen. No refunds, but no charge either.'],
    share: ['Buying shares in our quays? Smart money. I can\'t even blame you.'],
    takeover: ['You bought {p} right out from under me. Cheeky. I like it.'],
    embargo: ['An embargo? Bad for business. Mostly yours, sweetheart.'],
    lift: ['Back in business! No hard feelings. Well, a few. I\'ll get over it.'],
    lobbyYes: ['For the right price, Nine Harbors votes your way on {p}. Pleasure.'],
    lobbyNo: ['On {p}? Not a chance, darling. It\'d cost me money.'],
    voteWon: ['Good result. Profitable result. My favourite kind.'],
    voteLost: ['Bad for trade. Oh well. We\'ve survived worse councils.'],
    gift: ['Credits, no strings attached? Darling, you\'re finally learning how this sector works.'],
    friendly: ['My favourite customer! Whatever you need, the Ninth Quay can find it. For a price, of course.'],
    cold: ['Business is business, and right now, darling, you\'re bad for business.'],
    pact: ['A pact! My traders will be at your quays by morning, darling.'],
    alliance: ['Partners, properly. The Ninth Quay opens every door for you.'],
    request: ['I need {g}, quick and quiet. Help a friend out?'],
    thanks: ['Delivered! You are my favourite, you know that?'],
    hostile: ['Funny thing, cargo. It goes missing around people who cross me.'],
    broken: ['Deal is off, sweetheart. Nothing personal.'],
  },
};
