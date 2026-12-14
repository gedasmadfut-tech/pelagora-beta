/**
 * Session history for the City stats view and the Tideline tick.
 * Samples are taken from live simulation values while the game runs; nothing here is invented data.
 */
export interface Sample {
  /** Seconds of unpaused play since the HUD started. */
  t: number;
  credits: number;
  net: number;
  pop: number;
  ocean: number | null;
}

export class History {
  private readonly samples: Sample[] = [];

  /** @param max samples kept  @param every seconds between samples */
  constructor(readonly max = 60, readonly every = 10) {}

  get length() {
    return this.samples.length;
  }

  get all(): readonly Sample[] {
    return this.samples;
  }

  /** Adds a sample when enough play time has passed. Returns true when one was added. */
  offer(s: Sample): boolean {
    const last = this.samples.at(-1);
    if (last && s.t - last.t < this.every) return false;
    this.samples.push(s);
    if (this.samples.length > this.max) this.samples.shift();
    return true;
  }

  /** The sample taken about `seconds` ago, or the oldest one, or null with no history. */
  ago(seconds: number, now: number): Sample | null {
    if (!this.samples.length) return null;
    for (let i = this.samples.length - 1; i >= 0; i--) if (now - this.samples[i].t >= seconds) return this.samples[i];
    return this.samples[0];
  }
}

// --- self checks (run once at load, cheap) ------------------------------------------
{
  const h = new History(3, 10);
  console.assert(h.ago(60, 0) === null, 'history: empty history has no past sample');
  console.assert(h.offer({ t: 0, credits: 100, net: 5, pop: 10, ocean: 70 }), 'history: first sample is kept');
  console.assert(!h.offer({ t: 4, credits: 101, net: 5, pop: 10, ocean: 70 }), 'history: samples closer than `every` are skipped');
  h.offer({ t: 10, credits: 120, net: 6, pop: 12, ocean: 71 });
  h.offer({ t: 20, credits: 140, net: 6, pop: 14, ocean: 72 });
  h.offer({ t: 30, credits: 160, net: 7, pop: 16, ocean: 73 });
  console.assert(h.length === 3, 'history: keeps at most `max` samples');
  console.assert(h.all[0].t === 10, 'history: drops the oldest sample first');
  console.assert(h.ago(15, 30)?.t === 10, 'history: ago() finds the sample at least that old');
  console.assert(h.ago(500, 30)?.t === 10, 'history: ago() falls back to the oldest sample');
}
