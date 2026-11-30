import type { ReactNode } from "react";
import type { Source } from "../lib/types";
import type { NanoState } from "../lib/ai";

export function Mark({ size = 26 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect x="1" y="1" width="30" height="30" rx="9" fill="#1f1a14" />
      <path d="M9 24V15a7 7 0 0 1 14 0v9" fill="none" stroke="#e0a84a" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="16" cy="18.5" r="3.2" fill="#e0a84a" />
      <path d="M7 24h18" stroke="#e0a84a" strokeWidth="2.4" strokeLinecap="round" />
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
      {label[state]}
    </span>
  );
}

export function Progress({ step, total }: { step: number; total: number }) {
  return (
    <div className="progress no-print" aria-label={`Step ${step} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={i < step ? "on" : ""} />
      ))}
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
            <svg width="10" height="10" viewBox="0 0 10 10">
              <path d="M1.5 5.2 4 7.5 8.5 2.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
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
