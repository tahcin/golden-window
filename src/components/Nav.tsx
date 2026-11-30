import { useEffect, useRef, useState } from "react";
import type { NanoState } from "../lib/ai";
import { Mark, NanoChip } from "./ui";

const LINKS = [
  { id: "window", label: "Why hours matter" },
  { id: "how", label: "How it works" },
  { id: "story", label: "My story" },
  { id: "runs", label: "What runs where" },
];
const STEP_NAMES = ["What happened", "Your answers", "Headphones", "Ear test", "Hum test"];

/** Landing navigation: section links with the current one marked, the main action, and a menu sheet on small screens. */
export function SiteNav({ onHome, onStart, onTracker }: { onHome: () => void; onStart: () => void; onTracker: () => void }) {
  const [active, setActive] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const on = () => {
      setScrolled(window.scrollY > 8);
      // The current section is the last one whose top has passed the middle of the screen.
      let cur: string | null = null;
      let best = -Infinity;
      for (const l of LINKS) {
        const el = document.getElementById(l.id);
        const top = el?.getBoundingClientRect().top ?? Infinity;
        if (top < window.innerHeight * 0.28 && top > best) {
          best = top;
          cur = l.id;
        }
      }
      setActive(cur);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  useEffect(() => {
    if (!open) return;
    sheet.current?.querySelector<HTMLElement>("a, button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        menuBtn.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    setOpen(false);
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    history.replaceState(null, "", `#${id}`);
    el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  };

  const links = (
    <ul>
      {LINKS.map((l) => (
        <li key={l.id}>
          <a href={`#${l.id}`} onClick={go(l.id)} aria-current={active === l.id ? "location" : undefined}>
            {l.label}
          </a>
        </li>
      ))}
    </ul>
  );

  return (
    <header className={`top site no-print${scrolled ? " scrolled" : ""}`}>
      <div className="top-inner">
        <button className="brand" onClick={onHome} aria-label="Golden Window, home">
          <Mark /> Golden Window
        </button>
        <nav className="nav-links" aria-label="Sections">
          {links}
        </nav>
        <div className="top-right">
          <button className="btn ghost sm nav-chart" onClick={onTracker}>
            My recovery chart
          </button>
          <button className="btn sm nav-start" onClick={onStart}>
            Start<span className="hide-xs"> the check</span>
          </button>
          <button
            ref={menuBtn}
            className="menu-btn"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen(!open)}
          >
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden>
              {open ? (
                <path d="M5 5l12 12M17 5 5 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              ) : (
                <path d="M3 7h16M3 15h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              )}
            </svg>
            Menu
          </button>
        </div>
      </div>
      <div id="site-menu" ref={sheet} className={`menu-sheet${open ? " open" : ""}`} hidden={!open}>
        <nav aria-label="Sections, menu">{links}</nav>
        <button
          className="btn ghost block"
          onClick={() => {
            setOpen(false);
            onTracker();
          }}
        >
          My recovery chart
        </button>
      </div>
    </header>
  );
}

/** During the check: brand, where you are, and a way out. */
export function CheckBar({
  step,
  total,
  nano,
  onExit,
}: {
  step: number | null;
  total: number;
  nano: NanoState | "checking";
  onExit: () => void;
}) {
  return (
    <header className="top check-bar scrolled no-print">
      <div className="top-inner">
        <button className="brand" onClick={onExit} aria-label="Golden Window, home">
          <Mark /> <span className="hide-xs">Golden Window</span>
        </button>
        {step != null && (
          <div className="bar-progress">
            <span className="bar-label">
              Step {step} of {total}
              <span className="hide-sm">: {STEP_NAMES[step - 1]}</span>
            </span>
            <span className="bar-track" aria-hidden>
              {Array.from({ length: total }, (_, i) => (
                <span key={i} className={i < step ? "on" : ""} />
              ))}
            </span>
          </div>
        )}
        <div className="top-right">
          <span className="hide-md">
            <NanoChip state={nano} />
          </span>
          <button className="link exit" onClick={onExit}>
            {step != null ? "Exit check" : "Home"}
          </button>
        </div>
      </div>
    </header>
  );
}
