import type { ReactNode } from "react";
import type { Source } from "../lib/types";
import type { NanoState } from "../lib/ai";

export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#0c0f14" />
      <path d="M10 23v-8a6 6 0 0 1 12 0v8" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M7.5 23h17" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="16" cy="17.5" r="2.6" fill="#fff" />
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
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  check?: boolean;
  flag?: boolean;
}) {
  return (
    <button type="button" className={`chip${flag ? " flag" : ""}`} aria-pressed={on} onClick={onClick}>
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
