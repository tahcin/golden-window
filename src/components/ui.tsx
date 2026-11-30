import type { ReactNode } from "react";
import type { Source } from "../lib/types";
import type { NanoState } from "../lib/ai";

export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <path d="M5 29V14a11 11 0 0 1 22 0v15Z" fill="#1b1712" />
      <path d="M8.5 26V14.5a7.5 7.5 0 0 1 15 0V26Z" fill="#f2b544" />
      <path d="M16 7v19M8.5 18h15" stroke="#1b1712" strokeWidth="2" />
      <rect x="3" y="26" width="26" height="3.5" rx="1.2" fill="#1b1712" />
    </svg>
  );
}

/** Plain line icons (no emoji). */
export function Icon({ name, size = 22 }: { name: "alert" | "clock" | "phone" | "check"; size?: number }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {name === "alert" && (
        <>
          <path {...p} d="M12 3.5 2.8 19.5h18.4L12 3.5Z" />
          <path {...p} d="M12 10v4.2M12 17h.01" />
        </>
      )}
      {name === "clock" && (
        <>
          <circle {...p} cx="12" cy="12" r="9" />
          <path {...p} d="M12 7v5l3.2 2" />
        </>
      )}
      {name === "phone" && <path {...p} d="M5 4h3.5l1.6 4.2-2.2 1.4a11 11 0 0 0 6.5 6.5l1.4-2.2L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4Z" />}
      {name === "check" && (
        <>
          <circle {...p} cx="12" cy="12" r="9" />
          <path {...p} d="m8 12.3 2.7 2.7L16 9.5" />
        </>
      )}
    </svg>
  );
}

export function SourceBadge({ source, ms, note }: { source: Source; ms?: number; note?: string }) {
  const device = source === "on_device";
  return (
    <span className={`badge ${device ? "device" : "cloud"}`} title={device ? "Gemini Nano in Chrome" : "Gemini via Firebase AI Logic"}>
      <span className="dot" />
      {device ? "On this device, Gemini Nano" : "In the cloud, Gemini"}
      {ms != null ? ` · ${(ms / 1000).toFixed(1)}s` : ""}
      {note ? ` · ${note}` : ""}
    </span>
  );
}

export function NanoChip({ state }: { state: NanoState | "checking" }) {
  const label: Record<string, string> = {
    checking: "Checking for Gemini Nano",
    available: "Gemini Nano ready",
    downloadable: "Gemini Nano can be downloaded",
    downloading: "Gemini Nano downloading",
    unavailable: "Gemini Nano not in this browser",
  };
  const cls = state === "available" ? "device" : state === "unavailable" ? "warn" : "";
  return (
    <span className={`badge ${cls}`}>
      <span className="dot" />
      {label[state].startsWith("Gemini ") ? (
        <span>
          <span className="hide-sm">Gemini </span>
          {label[state].slice(7)}
        </span>
      ) : (
        label[state]
      )}
    </span>
  );
}

const STEP_NAMES = ["What happened", "Your answers", "Headphones", "Ear test", "Hum test"];

export function Progress({ step, total }: { step: number; total: number }) {
  return (
    <div className="progress no-print">
      <span className="progress-label">
        Step {step} of {total}: {STEP_NAMES[step - 1]}
      </span>
      <div className="progress-bar" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={i < step ? "on" : ""} />
        ))}
      </div>
    </div>
  );
}

export function Chip({
  on,
  onClick,
  children,
  check,
  flag,
  radio,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  check?: boolean;
  flag?: boolean;
  /** One choice from a group: announced as a radio button with its question. */
  radio?: boolean;
}) {
  const state = radio ? { role: "radio", "aria-checked": on } : { "aria-pressed": on };
  return (
    <button type="button" className={`chip${flag ? " flag" : ""}${on ? " on" : ""}`} {...state} onClick={onClick}>
      {check && (
        <span className="tick" aria-hidden>
          {on && (
            <svg width="12" height="12" viewBox="0 0 10 10">
              <path d="M1.5 5.2 4 7.5 8.5 2.5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
          )}
        </span>
      )}
      {children}
    </button>
  );
}

export function Switch({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="switch" onClick={() => onChange(!on)}>
      <span className="track" />
      {children}
    </button>
  );
}

export function Spinner() {
  return <span className="spinner" aria-hidden />;
}

export const EMERGENCY_NUMBERS = "112 in India and Europe, 911 in the US, 999 in the UK";
