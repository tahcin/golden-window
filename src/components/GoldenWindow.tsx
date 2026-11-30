import type { ReactNode } from "react";

/** The golden window, drawn literally: a window of morning light whose shutters close as the hours pass.
 *  `open` runs from 1 (wide open) to 0 (shut); `dusk` from 0 (morning) to 1 (grey evening). Solid fills only. */
const mix = (a: string, b: string, t: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",")})`;
};

export function GoldenWindow({ open, dusk = 0, children, className = "" }: { open: number; dusk?: number; children?: ReactNode; className?: string }) {
  const o = Math.max(0, Math.min(1, open));
  const d = Math.max(0, Math.min(1, dusk));
  const half = 106;
  const sky = mix("#fde7b4", "#d8d3cb", d);
  const sun = mix("#f2b544", "#b9b1a4", d);
  const far = mix("#efb963", "#b2aba1", d);
  const near = mix("#d9892c", "#8f887e", d);
  const floor = mix("#f9e5b4", "#ece7de", d);
  const sunY = 150 + d * 120;
  return (
    <svg className={`gwin ${className}`} viewBox="0 0 300 480" aria-hidden focusable="false">
      <defs>
        <clipPath id="gw-open">
          <path d="M44 360V150a106 106 0 0 1 212 0v210Z" />
        </clipPath>
        <pattern id="gw-slats" width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill="#3b3027" />
          <path d="M0 10.5h12" stroke="#2a221b" strokeWidth="2.5" />
        </pattern>
      </defs>

      {/* light falling on the floor, as wide as the opening */}
      <path
        className="gw-floor"
        d={`M${150 - half * o} 374 L${150 + half * o} 374 L${150 + (half + 70) * o + 4 * o} 478 L${150 - (half + 70) * o - 4 * o} 478 Z`}
        fill={floor}
      />

      {/* frame */}
      <path d="M30 370V150a120 120 0 0 1 240 0v220Z" fill="var(--frame, #2b241c)" />
      <g clipPath="url(#gw-open)">
        <rect x="40" y="30" width="220" height="340" fill={sky} />
        <circle cx="150" cy={sunY} r="44" fill={sun} />
        <path d="M40 300c40-34 80-40 120-22s70 16 100-6v108H40Z" fill={far} />
        <path d="M40 330c50-26 92-24 130-8s62 14 90 0v78H40Z" fill={near} />
        {/* mullions */}
        <rect x="146" y="40" width="8" height="330" fill="var(--frame, #2b241c)" />
        <rect x="40" y="236" width="220" height="8" fill="var(--frame, #2b241c)" />
        {/* shutters */}
        <rect x={44 - half * o} y="40" width={half} height="330" fill="url(#gw-slats)" />
        <rect x={150 + half * o} y="40" width={half} height="330" fill="url(#gw-slats)" />
        <rect x={44 - half * o + half - 3} y="40" width="3" height="330" fill="#1d1813" />
        <rect x={150 + half * o} y="40" width="3" height="330" fill="#1d1813" />
      </g>
      {/* sill */}
      <rect x="16" y="360" width="268" height="16" rx="3" fill="var(--sill, #3d3329)" />
      {children}
    </svg>
  );
}
