// Web Audio tone engine for the ear-vs-ear test.
// Each tone goes to exactly one headphone channel through a ChannelMerger, so the other ear gets true silence
// (a stereo panner would leak). Levels are in dB relative to REF_GAIN, the reference the person sets to a
// comfortable volume. Uncalibrated headphones cannot give dB HL, so only the difference between ears is used.
import type { Ear } from "./types";

const REF_GAIN = 0.25;
export const MIN_DB = -100;
export const MAX_DB = -6;
export const START_DB = -35;

let ctx: AudioContext | null = null;

export function audio(): AudioContext {
  if (!ctx) ctx = new AudioContext({ latencyHint: "interactive" });
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export const dbToGain = (db: number) => REF_GAIN * Math.pow(10, db / 20);

/** Plays three short pulses of a pure tone in one ear. Resolves when the last pulse ends. */
export function playPulses(freq: number, ear: Ear, db: number, pulses = 3, on = 0.26, off = 0.16): Promise<void> {
  const ac = audio();
  const osc = ac.createOscillator();
  osc.type = "sine";
  osc.frequency.value = freq;
  const gain = ac.createGain();
  gain.gain.value = 0;
  const merger = ac.createChannelMerger(2);
  osc.connect(gain);
  gain.connect(merger, 0, ear === "left" ? 0 : 1);
  merger.connect(ac.destination);

  const peak = dbToGain(Math.min(MAX_DB, db));
  const t0 = ac.currentTime + 0.03;
  const ramp = 0.025;
  for (let i = 0; i < pulses; i++) {
    const s = t0 + i * (on + off);
    gain.gain.setValueAtTime(0, s);
    gain.gain.linearRampToValueAtTime(peak, s + ramp);
    gain.gain.setValueAtTime(peak, s + on - ramp);
    gain.gain.linearRampToValueAtTime(0, s + on);
  }
  const end = t0 + pulses * (on + off);
  osc.start(t0);
  osc.stop(end + 0.05);
  // Resolve on the timer too: a suspended AudioContext (background tab, no audio device) never fires onended.
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      try {
        merger.disconnect();
      } catch {
        /* already disconnected */
      }
      resolve();
    };
    osc.onended = finish;
    setTimeout(finish, (end - ac.currentTime + 0.15) * 1000);
  });
}

/**
 * Simplified Hughson-Westlake staircase: down 10 dB after a "heard", up 5 dB after a miss.
 * The threshold is the lowest level heard twice on the way up. Capped so one frequency takes about 20 seconds.
 */
export class Staircase {
  level = START_DB;
  trials = 0;
  private lastHeard: boolean | null = null;
  private ascendingHits = new Map<number, number>();
  private heardLevels: number[] = [];
  threshold: number | null = null;
  done = false;
  static MAX_TRIALS = 16;

  record(heard: boolean) {
    this.trials++;
    if (heard) {
      this.heardLevels.push(this.level);
      if (this.lastHeard === false) {
        const n = (this.ascendingHits.get(this.level) ?? 0) + 1;
        this.ascendingHits.set(this.level, n);
        if (n >= 2) return this.finish(this.level);
      }
      this.level = Math.max(MIN_DB, this.level - 10);
    } else {
      if (this.level >= MAX_DB) return this.finish(MAX_DB);
      this.level = Math.min(MAX_DB, this.level + 5);
    }
    this.lastHeard = heard;
    if (this.trials >= Staircase.MAX_TRIALS) {
      const asc = [...this.ascendingHits.keys()];
      const fallback = asc.length ? Math.min(...asc) : this.heardLevels.length ? Math.min(...this.heardLevels) : MAX_DB;
      this.finish(fallback);
    }
  }

  private finish(level: number) {
    this.threshold = level;
    this.done = true;
  }
}

/** Simulated listener for screenshots and demos (?sim=...): hears a tone when it is at or above its threshold. */
export const SIM_PROFILES: Record<string, Record<Ear, Record<number, number>>> = {
  "right-ssnhl": {
    left: { 500: -75, 1000: -80, 2000: -80, 4000: -70 },
    right: { 500: -45, 1000: -40, 2000: -35, 4000: -30 },
  },
  "left-ssnhl": {
    left: { 500: -50, 1000: -45, 2000: -40, 4000: -35 },
    right: { 500: -75, 1000: -80, 2000: -80, 4000: -75 },
  },
  normal: {
    left: { 500: -75, 1000: -80, 2000: -80, 4000: -70 },
    right: { 500: -75, 1000: -75, 2000: -80, 4000: -75 },
  },
};

export function simProfile(): string | null {
  const p = new URLSearchParams(location.search).get("sim");
  return p && SIM_PROFILES[p] ? p : null;
}
