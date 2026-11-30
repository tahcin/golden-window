// Every model call in Golden Window goes through Firebase AI Logic (firebase/ai). Which side runs each job, and why:
//
//   readStory    ONLY_ON_DEVICE    Turns the person's own words about their ear into guideline fields (JSON).
//                                  Health details in free text never leave the laptop, so there is no cloud fallback:
//                                  without Gemini Nano the app shows a short form instead.
//   explain      PREFER_ON_DEVICE  Writes a plain-language explanation of a result the rules already decided.
//                                  Only structured, non-identifying fields go in. Falls back to cloud Gemini.
//   draftLetter  PREFER_IN_CLOUD   A doctor-ready note from the structured fields and ear-gap numbers, shown to the
//                                  person first ("What leaves this laptop"). The bigger cloud model writes a better
//                                  clinical note; offline, the SDK falls back to Gemini Nano automatically.
//   findCare     ONLY_IN_CLOUD     Google Search grounding finds where to be seen today from the city alone. No
//                                  on-device fallback on purpose: a small offline model would invent hospital names.
//
// Urgency is never decided by a model (see triage.ts).
import { getGenerativeModel, InferenceMode, type GenerativeModel } from "firebase/ai";
import { ai, getCloudModelName } from "./firebase";
import { EMPTY_FIELDS, FREQS, type Fields, type Source, type Weber } from "./types";
import { safeExplanation, type Triage } from "./triage";

const TEXT = {
  expectedInputs: [{ type: "text" as const, languages: ["en"] }],
  expectedOutputs: [{ type: "text" as const, languages: ["en"] }],
};

const FAST_CLOUD = "gemini-3.5-flash-lite";

const cache: Record<string, GenerativeModel> = {};
const model = (key: string, make: () => GenerativeModel) => (cache[key] ??= make());

type LMStatic = {
  availability: (o: object) => Promise<"unavailable" | "downloadable" | "downloading" | "available">;
};
const LM = () => (self as unknown as { LanguageModel?: LMStatic }).LanguageModel;

export type NanoState = "available" | "downloadable" | "downloading" | "unavailable";

export async function nanoState(): Promise<NanoState> {
  const lm = LM();
  if (!lm) return "unavailable";
  try {
    return await lm.availability(TEXT);
  } catch {
    return "unavailable";
  }
}

// ---------- run log: what ran where, shown on the result page ----------

export interface Run {
  job: string;
  mode: "ONLY_ON_DEVICE" | "PREFER_ON_DEVICE" | "PREFER_IN_CLOUD" | "ONLY_IN_CLOUD";
  source: Source | "failed";
  ms: number;
}
let runs: Run[] = [];
const runListeners = new Set<() => void>();
function logRun(r: Run) {
  runs = [...runs, r];
  runListeners.forEach((l) => l());
}
export const runStore = {
  subscribe(l: () => void) {
    runListeners.add(l);
    return () => runListeners.delete(l);
  },
  get: () => runs,
  clear() {
    runs = [];
    runListeners.forEach((l) => l());
  },
};
async function timed<T extends { response: { inferenceSource?: unknown } }>(job: string, mode: Run["mode"], call: () => Promise<T>): Promise<T> {
  const t0 = performance.now();
  try {
    const r = await call();
    logRun({ job, mode, source: (r.response.inferenceSource as Source) ?? (mode.includes("CLOUD") ? "in_cloud" : "on_device"), ms: Math.round(performance.now() - t0) });
    return r;
  } catch (e) {
    logRun({ job, mode, source: "failed", ms: Math.round(performance.now() - t0) });
    throw e;
  }
}

// ---------- 1. Read the story, on device only ----------

const fieldsSchema = {
  type: "object",
  properties: {
    hearing_change: { type: "string", enum: ["sudden", "gradual", "none", "unsure"] },
    onset_days_ago: { type: "integer", minimum: -1, maximum: 400 },
    onset_clock_hour: { type: "integer", minimum: -1, maximum: 23 },
    affected_ear: { type: "string", enum: ["left", "right", "both", "unsure"] },
    vertigo: { type: "boolean" },
    tinnitus: { type: "boolean" },
    ear_fullness: { type: "boolean" },
    ear_pain: { type: "boolean" },
    discharge: { type: "boolean" },
    recent_cold: { type: "boolean" },
    recent_flight: { type: "boolean" },
    recent_swimming: { type: "boolean" },
    loud_noise: { type: "boolean" },
    head_injury: { type: "boolean" },
    neuro_red_flags: { type: "boolean" },
    red_flag_details: { type: "string" },
  },
  required: [
    "hearing_change", "onset_days_ago", "onset_clock_hour", "affected_ear", "vertigo", "tinnitus", "ear_fullness", "ear_pain",
    "discharge", "recent_cold", "recent_flight", "recent_swimming", "loud_noise", "head_injury", "neuro_red_flags", "red_flag_details",
  ],
};

function storyReader() {
  return model("story", () =>
    getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_ON_DEVICE,
      onDeviceParams: {
        createOptions: { ...TEXT, temperature: 0.1, topK: 1 } as typeof TEXT,
        promptOptions: { responseConstraint: fieldsSchema },
      },
    }),
  );
}

/** Must be called from a click: Chrome may need to download Gemini Nano first. */
export async function prepareNano(onProgress?: (p: number) => void) {
  await storyReader().initializeDeviceModel(onProgress);
}

function storyPrompt(text: string) {
  return `Fill in a hearing-loss triage checklist from a person's own description of an ear problem.

Field guide:
- hearing_change: "sudden" when the hearing dropped or an ear went blocked, full, muffled or ringing within hours or up to 3 days, including waking up with it. A blocked or muffled ear is a hearing change even if they never use the word "hearing". "gradual" only when they say it got worse slowly over weeks, months or years. "none" only if they say their hearing in the problem ear is fine and nothing feels blocked, muffled or ringing; "my other ear is fine" is not "none". Otherwise "unsure".
- onset_days_ago: 0 if it started today or this morning, 1 if yesterday, 2 for two days ago, and so on. -1 if not stated.
- onset_clock_hour: the hour it started on a 24-hour clock if they say a time (7 am is 7, 10 pm is 22), else -1.
- affected_ear: the ear that sounds worse.
- ear_fullness: blocked, plugged, full, pressure, muffled or underwater feeling.
- tinnitus: ringing, buzzing, hissing or whooshing.
- vertigo: spinning, dizziness or poor balance.
- recent_cold, recent_flight, recent_swimming, loud_noise, head_injury, ear_pain, discharge: true only if mentioned.
- neuro_red_flags: true only for face drooping, weakness or numbness of the face, arm or leg, slurred speech, double vision, confusion or a sudden severe headache. red_flag_details: their words for it, else "".
Anything not mentioned is false.

Example: "I woke up this morning and my right ear feels blocked, and my left ear is fine" gives hearing_change "sudden", onset_days_ago 0, affected_ear "right", ear_fullness true.

Example: "Since lunch two days ago my left ear has felt blocked and I have a buzzing in it" gives hearing_change "sudden", onset_days_ago 2, onset_clock_hour 13, affected_ear "left", ear_fullness true, tinnitus true, everything else false.

Description: """${text.slice(0, 1500)}"""`;
}

// A plain keyword pass over the same text, on the device. It can only add warning signs, never remove one,
// so a small model misreading a sentence cannot make the advice less urgent.
const CUES: [keyof Fields, RegExp][] = [
  ["ear_fullness", /\b(blocked|plugged|full(ness)?|pressure|muffled|under ?water|clogged|stuffed)\b/i],
  ["tinnitus", /\b(ring(ing)?|buzz(ing)?|hiss(ing)?|whoosh(ing)?|tinnitus|beep(ing)?)\b/i],
  ["vertigo", /\b(dizz(y|iness)|spin(ning)?|vertigo|off balance|unsteady|room (is )?moving)\b/i],
  ["ear_pain", /\b(pain|painful|hurts?|aching|earache)\b/i],
  ["discharge", /\b(discharge|pus|fluid (coming|leaking)|leaking)\b/i],
  ["head_injury", /\b(hit my head|head injury|knock(ed)? (to|on) (my|the) head|concussion|fell and hit)\b/i],
  ["neuro_red_flags", /\b(droop(ing|y)?|slurr(ed|ing)|numb(ness)?|weak(ness)? (in|on) my (arm|leg|face)|double vision|worst headache|can'?t move my)\b/i],
];
// Words that mean the ear is not hearing normally. With any of these, "my hearing seems fine" is never kept.
const HEARING_CUE = /\b(blocked|plugged|full(ness)?|muffled|under ?water|clogged|stuffed|ring(ing)?|buzz(ing)?|tinnitus|deaf|can'?t hear|cannot hear|can not hear|hard to hear|lost (my )?hearing|hearing loss|quiet(er)?|dull)\b/i;
const SUDDEN = /\b(woke up|wake up|this morning|suddenly|sudden|overnight|out of nowhere|all of a sudden|today|yesterday|last night)\b/i;
const NEGATED = (k: string) => new RegExp(`\\b(no|not|without|never)\\b[^.]{0,20}${k}`, "i");

export function raiseFromKeywords(text: string, f: Fields): Fields {
  const out = { ...f };
  for (const [k, re] of CUES) {
    const m = text.match(re);
    if (m && !NEGATED(m[0]).test(text)) (out[k] as boolean) = true;
  }
  if (out.neuro_red_flags && !f.neuro_red_flags) out.red_flag_details = text.match(CUES[6][1])?.[0] ?? "a possible stroke sign";
  const cue = text.match(HEARING_CUE);
  if (out.hearing_change === "none" && cue && !NEGATED(cue[0]).test(text)) out.hearing_change = SUDDEN.test(text) ? "sudden" : "unsure";
  if (SUDDEN.test(text) && (out.hearing_change === "gradual" || out.hearing_change === "unsure") && (out.ear_fullness || /hear/i.test(text)))
    out.hearing_change = "sudden";
  return out;
}

export async function readStory(text: string): Promise<{ fields: Fields; source: Source; ms: number }> {
  const t0 = performance.now();
  const r = await timed("Read your description", "ONLY_ON_DEVICE", () => storyReader().generateContent(storyPrompt(text)));
  const raw = parse<Partial<Fields> & { onset_days_ago?: number; onset_clock_hour?: number }>(r.response.text());
  const { onset_days_ago: days = -1, onset_clock_hour: hour = -1, ...rest } = raw;
  let fields: Fields = { ...EMPTY_FIELDS, ...rest };
  const now = new Date();
  if (days >= 0) {
    const nowH = now.getHours() + now.getMinutes() / 60;
    fields.hours_since_onset = Math.max(0.5, days * 24 + (hour >= 0 ? nowH - hour : days === 0 ? Math.min(6, nowH) : 0));
  } else if (/\b(this morning|today|tonight|an hour ago|hours ago)\b/i.test(text)) {
    fields.hours_since_onset = 6;
  } else fields.hours_since_onset = null;
  if (!fields.neuro_red_flags) fields.red_flag_details = "";
  fields = raiseFromKeywords(text, fields);
  return { fields, source: (r.response.inferenceSource as Source) ?? "on_device", ms: Math.round(performance.now() - t0) };
}

// ---------- 2. Explain the result, on device first ----------

export function explainPayload(f: Fields, tr: Triage) {
  return {
    advice: tr.headline,
    what_to_do: tr.action,
    hearing_change: f.hearing_change,
    hours_since_onset: f.hours_since_onset == null ? null : Math.round(f.hours_since_onset),
    worse_ear_in_test: tr.asym.worseEar,
    largest_gap_db: tr.asym.maxGap,
    gap_pattern: tr.asym.pattern,
    symptoms: symptomList(f),
  };
}

// Gemini Nano takes several seconds to start a session, so the app asks for the explanation as soon as the tone
// test ends (while the person does the hum test) and the result page picks up the same promise.
const explained = new Map<string, Promise<{ text: string; source: Source; replaced: boolean }>>();
export function explain(f: Fields, tr: Triage) {
  const key = JSON.stringify(explainPayload(f, tr));
  let p = explained.get(key);
  if (!p && import.meta.env.DEV) {
    // Local development only: reuse earlier answers so UI work does not spend the shared free quota.
    const hit = localStorage.getItem(`gw-dev-explain:${key}`);
    if (hit) p = Promise.resolve(JSON.parse(hit));
  }
  if (!p) {
    p = explainNow(f, tr);
    if (import.meta.env.DEV) p.then((r) => localStorage.setItem(`gw-dev-explain:${key}`, JSON.stringify(r))).catch(() => {});
    p.catch(() => explained.delete(key));
    explained.set(key, p);
  }
  return p;
}

async function explainNow(f: Fields, tr: Triage): Promise<{ text: string; source: Source; replaced: boolean }> {
  const m = model("explain", () =>
    getGenerativeModel(ai, {
      mode: InferenceMode.PREFER_ON_DEVICE,
      inCloudParams: { model: FAST_CLOUD, generationConfig: { temperature: 0.3 } },
      onDeviceParams: { createOptions: TEXT },
    }),
  );
  const r = await timed("Explain the result", "PREFER_ON_DEVICE", () => m.generateContent(`You explain a hearing check result to a worried adult in plain, warm English.
The advice below was decided by fixed medical rules. Repeat its urgency exactly. Never soften it, never say it is probably wax or a cold, never suggest waiting, and never claim a diagnosis.
Write 3 or 4 sentences in second person: what the check found (say it is a possible sudden hearing loss that needs a doctor to confirm, and do not explain ear anatomy or how hearing works), why the timing matters (guidelines say prompt management may improve recovery, and a delay to treatment is linked to poorer outcomes), and what to do next, using the "what to do" advice. No emoji. No headings, no lists, no labels, and never write a field name or anything with an underscore.
Result: ${JSON.stringify(explainPayload(f, tr))}`));
  const text = plainProse(tidy(r.response.text()));
  const source = (r.response.inferenceSource as Source) ?? "on_device";
  if (!text || !safeExplanation(text) || /[_{}[\]"]|^\s*\w+\s*:/m.test(text)) return { text: tr.action, source, replaced: true };
  return { text, source, replaced: false };
}

// ---------- 3. Doctor letter, cloud first with on-device fallback ----------

export function letterPayload(f: Fields, tr: Triage, weber: Weber, at: number) {
  return {
    check_time_local: new Date(at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }),
    triage_result: tr.headline,
    hearing_change: f.hearing_change,
    hours_since_onset: f.hours_since_onset == null ? null : Math.round(f.hours_since_onset),
    reported_worse_ear: f.affected_ear,
    symptoms: symptomList(f),
    recent_events: recentList(f),
    ear_gap_by_frequency: FREQS.map((hz) => {
      const d = tr.asym.perFreq.find((p) => p.freq === hz)?.diff;
      return { hz, gap_db: d == null ? null : Math.abs(d), worse_ear: d == null || d === 0 ? null : d > 0 ? "left" : "right" };
    }),
    worse_ear_in_test: tr.asym.worseEar,
    hum_test_louder_in: weber,
  };
}

export const NOTE_REQUEST = "Requested today: pure-tone audiometry (a hearing test) to rule out sudden sensorineural hearing loss.";

export async function draftLetter(payload: ReturnType<typeof letterPayload>): Promise<{ text: string; source: Source }> {
  const m = model("letter", () =>
    getGenerativeModel(ai, {
      mode: InferenceMode.PREFER_IN_CLOUD,
      inCloudParams: { model: getCloudModelName(), generationConfig: { temperature: 0.2 } },
      onDeviceParams: { createOptions: TEXT },
    }),
  );
  const r = await timed("Write the doctor note", "PREFER_IN_CLOUD", () => m.generateContent(`Write a short referral-style note a patient can hand to a doctor (ENT or emergency department) today.
Use only the data below. Do not invent a name, age, history or findings. Do not add a "Requested today" line, because the app puts one above your note. Leave "Name: ____" and "Date of birth: ____" lines for the patient to fill in.
Structure, as plain text with these headings on their own lines: Reason for visit, Symptoms and timeline, Home ear-vs-ear tone check, Request.
In the tone check section explain in one sentence that it was an uncalibrated home check in Chrome with headphones, giving only the difference between the ears in dB relative to each other (not dB HL), so it needs confirming with audiometry. List the gap at each frequency and which ear was worse. If the hum test is left, right or middle, add one sentence saying where the hum was louder and that this is only a rough bedside check.
In Request, ask for same-day assessment for possible sudden sensorineural hearing loss, otoscopy, tuning fork tests and audiometry, in line with AAO-HNS 2019 guidance. Keep it under 220 words. No markdown symbols.
Data: ${JSON.stringify(payload)}`));
  // The request line is fixed text, not model output, so it is always first and always worded the same.
  // AAO-HNS 2019: distinguish sensorineural from conductive loss at first presentation (KAS 1) and get audiometry promptly (KAS 4).
  const body = tidy(r.response.text()).replace(/^\s*Requested today:[^\n]*\n+/i, "");
  return { text: `${NOTE_REQUEST}\n\n${body}`, source: (r.response.inferenceSource as Source) ?? "in_cloud" };
}

// ---------- 4. Where to go today, cloud with Google Search grounding ----------

export interface CarePlace {
  text: string;
  sources: { title: string; uri: string }[];
  searchHtml: string | null;
}

export function careQuery(city: string) {
  return `Urgent ENT or emergency department for sudden hearing loss in ${city.trim().slice(0, 80)}`;
}

export async function findCare(city: string): Promise<CarePlace & { source: Source }> {
  const m = model("care", () =>
    getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_IN_CLOUD,
      inCloudParams: { model: getCloudModelName(), tools: [{ googleSearch: {} }] },
    }),
  );
  const r = await timed("Find where to go today", "ONLY_IN_CLOUD", () => m.generateContent(`${careQuery(city)}.
List up to 4 real places that can see an adult today: hospital emergency departments with an ENT service first, then ENT clinics with same-day or walk-in appointments. For each give the name, area, and a phone number only if the search results show one. One line each, starting with "- ". Then one sentence reminding the reader to call ahead and to go to the nearest emergency department if unsure. Do not invent anything not in the search results.`));
  const res = r.response;
  const meta = res.candidates?.[0]?.groundingMetadata;
  const sources =
    meta?.groundingChunks
      ?.map((c) => ({ title: c.web?.title ?? c.web?.domain ?? "", uri: c.web?.uri ?? "" }))
      .filter((s) => s.uri) ?? [];
  return {
    text: res.text().trim(),
    sources: dedupe(sources),
    searchHtml: meta?.searchEntryPoint?.renderedContent ?? null,
    source: (res.inferenceSource as Source) ?? "in_cloud",
  };
}

// ---------- helpers ----------

/** House style for model text shown to people: no dashes used as punctuation. */
function tidy(text: string) {
  return text
    .trim()
    .replace(/ *\u2014 */g, ", ")
    .replace(/ +[\u2013-] +/g, ", ");
}

/** Strips any echoed field labels ("what_to_do: ...", "advice: ...") and markdown from a model's prose. */
export function plainProse(text: string) {
  return text
    .replace(/\*\*?|^#+\s*/gm, "")
    .replace(/(^|[\s.;])[a-z]+(?:_[a-z]+)+\s*:\s*/g, "$1")
    .replace(/(^|\n)\s*(advice|result|summary|explanation)\s*:\s*/gi, "$1")
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, " ")
    .trim();
}

function dedupe<T extends { title: string }>(xs: T[]) {
  const seen = new Set<string>();
  return xs.filter((x) => (seen.has(x.title) ? false : (seen.add(x.title), true)));
}

export function symptomList(f: Fields) {
  const s: string[] = [];
  if (f.tinnitus) s.push("ringing or buzzing (tinnitus)");
  if (f.ear_fullness) s.push("blocked or full feeling");
  if (f.vertigo) s.push("spinning or dizziness");
  if (f.ear_pain) s.push("ear pain");
  if (f.discharge) s.push("discharge from the ear");
  if (f.neuro_red_flags) s.push(`warning signs: ${f.red_flag_details || "neurological"}`);
  return s;
}

export function recentList(f: Fields) {
  const s: string[] = [];
  if (f.recent_cold) s.push("recent cold or flu");
  if (f.recent_flight) s.push("recent flight");
  if (f.recent_swimming) s.push("recent swimming");
  if (f.loud_noise) s.push("loud noise exposure");
  if (f.head_injury) s.push("head injury");
  return s;
}

function parse<T>(text: string): T {
  const t = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  return JSON.parse(t) as T;
}

// ---------- offline rehearsal ----------
// "Try it offline" blocks requests to the Gemini endpoints inside this tab, exactly as a dropped connection would,
// so anyone can watch the SDK fall back from cloud to Gemini Nano without unplugging.
const realFetch = window.fetch.bind(window);
let offline = false;
export function setOffline(v: boolean) {
  offline = v;
}
export function isOffline() {
  return offline || !navigator.onLine;
}
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (offline && /firebasevertexai\.googleapis\.com|generativelanguage\.googleapis\.com/.test(url))
    return Promise.reject(new TypeError("Failed to fetch (offline rehearsal)"));
  return realFetch(input, init);
};
