/** Hoot, the Golden Window owl. Owls hunt by ear, so this one listens with you.
 *  Purely decorative: aria-hidden, and every animation stops under prefers-reduced-motion. */
export type OwlMood = "hello" | "idle" | "listen" | "think" | "calm" | "cheer";

export function Owl({
  mood = "idle",
  ear,
  tone = false,
  headphones = false,
  size = 120,
  className = "",
}: {
  mood?: OwlMood;
  /** Which side of the screen the test tone is on (the same side as its label). */
  ear?: "left" | "right";
  /** True while a tone is playing (only known in the simulated demo). */
  tone?: boolean;
  headphones?: boolean;
  size?: number;
  className?: string;
}) {
  const happy = mood === "cheer";
  return (
    <svg
      className={`owl owl-${mood}${ear ? ` ear-${ear}` : ""}${tone ? " tone" : ""} ${className}`}
      width={size}
      height={size * 1.1}
      viewBox="0 0 160 176"
      aria-hidden
      focusable="false"
    >
      {/* sound waves, only while listening */}
      <g className="waves waves-l" fill="none" stroke="var(--left)" strokeWidth="3.2" strokeLinecap="round">
        <path d="M22 70a22 22 0 0 0 0 30" />
        <path d="M12 62a34 34 0 0 0 0 46" />
      </g>
      <g className="waves waves-r" fill="none" stroke="var(--right)" strokeWidth="3.2" strokeLinecap="round">
        <path d="M138 70a22 22 0 0 1 0 30" />
        <path d="M148 62a34 34 0 0 1 0 46" />
      </g>

      <g className="owl-body">
        {/* feet */}
        <g fill="#d98a1c">
          <path d="M62 160c-4 0-8 3-9 7h22c-1-4-5-7-9-7h-4Z" />
          <path d="M94 160c-4 0-8 3-9 7h22c-1-4-5-7-9-7h-4Z" />
        </g>

        <g className="owl-tilt">
          {/* ear tufts */}
          <path className="tuft tuft-l" d="M42 52 30 14c-1-3 2-5 4-3l30 26Z" fill="#5a3d26" />
          <path className="tuft tuft-r" d="M118 52l12-38c1-3-2-5-4-3L96 37Z" fill="#5a3d26" />

          {/* body */}
          <path d="M80 30c32 0 52 20 52 54 0 44-22 78-52 78S28 128 28 84c0-34 20-54 52-54Z" fill="#6e4b2e" />
          {/* wings */}
          <path className="wing wing-l" d="M34 88c-10 14-10 40 2 58 6-4 12-18 12-34 0-12-6-22-14-24Z" fill="#553822" />
          <path className="wing wing-r" d="M126 88c10 14 10 40-2 58-6-4-12-18-12-34 0-12 6-22 14-24Z" fill="#553822" />
          {/* belly */}
          <path d="M80 92c18 0 28 12 28 30 0 20-12 34-28 34s-28-14-28-34c0-18 10-30 28-30Z" fill="#ecd7b0" />
          <g fill="none" stroke="#b78d57" strokeWidth="2.4" strokeLinecap="round">
            <path d="M68 110l4 4 4-4M84 110l4 4 4-4" />
            <path d="M60 124l4 4 4-4M76 124l4 4 4-4M92 124l4 4 4-4" />
            <path d="M68 138l4 4 4-4M84 138l4 4 4-4" />
          </g>

          {/* face discs */}
          <path d="M80 50c-6-6-14-9-22-9-15 0-26 11-26 25s11 25 26 25c9 0 17-4 22-10 5 6 13 10 22 10 15 0 26-11 26-25S117 41 102 41c-8 0-16 3-22 9Z" fill="#f6ead2" />

          {/* eyes */}
          {happy ? (
            <g fill="none" stroke="#1b1712" strokeWidth="4.2" strokeLinecap="round">
              <path d="M47 68q11-11 22 0" />
              <path d="M91 68q11-11 22 0" />
            </g>
          ) : (
            <g className="eyes">
              <circle cx="58" cy="66" r="15" fill="#f2b544" />
              <circle cx="102" cy="66" r="15" fill="#f2b544" />
              <g className="pupils">
                <circle cx="58" cy="66" r="9" fill="#1b1712" />
                <circle cx="102" cy="66" r="9" fill="#1b1712" />
                <circle cx="61.5" cy="62.5" r="3" fill="#fff" />
                <circle cx="105.5" cy="62.5" r="3" fill="#fff" />
              </g>
            </g>
          )}
          {/* beak */}
          <path d="M80 72c3 0 6 3 6 6 0 4-3 8-6 11-3-3-6-7-6-11 0-3 3-6 6-6Z" fill="#d98a1c" />

          {headphones && (
            <g className="phones">
              <path d="M30 70c0-34 22-52 50-52s50 18 50 52" fill="none" stroke="#1b1712" strokeWidth="6" strokeLinecap="round" />
              <rect className="cup cup-l" x="20" y="58" width="18" height="32" rx="8" fill="var(--left)" />
              <rect className="cup cup-r" x="122" y="58" width="18" height="32" rx="8" fill="var(--right)" />
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}
