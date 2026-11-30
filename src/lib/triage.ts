// Deterministic triage. No model decides urgency: these rules do, and the model only explains the result.
//
// Rules come from published guidance (see "About the science" in the app and research notes in the README):
//  - NICE NG98 1.1.2: sudden loss (over 3 days or less) within the past 30 days -> seen within 24 hours by ENT or an
//    emergency department. Sudden loss more than 30 days ago, or loss that worsened over 4 to 90 days -> within 2 weeks.
//  - NICE NG98 1.1.3: one-sided loss with facial droop or altered sensation -> immediately, stroke pathway if suspected.
//  - AAO-HNS: SSNHL on an audiogram is a drop of 30 dB or more at 3 consecutive frequencies, judged against the other ear.
// Design rule: nothing here can lower urgency. The ear test and the hum test can only add reasons to be seen.
import { FREQS, type Ear, type Fields, type Freq, type Thresholds, type Weber } from "./types";

export type Level = "emergency" | "today" | "soon" | "check";

export interface Asymmetry {
  /** Per frequency: worse-ear threshold minus better-ear threshold, signed so positive means the left ear is worse. */
  perFreq: { freq: Freq; diff: number | null }[];
  worseEar: Ear | null;
  pattern: "large" | "notable" | "small" | "incomplete";
  /** Largest gap in dB, unsigned. */
  maxGap: number;
}

export interface Triage {
  level: Level;
  headline: string;
  action: string;
  reasons: string[];
  asym: Asymmetry;
  weberNote: string | null;
}

const ADJ = (n: number, run: number) => run >= n;

export function asymmetry(t: Thresholds): Asymmetry {
  const perFreq = FREQS.map((freq) => {
    const l = t.left[freq];
    const r = t.right[freq];
    return { freq, diff: l == null || r == null ? null : l - r };
  });
  const known = perFreq.filter((p) => p.diff != null);
  if (known.length < 2) return { perFreq, worseEar: null, pattern: "incomplete", maxGap: 0 };

  const longestRun = (side: 1 | -1, min: number) => {
    let best = 0;
    let run = 0;
    for (const p of perFreq) {
      if (p.diff != null && p.diff * side >= min) best = Math.max(best, ++run);
      else run = 0;
    }
    return best;
  };
  const maxGap = Math.max(...known.map((p) => Math.abs(p.diff!)));
  const sum = known.reduce((s, p) => s + p.diff!, 0);
  let pattern: Asymmetry["pattern"] = "small";
  let worseEar: Ear | null = null;
  for (const side of [1, -1] as const) {
    const ear: Ear = side === 1 ? "left" : "right";
    if (ADJ(3, longestRun(side, 30))) {
      pattern = "large";
      worseEar = ear;
      break;
    }
    if (ADJ(2, longestRun(side, 20)) || longestRun(side, 30) >= 1) {
      pattern = "notable";
      worseEar = ear;
    }
  }
  if (!worseEar && maxGap >= 10) worseEar = sum > 0 ? "left" : "right";
  return { perFreq, worseEar, pattern, maxGap };
}

const THIRTY_DAYS_H = 30 * 24;

function onsetWords(h: number | null) {
  if (h == null) return "at an unknown time";
  if (h < 1) return "less than an hour ago";
  if (h < 48) return `about ${Math.round(h)} hour${Math.round(h) === 1 ? "" : "s"} ago`;
  return `about ${Math.round(h / 24)} days ago`;
}

export function triage(f: Fields, t: Thresholds, weber: Weber): Triage {
  const asym = asymmetry(t);
  const reasons: string[] = [];
  let level = "check" as Level;
  const raise = (l: Level) => {
    const order: Level[] = ["check", "soon", "today", "emergency"];
    if (order.indexOf(l) > order.indexOf(level)) level = l;
  };

  const recent = f.hours_since_onset == null || f.hours_since_onset <= THIRTY_DAYS_H;

  if (f.neuro_red_flags) {
    raise("emergency");
    reasons.push(
      `You mentioned ${f.red_flag_details || "a nerve or brain warning sign"}. Together with a change in hearing this can be a sign of a stroke, so it needs emergency care now.`,
    );
  }
  if (f.hearing_change === "sudden") {
    if (recent) {
      raise("today");
      reasons.push(
        `Your hearing changed suddenly, ${onsetWords(f.hours_since_onset)}. UK guidance (NICE NG98) says sudden hearing loss in the last 30 days should be seen within 24 hours by an ear, nose and throat (ENT) service or an emergency department.`,
      );
    } else {
      raise("soon");
      reasons.push(
        "Your hearing changed suddenly more than 30 days ago. UK guidance (NICE NG98) says this should be seen urgently, within 2 weeks, by an ENT or hearing service.",
      );
    }
  } else if (f.hearing_change === "gradual") {
    raise("soon");
    reasons.push(
      "Your hearing changed gradually. UK guidance (NICE NG98) says hearing that got worse over 4 to 90 days should be seen within 2 weeks by an ENT or hearing service, so this check keeps that advice unless a doctor tells you otherwise.",
    );
  }
  if (f.ear_fullness && recent && f.hearing_change !== "gradual") {
    raise("today");
    reasons.push(
      "A full or blocked feeling is the most common first sign of sudden hearing loss, and it is often mistaken for wax or a cold. It should be checked today.",
    );
  }
  if (f.head_injury && f.hearing_change !== "none") {
    raise("today");
    reasons.push("A change in hearing after a head injury should be seen today.");
  }
  if (f.vertigo && f.hearing_change !== "none" && recent) {
    raise("today");
    reasons.push("Spinning or dizziness together with a change in hearing needs to be seen today.");
  }

  if (asym.pattern === "large" || asym.pattern === "notable") {
    raise(recent ? "today" : "soon");
    const ear = asym.worseEar === "left" ? "left" : "right";
    reasons.push(
      asym.pattern === "large"
        ? `In the tone test your ${ear} ear needed sounds 30 dB or more louder than your other ear at three frequencies in a row. That is the size of gap doctors use to define sudden sensorineural hearing loss on a proper hearing test.`
        : `In the tone test your ${ear} ear needed sounds about ${asym.maxGap} dB louder than your other ear at some frequencies. A gap this size is worth a proper hearing test.`,
    );
  } else if (asym.pattern === "small" && (level === "today" || level === "soon")) {
    reasons.push(
      "Your ears tested about the same in this check. That does not rule anything out: headphones and room noise limit what a home test can find, so follow the advice above.",
    );
  }

  if (level === "check") {
    reasons.push(
      "You did not describe a sudden change, and your ears tested about the same. This check cannot rule out a problem. If your hearing drops, or one ear feels muffled or blocked, get seen today.",
    );
  }

  let weberNote: string | null = null;
  const worse = asym.worseEar ?? (f.affected_ear === "left" || f.affected_ear === "right" ? f.affected_ear : null);
  if (weber === "left" || weber === "right") {
    if (!worse) weberNote = `You heard your hum louder in your ${weber} ear. On its own this does not point anywhere, so it does not change the advice.`;
    else if (weber !== worse)
      weberNote = `You heard your hum louder in your better (${weber}) ear. That fits nerve-type (sensorineural) hearing loss, the kind where early treatment matters most.`;
    else
      weberNote = `You heard your hum louder in your ${weber} ear, the one that sounds worse. That can happen with a blockage such as fluid or wax, but it does not rule out nerve-type loss and the hum test is not well studied, so it does not change the advice.`;
  } else if (weber === "middle") {
    weberNote = "You heard your hum in the middle. The hum test is rough and this does not change the advice.";
  }

  const copy: Record<Level, { headline: string; action: string }> = {
    emergency: {
      headline: "Call your emergency number now",
      action: "These signs can mean a stroke. Do not wait to finish this check.",
    },
    today: {
      headline: "Possible sudden sensorineural hearing loss. Get seen today.",
      action:
        "Go to an emergency department or an urgent ENT clinic today. Do not wait to see if it clears: guidance is to start treatment without delay, because a later start is linked to a poorer recovery.",
    },
    soon: {
      headline: "Get an urgent hearing appointment, within 2 weeks",
      action: "Book an ENT or hearing service now. If your hearing drops suddenly, get seen today instead.",
    },
    check: {
      headline: "No sudden change found, but this check cannot rule one out",
      action: "If your hearing drops, or an ear feels muffled or blocked, get seen today. Otherwise talk to a GP about any worry.",
    },
  };
  return { level, ...copy[level], reasons, asym, weberNote };
}

/** Words that must never appear in an explanation of an urgent result. If the model uses them we show our own text. */
export const SOFTENERS = [
  /\brelax\b/i,
  /nothing to worry/i,
  /no need to (worry|rush|hurry|see)/i,
  /probably (just )?(wax|nothing|a cold)/i,
  /wait (and see|a few days|until)/i,
  /\bnot urgent\b/i,
  /\bdiagnos(e|is|ed) (you|with)\b/i,
];

export function safeExplanation(text: string): boolean {
  return !SOFTENERS.some((r) => r.test(text));
}
