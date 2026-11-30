import { FREQS, type TestRecord, type Thresholds } from "../lib/types";
import { asymmetry } from "../lib/triage";

const fmtHz = (f: number) => (f >= 1000 ? `${f / 1000}k` : `${f}`);

/** Ear-vs-ear chart. Drawn like an audiogram: higher on the chart means the ear heard quieter sounds. */
export function EarChart({ t }: { t: Thresholds }) {
  const W = 460;
  const H = 260;
  const pad = { l: 28, r: 56, t: 30, b: 50 };
  const vals = FREQS.flatMap((f) => [t.left[f], t.right[f]]).filter((v): v is number => v != null);
  const lo = Math.min(-90, Math.floor((Math.min(...vals) - 5) / 10) * 10);
  const hi = Math.max(-20, Math.ceil((Math.max(...vals) + 5) / 10) * 10);
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / (FREQS.length - 1);
  const y = (v: number) => pad.t + ((v - lo) * (H - pad.t - pad.b)) / (hi - lo);
  const line = (ear: "left" | "right") =>
    FREQS.map((f, i) => (t[ear][f] == null ? null : `${x(i)},${y(t[ear][f]!)}`))
      .filter(Boolean)
      .join(" ");
  const gap = FREQS.map((f, i) => ({ i, l: t.left[f], r: t.right[f] })).filter((p) => p.l != null && p.r != null);
  const gapPoly =
    gap.map((p) => `${x(p.i)},${y(p.l!)}`).join(" ") +
    " " +
    [...gap]
      .reverse()
      .map((p) => `${x(p.i)},${y(p.r!)}`)
      .join(" ");
  const ticks: number[] = [];
  for (let v = lo; v <= hi; v += 10) ticks.push(v);

  return (
    <div className="stack" style={{ gap: 10 }}>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Ear versus ear tone test chart">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="#efe8dc" />
          </g>
        ))}
        <text x={pad.l - 20} y={14}>
          Quieter sounds heard
        </text>
        <text x={pad.l - 20} y={H - 30}>
          Needed louder sounds
        </text>
        {FREQS.map((f, i) => (
          <text key={f} x={x(i)} y={H - 8} textAnchor="middle">
            {fmtHz(f)} Hz
          </text>
        ))}
        {gap.length > 1 && <polygon points={gapPoly} fill="#e0a84a" opacity={0.18} />}
        {FREQS.map((f, i) => {
          const l = t.left[f];
          const r = t.right[f];
          if (l == null || r == null || Math.abs(l - r) < 10) return null;
          return (
            <text key={`g${f}`} x={x(i) + 8} y={(y(l) + y(r)) / 2 + 4} style={{ fill: "#8a5a12", fontWeight: 600 }}>
              {Math.abs(l - r)} dB
            </text>
          );
        })}
        <polyline points={line("left")} fill="none" stroke="var(--left)" strokeWidth={2.5} />
        <polyline points={line("right")} fill="none" stroke="var(--right)" strokeWidth={2.5} />
        {FREQS.map((f, i) =>
          t.left[f] == null ? null : (
            <g key={`l${f}`} stroke="var(--left)" strokeWidth={2.5} strokeLinecap="round">
              <line x1={x(i) - 6} y1={y(t.left[f]!) - 6} x2={x(i) + 6} y2={y(t.left[f]!) + 6} />
              <line x1={x(i) - 6} y1={y(t.left[f]!) + 6} x2={x(i) + 6} y2={y(t.left[f]!) - 6} />
            </g>
          ),
        )}
        {FREQS.map((f, i) =>
          t.right[f] == null ? null : (
            <circle key={`r${f}`} cx={x(i)} cy={y(t.right[f]!)} r={6.5} fill="#fff" stroke="var(--right)" strokeWidth={2.5} />
          ),
        )}
      </svg>
      <div className="legend">
        <span>
          <i style={{ background: "var(--left)" }} />
          Left ear (X)
        </span>
        <span>
          <i style={{ background: "var(--right)" }} />
          Right ear (O)
        </span>
        <span>
          <i style={{ background: "#e0a84a", opacity: 0.5, height: 10 }} />
          Gap between your ears
        </span>
      </div>
      <p className="muted">
        Higher on the chart means that ear heard quieter tones. Your headphones are not calibrated, so the chart shows how your ears compare
        with each other, not hearing levels in dB HL.
      </p>
    </div>
  );
}

/** Recovery trend: the largest ear-vs-ear gap at each saved check. */
export function TrendChart({ tests }: { tests: TestRecord[] }) {
  const W = 460;
  const H = 220;
  const pad = { l: 40, r: 36, t: 16, b: 34 };
  const pts = tests.map((t) => ({ at: t.at, gap: asymmetry(t.thresholds).maxGap }));
  const top = Math.max(40, Math.ceil(Math.max(...pts.map((p) => p.gap)) / 10) * 10);
  const x = (i: number) => (pts.length === 1 ? (W + pad.l - pad.r) / 2 : pad.l + (i * (W - pad.l - pad.r)) / (pts.length - 1));
  const y = (v: number) => H - pad.b - (v * (H - pad.t - pad.b)) / top;
  const ticks = Array.from({ length: top / 10 + 1 }, (_, i) => i * 10);
  const sameDay = new Set(pts.map((p) => new Date(p.at).toDateString())).size === 1 && pts.length > 1;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Largest gap between ears over time">
      {ticks.map((v) => (
        <g key={v}>
          <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="#efe8dc" />
          <text x={pad.l - 8} y={y(v) + 4} textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      <line x1={pad.l} x2={W - pad.r} y1={y(30)} y2={y(30)} stroke="#b54708" strokeDasharray="4 4" opacity={0.6} />
      <text x={W - pad.r} y={y(30) - 6} textAnchor="end" style={{ fill: "#b54708" }}>
        30 dB
      </text>
      <polyline points={pts.map((p, i) => `${x(i)},${y(p.gap)}`).join(" ")} fill="none" stroke="var(--ink)" strokeWidth={2.5} />
      {pts.map((p, i) => (
        <g key={p.at}>
          <circle cx={x(i)} cy={y(p.gap)} r={5} fill="var(--gold)" />
          <text x={x(i)} y={H - 10} textAnchor="middle">
            {sameDay
              ? new Date(p.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
              : new Date(p.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
          </text>
        </g>
      ))}
    </svg>
  );
}
