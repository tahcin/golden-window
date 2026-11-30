import type { Fields, Source } from "../lib/types";
import { Owl } from "./Owl";
import { Chip, EMERGENCY_NUMBERS, SourceBadge } from "./ui";

const WHEN: { label: string; hours: number | null }[] = [
  { label: "Today", hours: 6 },
  { label: "Yesterday", hours: 30 },
  { label: "2 to 3 days ago", hours: 60 },
  { label: "4 to 30 days ago", hours: 300 },
  { label: "Over 30 days ago", hours: 1000 },
  { label: "Not sure", hours: null },
];

/** "around 7 am today, about 16 hours ago" from a number of hours. */
function onsetLabel(h: number) {
  const d = new Date(Date.now() - h * 3600e3);
  const now = new Date();
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  const day =
    d.toDateString() === now.toDateString() ? "today" : d.toDateString() === y.toDateString() ? "yesterday" : d.toLocaleDateString(undefined, { weekday: "long" });
  const hr = d.getHours();
  const clock = `${hr % 12 || 12} ${hr < 12 ? "am" : "pm"}`;
  const ago = h < 1.5 ? "about an hour ago" : `about ${Math.round(h)} hours ago`;
  return `around ${clock} ${day}, ${ago}`;
}

function whenIndex(h: number | null) {
  if (h == null) return 5;
  if (h < 24) return 0;
  if (h < 48) return 1;
  if (h <= 72) return 2;
  if (h <= 720) return 3;
  return 4;
}

const SYMPTOMS: [keyof Fields, string][] = [
  ["ear_fullness", "Blocked or full feeling"],
  ["tinnitus", "Ringing or buzzing"],
  ["vertigo", "Spinning or dizziness"],
  ["ear_pain", "Ear pain"],
  ["discharge", "Fluid from the ear"],
];
const RECENT: [keyof Fields, string][] = [
  ["recent_cold", "Cold or flu"],
  ["recent_flight", "A flight"],
  ["recent_swimming", "Swimming"],
  ["loud_noise", "Very loud noise"],
  ["head_injury", "A knock to the head"],
];

export function FieldsForm({
  fields,
  setFields,
  source,
  ms,
  note,
  filling = false,
  canContinue = true,
  pending = () => false,
  chosen = () => false,
  onNext,
  onEmergency,
}: {
  fields: Fields;
  setFields: (f: Fields) => void;
  source: Source | null;
  ms: number | null;
  note: string | null;
  filling?: boolean;
  canContinue?: boolean;
  /** True for an answer Gemini Nano has not filled in yet and the person has not chosen: shown with nothing selected. */
  pending?: (k: keyof Fields) => boolean;
  /** True for an answer the person picked themselves. */
  chosen?: (k: keyof Fields) => boolean;
  onNext: () => void;
  onEmergency: () => void;
}) {
  const set = <K extends keyof Fields>(k: K, v: Fields[K]) => setFields({ ...fields, [k]: v });
  const wi = whenIndex(fields.hours_since_onset);
  const exactHours = fields.hours_since_onset != null && source === "on_device" && fields.hours_since_onset < 72 && !chosen("hours_since_onset");

  return (
    <div className="stack-lg">
      <div className="stack">
        <h1 className="h2-look">{filling ? "Your answers" : source ? "Here is what I understood" : "A few quick questions"}</h1>
        <p className="lead">
          {filling
            ? "Gemini Nano is filling these in from your words, on this laptop. You can also choose them yourself."
            : source ? "Check each answer and fix anything I got wrong. These answers, not my wording, decide the advice." : "Tap the answers that fit. Nothing here is uploaded."}
        </p>
        {source && (
          <div className="row">
            <SourceBadge source={source} ms={ms ?? undefined} note="your words stayed here" />
          </div>
        )}
        {note && <div className="banner">{note}</div>}
        {filling && (
          <div className="filling-note" role="status">
            <Owl mood="think" size={48} />
            <span>Reading your words. Answers you choose yourself are kept.</span>
          </div>
        )}
      </div>

      {fields.neuro_red_flags && (
        <div className="banner emergency" role="alert">
          <b>Call your emergency number now ({EMERGENCY_NUMBERS}).</b>
          <span>
            Hearing loss together with {fields.red_flag_details || "face drooping, weakness, numbness or slurred speech"} can be a stroke. Do not
            finish this check first.
          </span>
          <div>
            <button className="btn danger sm" onClick={onEmergency}>
              Show me what to tell them
            </button>
          </div>
        </div>
      )}

      <div className={`card${filling ? " filling" : ""}`} aria-busy={filling}>
        <div className="field">
          <span className="field-label" id="q-change">
            How did your hearing change?
          </span>
          <div className="seg" role="radiogroup" aria-labelledby="q-change">
            {(
              [
                ["sudden", "Suddenly, over hours or a few days"],
                ["gradual", "Slowly, over weeks or more"],
                ["none", "My hearing seems fine"],
                ["unsure", "Not sure"],
              ] as const
            ).map(([v, l]) => (
              <Chip radio key={v} on={!pending("hearing_change") && fields.hearing_change === v} onClick={() => set("hearing_change", v)}>
                {l}
              </Chip>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="field-label" id="q-when">
            When did it start?
          </span>
          <div className="seg" role="radiogroup" aria-labelledby="q-when">
            {WHEN.map((w, i) => (
              <Chip radio key={w.label} on={!pending("hours_since_onset") && wi === i} onClick={() => set("hours_since_onset", w.hours)}>
                {w.label}
              </Chip>
            ))}
          </div>
          {exactHours && <p className="muted">From your words: it started {onsetLabel(fields.hours_since_onset!)}.</p>}
        </div>
        <div className="field">
          <span className="field-label" id="q-ear">
            Which ear sounds worse?
          </span>
          <div className="seg" role="radiogroup" aria-labelledby="q-ear">
            {(
              [
                ["left", "Left"],
                ["right", "Right"],
                ["both", "Both"],
                ["unsure", "Not sure"],
              ] as const
            ).map(([v, l]) => (
              <Chip radio key={v} on={!pending("affected_ear") && fields.affected_ear === v} onClick={() => set("affected_ear", v)}>
                {l}
              </Chip>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="field-label" id="q-symptoms">
            Anything else with it?
          </span>
          <div className="seg" role="group" aria-labelledby="q-symptoms">
            {SYMPTOMS.map(([k, l]) => (
              <Chip key={k} check on={!!fields[k]} onClick={() => set(k, !fields[k] as never)}>
                {l}
              </Chip>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="field-label" id="q-recent">
            In the last two weeks, did you have
          </span>
          <div className="seg" role="group" aria-labelledby="q-recent">
            {RECENT.map(([k, l]) => (
              <Chip key={k} check on={!!fields[k]} onClick={() => set(k, !fields[k] as never)}>
                {l}
              </Chip>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="field-label" id="q-red">
            Any face drooping, weakness or numbness, slurred speech, double vision or a sudden severe headache?
          </span>
          <div className="seg" role="radiogroup" aria-labelledby="q-red">
            <Chip
              radio
              flag
              on={fields.neuro_red_flags}
              onClick={() => setFields({ ...fields, neuro_red_flags: true, red_flag_details: fields.red_flag_details })}
            >
              Yes
            </Chip>
            <Chip radio on={!fields.neuro_red_flags} onClick={() => setFields({ ...fields, neuro_red_flags: false, red_flag_details: "" })}>
              No
            </Chip>
          </div>
        </div>
      </div>

      <button className="btn block" onClick={fields.neuro_red_flags ? onEmergency : onNext} disabled={!fields.neuro_red_flags && !canContinue}>
        {fields.neuro_red_flags
          ? "Show the emergency advice"
          : canContinue
            ? "Looks right, test my ears"
            : "Choose the first three answers, or wait a moment"}
      </button>
    </div>
  );
}
