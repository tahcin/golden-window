import { useLayoutEffect, useRef, useState } from "react";
import { FREQS, type TestRecord, type Thresholds } from "../lib/types";
import { asymmetry } from "../lib/triage";

const fmtHz = (f: number) => (f >= 1000 ? `${f / 1000} kHz` : `${f} Hz`);

/** Draw at the real pixel width so chart text stays the same size on a phone and on a laptop. */
function useWidth<T extends HTMLElement>(fallback = 600) {
  const ref = useRef<T>(null);
  const [w, setW] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(260, Math.round(el.getBoundingClientRect().width))));
    ro.observe(el);
    setW(Math.max(260, Math.round(el.getBoundingClientRect().width)));
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Ear-vs-ear chart, drawn like an audiogram: higher on the chart means the ear heard quieter sounds.
 *  Audiogram convention: right ear red O, left ear blue X. */
export function EarChart({ t, compact = false }: { t: Thresholds; compact?: boolean }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const H = compact ? 170 : 240;
  const pad = { l: 12, r: 12, t: 26, b: 28 };
  const vals = FREQS.flatMap((f) => [t.left[f], t.right[f]]).filter((v): v is number => v != null);
  const lo = Math.min(-90, Math.floor((Math.min(...vals) - 5) / 10) * 10);
  const hi = Math.max(-20, Math.ceil((Math.max(...vals) + 5) / 10) * 10);
  const colW = (W - pad.l - pad.r) / FREQS.length;
  const x = (i: number) => pad.l + colW * (i + 0.5);
  const y = (v: number) => pad.t + ((v - lo) * (H - pad.t - pad.b)) / (hi - lo);
  const line = (ear: "left" | "right") =>
    FREQS.map((f, i) => (t[ear][f] == null ? null : `${x(i)},${y(t[ear][f]!)}`))
      .filter(Boolean)
      .join(" ");
  const ticks: number[] = [];
  for (let v = lo; v <= hi; v += 10) ticks.push(v);
  const both = FREQS.map((f, i) => (t.left[f] != null && t.right[f] != null ? i : -1)).filter((i) => i >= 0);

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div ref={ref} style={{ width: "100%" }}>
        <svg className="chart" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Your two ears compared at four pitches">
          {ticks.map((v) => (
            <line key={v} x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />
          ))}
          <text x={pad.l} y={14} style={{ fontSize: 13 }}>
            Heard quieter tones
          </text>
          <text x={pad.l} y={H - 8} style={{ fontSize: 13 }}>
            Needed louder tones
          </text>
          {both.length > 1 && (
            <polygon
              className="gap-fill"
              points={[...both.map((i) => `${x(i)},${y(t.left[FREQS[i]]!)}`), ...[...both].reverse().map((i) => `${x(i)},${y(t.right[FREQS[i]]!)}`)].join(" ")}
              fill="var(--gold-soft)"
            />
          )}
          {FREQS.map((f, i) => {
            const l = t.left[f];
            const r = t.right[f];
            if (l == null || r == null) return null;
            return <line key={`g${f}`} x1={x(i)} x2={x(i)} y1={y(l)} y2={y(r)} stroke="#b9a98f" strokeWidth={2} strokeDasharray="3 4" />;
          })}
          <polyline className="draw" pathLength={1} points={line("left")} fill="none" stroke="var(--left)" strokeWidth={3} strokeLinejoin="round" />
          <polyline className="draw" pathLength={1} points={line("right")} fill="none" stroke="var(--right)" strokeWidth={3} strokeLinejoin="round" />
          {FREQS.map((f, i) =>
            t.left[f] == null ? null : (
              <g key={`l${f}`} className="mark" stroke="var(--left)" strokeWidth={2.75} strokeLinecap="round">
                <line x1={x(i) - 6} y1={y(t.left[f]!) - 6} x2={x(i) + 6} y2={y(t.left[f]!) + 6} />
                <line x1={x(i) - 6} y1={y(t.left[f]!) + 6} x2={x(i) + 6} y2={y(t.left[f]!) - 6} />
              </g>
            ),
          )}
          {FREQS.map((f, i) =>
            t.right[f] == null ? null : (
              <circle key={`r${f}`} className="mark" cx={x(i)} cy={y(t.right[f]!)} r={6.5} fill="#fff" stroke="var(--right)" strokeWidth={2.75} />
            ),
          )}
        </svg>
      </div>
      <table className="sr-only">
        <caption>Quietest tone each ear heard, in dB below your comfortable level, and the gap between them</caption>
        <thead>
          <tr>
            <th scope="col">Pitch</th>
            <th scope="col">Left ear</th>
            <th scope="col">Right ear</th>
            <th scope="col">Gap</th>
          </tr>
        </thead>
        <tbody>
          {FREQS.map((f) => {
            const l = t.left[f];
            const r = t.right[f];
            return (
              <tr key={f}>
                <th scope="row">{fmtHz(f)}</th>
                <td>{l == null ? "not tested" : `${l} dB`}</td>
                <td>{r == null ? "not tested" : `${r} dB`}</td>
                <td>{l == null || r == null ? "not known" : `${Math.abs(l - r)} dB`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div aria-hidden className="gap-row" style={{ display: "grid", gridTemplateColumns: `repeat(${FREQS.length}, minmax(0, 1fr))`, padding: `0 ${pad.r}px 0 ${pad.l}px` }}>
        {FREQS.map((f) => {
          const l = t.left[f];
          const r = t.right[f];
          const gap = l == null || r == null ? null : Math.abs(l - r);
          return (
            <div key={f} style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ fontSize: 14, color: "var(--muted)" }}>{fmtHz(f)}</span>
              <span className={`gap-val${gap != null && gap >= 30 ? " big" : ""}`}>{gap == null ? "–" : `${gap} dB`}</span>
            </div>
          );
        })}
      </div>
      {!compact && (
        <>
          <div className="legend">
            <span>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
                <path d="M2 2l10 10M2 12 12 2" stroke="var(--left)" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
              Left ear
            </span>
            <span>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
                <circle cx="7" cy="7" r="5" fill="none" stroke="var(--right)" strokeWidth="2.5" />
              </svg>
              Right ear
            </span>
            <span>The numbers under each pitch are the gap between your ears</span>
          </div>
          <p className="muted">
            Your headphones are not calibrated, so this shows how your two ears compare with each other, not hearing levels in dB HL. A gap of 30 dB
            or more at three pitches in a row is the size doctors use to define sudden sensorineural hearing loss on a proper hearing test.
          </p>
        </>
      )}
    </div>
  );
}

/** Recovery trend: the largest ear-vs-ear gap at each saved check. */
export function TrendChart({ tests }: { tests: TestRecord[] }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const H = 240;
  const pad = { l: 40, r: 16, t: 34, b: 34 };
  const pts = tests.map((t) => ({ at: t.at, gap: asymmetry(t.thresholds).maxGap }));
  const top = Math.max(40, Math.ceil(Math.max(...pts.map((p) => p.gap)) / 10) * 10);
  const x = (i: number) => (pts.length === 1 ? (W + pad.l - pad.r) / 2 : pad.l + 12 + (i * (W - pad.l - pad.r - 24)) / (pts.length - 1));
  const y = (v: number) => H - pad.b - (v * (H - pad.t - pad.b)) / top;
  const ticks = Array.from({ length: top / 10 + 1 }, (_, i) => i * 10);
  const sameDay = new Set(pts.map((p) => new Date(p.at).toDateString())).size === 1 && pts.length > 1;
  const every = Math.max(1, Math.ceil(pts.length / Math.max(2, Math.floor((W - pad.l) / 70))));
  return (
    <div ref={ref} style={{ width: "100%" }}>
      <svg className="chart" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Largest gap between your ears at each check">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            <text x={pad.l - 10} y={y(v) + 5} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        <text x={0} y={14} style={{ fontSize: 13 }}>
          Largest gap between your ears, dB
        </text>
        <line x1={pad.l} x2={W - pad.r} y1={y(30)} y2={y(30)} stroke="var(--ink)" strokeDasharray="5 5" opacity={0.55} />
        <text x={W - pad.r} y={y(30) - 8} textAnchor="end" style={{ fill: "var(--ink)", fontSize: 13 }}>
          30 dB gap
        </text>
        <polyline points={pts.map((p, i) => `${x(i)},${y(p.gap)}`).join(" ")} fill="none" stroke="var(--ink)" strokeWidth={3} className="draw" pathLength={1} />
        {pts.map((p, i) => (
          <g key={p.at}>
            <circle cx={x(i)} cy={y(p.gap)} r={5.5} fill="#fff" stroke="var(--ink)" strokeWidth={3} className="draw" pathLength={1} />
            {i % every === 0 && (
              <text x={x(i)} y={H - 10} textAnchor="middle">
                {sameDay
                  ? new Date(p.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
                  : new Date(p.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}
