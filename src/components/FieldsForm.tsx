import type { Fields, Source } from "../lib/types";
import { Chip, EMERGENCY_NUMBERS, SourceBadge } from "./ui";

const WHEN: { label: string; hours: number | null }[] = [
  { label: "Today", hours: 6 },
  { label: "Yesterday", hours: 30 },
  { label: "2 to 3 days ago", hours: 60 },
  { label: "4 to 30 days ago", hours: 300 },
  { label: "Over 30 days ago", hours: 1000 },
  { label: "Not sure", hours: null },
];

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
  onNext,
  onEmergency,
}: {
  fields: Fields;
  setFields: (f: Fields) => void;
  source: Source | null;
  ms: number | null;
  note: string | null;
  onNext: () => void;
  onEmergency: () => void;
}) {
  const set = <K extends keyof Fields>(k: K, v: Fields[K]) => setFields({ ...fields, [k]: v });
  const wi = whenIndex(fields.hours_since_onset);
  const exactHours = fields.hours_since_onset != null && source === "on_device" && fields.hours_since_onset < 72;

  return (
    <div className="stack-lg">
      <div className="stack">
        <h1 className="h2-look">{source ? "Here is what I understood" : "A few quick questions"}</h1>
        <p className="lead">
          {source ? "Check each answer and fix anything I got wrong. These answers, not my wording, decide the advice." : "Tap the answers that fit. Nothing here is uploaded."}
        </p>
        {source && (
          <div className="row">
            <SourceBadge source={source} ms={ms ?? undefined} note="your words stayed here" />
          </div>
        )}
        {note && <div className="banner">{note}</div>}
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

      <div className="card">
        <div className="field">
          <span className="field-label">How did your hearing change?</span>
          <div className="seg">
            {(
              [
                ["sudden", "Suddenly, over hours or a few days"],
                ["gradual", "Slowly, over weeks or more"],
                ["none", "My hearing seems fine"],
                ["unsure", "Not sure"],
              ] as const
            ).map(([v, l]) => (
              <Chip key={v} on={fields.hearing_change === v} onClick={() => set("hearing_change", v)}>
                {l}
              </Chip>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="field-label">When did it start?</span>
          <div className="seg">
            {WHEN.map((w, i) => (
              <Chip key={w.label} on={!exactHours && wi === i} onClick={() => set("hours_since_onset", w.hours)}>
                {w.label}
              </Chip>
            ))}
            {exactHours && (
              <Chip on onClick={() => {}}>
                About {Math.max(1, Math.round(fields.hours_since_onset!))} hours ago
              </Chip>
            )}
          </div>
        </div>
        <div className="field">
          <span className="field-label">Which ear sounds worse?</span>
          <div className="seg">
            {(
              [
                ["left", "Left"],
                ["right", "Right"],
                ["both", "Both"],
                ["unsure", "Not sure"],
              ] as const
            ).map(([v, l]) => (
              <Chip key={v} on={fields.affected_ear === v} onClick={() => set("affected_ear", v)}>
                {l}
              </Chip>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="field-label">Anything else with it?</span>
          <div className="seg">
            {SYMPTOMS.map(([k, l]) => (
              <Chip key={k} check on={!!fields[k]} onClick={() => set(k, !fields[k] as never)}>
                {l}
              </Chip>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="field-label">In the last two weeks, did you have</span>
          <div className="seg">
            {RECENT.map(([k, l]) => (
              <Chip key={k} check on={!!fields[k]} onClick={() => set(k, !fields[k] as never)}>
                {l}
              </Chip>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="field-label">Any face drooping, weakness or numbness, slurred speech, double vision or a sudden severe headache?</span>
          <div className="seg">
            <Chip
              flag
              on={fields.neuro_red_flags}
              onClick={() => setFields({ ...fields, neuro_red_flags: true, red_flag_details: fields.red_flag_details })}
            >
              Yes
            </Chip>
            <Chip on={!fields.neuro_red_flags} onClick={() => setFields({ ...fields, neuro_red_flags: false, red_flag_details: "" })}>
              No
            </Chip>
          </div>
        </div>
      </div>

      <button className="btn block" onClick={fields.neuro_red_flags ? onEmergency : onNext}>
        {fields.neuro_red_flags ? "Show the emergency advice" : "Looks right, test my ears"}
      </button>
    </div>
  );
}
