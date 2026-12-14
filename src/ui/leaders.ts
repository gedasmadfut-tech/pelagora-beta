import { FACTIONS, type FactionId } from '../data/diplomacy';

/**
 * Rival leaders' faces and voices.
 *
 * Portraits come from public/portraits/manifest.json (faction → file), so a
 * painted or generated PNG can replace the bundled SVG without code changes.
 * Recorded lines come from public/voices/manifest.json (see
 * scripts/gen-voices.mjs); a line with no recording is read by the browser's
 * best English voice, picked per leader.
 */

let portraits: Record<string, string> = { halvorsen: 'halvorsen.svg', choir: 'choir.svg', harbors: 'harbors.svg' };
let clips: Record<string, string> = {};

export async function loadLeaderAssets() {
  const get = async (url: string) => {
    try {
      const r = await fetch(url, { cache: 'no-cache' });
      return r.ok ? ((await r.json()) as Record<string, string>) : null;
    } catch {
      return null;
    }
  };
  const [p, v] = await Promise.all([get(import.meta.env.BASE_URL + 'portraits/manifest.json'), get(import.meta.env.BASE_URL + 'voices/manifest.json')]);
  if (p) portraits = { ...portraits, ...p };
  if (v) clips = v;
}

export const portraitUrl = (f: FactionId) => `${import.meta.env.BASE_URL}portraits/${portraits[f]}`;

/** A leader's painted portrait in a frame of their colour. */
export const leaderPortrait = (f: FactionId, cls = 'portrait') =>
  `<span class="${cls} leader" style="--fc:${FACTIONS[f].color}"><img src="${portraitUrl(f)}" alt="${FACTIONS[f].leader}" draggable="false"></span>`;

// --- Voices ---------------------------------------------------------------------------------------

/** Preferred browser voices per leader, best first. "Online (Natural)" voices are the neural ones in Edge. */
const PREFER: Record<FactionId, { names: string[]; gender: 'f' | 'm' }> = {
  // Cool, clipped, executive.
  halvorsen: { names: ['Sonia', 'Libby', 'Maisie', 'Google UK English Female', 'Hazel', 'Susan', 'Emma', 'Zira'], gender: 'f' },
  // Warm, slow, an old man of the reef.
  choir: { names: ['Ryan', 'Thomas', 'Christopher', 'Guy', 'Google UK English Male', 'George', 'David', 'Mark'], gender: 'm' },
  // Bright, quick, playful.
  harbors: { names: ['Aria', 'Jenny', 'Michelle', 'Ava', 'Google US English', 'Samantha', 'Zira'], gender: 'f' },
};
const MALE = /\b(guy|ryan|thomas|christopher|eric|george|david|mark|james|daniel|brian|andrew|roger|steffan|male)\b/i;

function pickVoice(f: FactionId, taken: Set<SpeechSynthesisVoice>) {
  const all = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('en'));
  if (!all.length) return null;
  const pref = PREFER[f];
  const score = (v: SpeechSynthesisVoice) => {
    let s = 0;
    const i = pref.names.findIndex((n) => v.name.includes(n));
    if (i >= 0) s += 40 - i * 3;
    if (/natural|online|neural/i.test(v.name)) s += 25;
    const male = MALE.test(v.name);
    if ((pref.gender === 'm') === male) s += 15;
    if (taken.has(v)) s -= 30;
    return s;
  };
  return all.slice().sort((a, b) => score(b) - score(a))[0];
}

const chosen = new Map<FactionId, SpeechSynthesisVoice | null>();
function voiceFor(f: FactionId) {
  if (!chosen.has(f) || !chosen.get(f)) {
    const taken = new Set([...chosen.values()].filter((v): v is SpeechSynthesisVoice => !!v));
    chosen.set(f, pickVoice(f, taken));
  }
  return chosen.get(f) ?? null;
}
if ('speechSynthesis' in window) speechSynthesis.addEventListener?.('voiceschanged', () => chosen.clear());

let playing: HTMLAudioElement | null = null;

export function stopVoice() {
  playing?.pause();
  playing = null;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

/** Speak a line: the recording if there is one, otherwise the browser's voice. */
export function speakLine(f: FactionId, clip: string | undefined, text: string, volume = 0.85) {
  stopVoice();
  const file = clip ? clips[`${f}/${clip}`] : undefined;
  if (file) {
    const a = new Audio(`${import.meta.env.BASE_URL}voices/${file}`);
    a.volume = volume;
    playing = a;
    a.play().catch(() => synth(f, text, volume));
    return;
  }
  synth(f, text, volume);
}

function synth(f: FactionId, text: string, volume: number) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  const v = FACTIONS[f].voice;
  const voice = voiceFor(f);
  if (voice) u.voice = voice;
  // Neural voices sound best near their natural pitch; only nudge them.
  const neural = !!voice && /natural|online|neural/i.test(voice.name);
  u.pitch = neural ? 1 + (v.pitch - 1) * 0.4 : v.pitch;
  u.rate = neural ? 1 + (v.rate - 1) * 0.6 : v.rate;
  u.volume = volume;
  speechSynthesis.speak(u);
}

/** The name of the voice a leader will use, for the settings panel. */
export function voiceName(f: FactionId) {
  if (Object.keys(clips).some((k) => k.startsWith(`${f}/`))) return 'Recorded voice';
  return voiceFor(f)?.name.replace(/^Microsoft /, '').replace(/ Online \(Natural\).*$/, ' (natural)') ?? 'No voice available';
}
