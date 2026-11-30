import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { deleteTest, listTests } from "../lib/store";
import { asymmetry } from "../lib/triage";
import type { TestRecord } from "../lib/types";
import { TrendChart } from "./charts";
import { GoldenWindow } from "./GoldenWindow";
import { Owl } from "./Owl";
import { EMERGENCY_NUMBERS, Icon } from "./ui";

const STOPS = [
  {
    h: 0,
    open: 1,
    clock: "Hour 0",
    text: "Your ear feels full or blocked, so you wait for it to pop. Doctors who see it first often make the same guess.",
    src: "AAO-HNS talking points",
    href: "https://www.entnet.org/sites/default/files/SHL-talking-points-physicians.pdf",
  },
  {
    h: 24,
    open: 0.74,
    clock: "Hour 24",
    text: "UK guidance says sudden hearing loss from the last 30 days should be seen within a day by ENT or an emergency department.",
    src: "NICE NG98, 1.1.2",
    href: "https://www.nice.org.uk/guidance/ng98/chapter/Recommendations",
  },
  {
    h: 72,
    open: 0.46,
    clock: "Hour 72",
    text: "One NHS research team says steroids should start within 72 hours of symptoms to maximise the chance of hearing recovery.",
    src: "NHS HRA study summary",
    href: "https://hra.nhs.uk/planning-and-improving-research/application-summaries/research-summaries/is-the-hum-test-a-valid-tool-in-unilateral-hearing-loss",
  },
  {
    h: 336,
    open: 0.12,
    clock: "Day 14",
    text: "The US guideline puts the treatment options in the first two weeks, and says prompt management may improve recovery.",
    src: "AAO-HNS 2019, KAS 8",
    href: "https://pubmed.ncbi.nlm.nih.gov/31369359/",
  },
  {
    h: 360,
    open: 0.05,
    clock: "Day 15",
    text: "In a study of 518 patients, the median wait for treatment was 1 day through an emergency department and 15 days through a GP.",
    src: "Klein et al., Laryngoscope 2025",
    href: "https://pubmed.ncbi.nlm.nih.gov/39301868/",
  },
];

/** Scroll position (0 to 1) mapped onto the stops, each stop getting an equal share. */
function at(p: number) {
  const seg = Math.min(STOPS.length - 1.0001, Math.max(0, p) * (STOPS.length - 1));
  const i = Math.floor(seg);
  const f = seg - i;
  const a = STOPS[i];
  const b = STOPS[Math.min(i + 1, STOPS.length - 1)];
  const ease = f * f * (3 - 2 * f);
  return { i: f > 0.5 ? i + 1 : i, open: a.open + (b.open - a.open) * ease, hours: a.h + (b.h - a.h) * f };
}

function useReducedMotion() {
  const [r] = useState(() => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  return r;
}

export function Home({ onStart, hasHistory, onTracker }: { onStart: () => void; hasHistory: boolean; onTracker: () => void }) {
  const reduced = useReducedMotion();
  const [p, setP] = useState(0);
  const chapter = useRef<HTMLElement>(null);
  const heroRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (reduced) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      // Entrances only when the page is in view, so a tab opened in the background never sits half faded.
      if (!document.hidden) {
        gsap.from(".hero-copy > *", { y: 28, opacity: 0, duration: 0.9, ease: "power3.out", stagger: 0.08 });
        gsap.from(".hero-art .gwin", { y: 40, opacity: 0, duration: 1.1, ease: "power3.out", delay: 0.15 });
        gsap.from(".hero-art .owl", { y: 30, opacity: 0, duration: 0.8, ease: "back.out(1.6)", delay: 0.7 });
      }
      ScrollTrigger.create({
        trigger: chapter.current,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (s) => setP(s.progress),
      });
      if (!document.hidden) gsap.utils.toArray<HTMLElement>(".reveal").forEach((el) =>
        gsap.from(el, { y: 36, opacity: 0, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 86%" } }),
      );
    }, heroRef.current?.parentElement ?? undefined);
    return () => ctx.revert();
  }, [reduced]);

  const now = at(p);
  const stop = STOPS[now.i];
  const dusk = 1 - now.open;

  return (
    <div className="home">
      <section className="hero" ref={heroRef}>
        <div className="hero-copy">
          <h1>Woke up with a muffled or ringing ear?</h1>
          <p className="lead">
            Sudden hearing loss in one ear is a medical emergency that is easy to mistake for wax or a cold. Golden Window is a five-minute check
            in Chrome that compares your two ears with ordinary headphones, tells you how soon you need to be seen, and writes a note for the
            doctor.
          </p>
          <div className="row">
            <button className="btn lg" onClick={onStart}>
              Start the five-minute check
              <Arrow />
            </button>
            {hasHistory && (
              <button className="btn ghost lg" onClick={onTracker}>
                My recovery chart
              </button>
            )}
          </div>
          <p className="hero-note">Free and no account. You need Chrome, headphones and a quiet room.</p>
          <div className="banner emergency" role="note">
            <div className="alert-row">
              <span style={{ color: "var(--emergency)" }}>
                <Icon name="alert" />
              </span>
              <span>
                <b>Face drooping, weakness, numbness or slurred speech?</b> Skip the check and call your emergency number now ({EMERGENCY_NUMBERS}).
              </span>
            </div>
          </div>
        </div>
        <div className="hero-art">
          <GoldenWindow open={1} />
          <Owl mood="hello" size={112} className="sill-owl" />
        </div>
        <a className="scroll-cue" href="#window">
          <span>Why the first hours matter</span>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
            <path d="M9 3v12M4 10l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      </section>

      <section id="window" className={`chapter${reduced ? " still" : ""}`} ref={chapter} aria-label="How the window for treatment narrows">
        <div className="stage">
          <div className="stage-copy">
            <h2>The window for treatment narrows by the hour</h2>
            <div className="clock" aria-hidden>
              {now.hours < 72 ? `Hour ${Math.round(now.hours)}` : `Day ${Math.floor(now.hours / 24)}`}
            </div>
            <ol className="rail" aria-hidden>
              {STOPS.map((s, k) => (
                <li key={s.h} className={k <= now.i ? "on" : ""}>
                  <span />
                  {s.clock}
                </li>
              ))}
            </ol>
            <div className="captions">
              {STOPS.map((s, k) => (
                <p key={s.h} className={`caption${k === now.i ? " on" : ""}`} aria-hidden={k !== now.i}>
                  <span>{s.text}</span>
                  <a href={s.href} target="_blank" rel="noreferrer" tabIndex={k === now.i ? 0 : -1}>
                    {s.src}
                  </a>
                </p>
              ))}
            </div>
            {reduced && (
              <label className="slider">
                <span>Move through time</span>
                <input type="range" min={0} max={1000} value={Math.round(p * 1000)} onChange={(e) => setP(+e.target.value / 1000)} />
              </label>
            )}
            <span className="sr-only" aria-live="polite">
              {stop.clock}: {stop.text}
            </span>
          </div>
          <div className="stage-art">
            <GoldenWindow open={now.open} dusk={dusk} />
          </div>
        </div>
      </section>

      <section className="section story-block">
        <div className="story-grid reveal">
          <Owl mood="idle" size={96} className="story-owl" />
          <div className="stack">
            <h2>Why I built this</h2>
            <p className="story-text">
              My right ear felt blocked one morning in October and I was sent home with ear drops. It was <mark>five days</mark> before anyone tested
              my hearing and found a severe sudden loss that needed treatment straight away. I was lucky and it came back, and Golden Window is the
              check I wish I had done on the first morning.
            </p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head reveal">
          <h2>How the check works</h2>
          <p className="lead">About five minutes, in Chrome on a laptop, with any headphones.</p>
        </div>
        <div className="steps">
          {HOW.map((h, k) => (
            <div className="step reveal" key={h.title}>
              <div className="step-art">{h.art}</div>
              <span className="step-n">{k + 1}</span>
              <h3>{h.title}</h3>
              <p>{h.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head reveal">
          <h2>Your words stay on your laptop</h2>
          <p className="lead">
            Each AI job runs where it makes most sense, either on this laptop with Gemini Nano in Chrome or in the cloud with Gemini, through
            Firebase AI Logic. No model decides how urgent you are: fixed rules from clinical guidance do, and the AI only explains them.
          </p>
        </div>
        <div className="runs reveal">
          {RUNS.map((r) => (
            <div key={r.job} className="run">
              <span className="job">{r.job}</span>
              <span className={`lane ${r.cls}`}>
                <span className="seg-device" />
                <span className="seg-cloud" />
              </span>
              <span className={`where ${r.cls}`}>{r.where}</span>
              <span className="why">{r.why}</span>
            </div>
          ))}
          <div className="lane-key">
            <span>
              <span className="dot device" /> On this laptop, Gemini Nano
            </span>
            <span>
              <span className="dot cloud" /> In the cloud, Gemini
            </span>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="two-col">
          <div className="stack reveal">
            <h2>The science behind it</h2>
            <p className="body">
              Golden Window is a triage aid, not a medical device, and it does not diagnose. It never tells you to wait and see, and when in doubt it
              sends you to be seen today.
            </p>
          </div>
          <Science />
        </div>
      </section>

      <section className="closing reveal">
        <Owl mood="idle" size={104} />
        <h2>If one ear changed suddenly, check it today</h2>
        <button className="btn lg" onClick={onStart}>
          Start the five-minute check
          <Arrow />
        </button>
      </section>
    </div>
  );
}

function Arrow() {
  return (
    <svg className="arrow" width="20" height="20" viewBox="0 0 20 20" aria-hidden>
      <path d="M4 10h12M11 5l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const HOW = [
  {
    title: "Say what happened",
    text: "Type or dictate it in your own words. Gemini Nano turns it into a few answers on your laptop, and you check each one.",
    art: (
      <svg viewBox="0 0 160 100" aria-hidden>
        <rect x="20" y="14" width="120" height="62" rx="12" fill="#fff" stroke="var(--line-strong)" strokeWidth="2" />
        <path d="M44 76l-6 14 18-14" fill="#fff" stroke="var(--line-strong)" strokeWidth="2" strokeLinejoin="round" />
        <path d="M36 34h70M36 46h88M36 58h52" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
        <rect x="96" y="52" width="34" height="14" rx="7" fill="var(--gold)" />
      </svg>
    ),
  },
  {
    title: "Compare your ears",
    text: "Short beeps in one ear at a time find the quietest tone each ear hears, so the gap between them shows up.",
    art: (
      <svg viewBox="0 0 160 100" aria-hidden>
        <path d="M80 18c-26 0-40 16-40 40" fill="none" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />
        <path d="M80 18c26 0 40 16 40 40" fill="none" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />
        <rect x="30" y="50" width="20" height="34" rx="9" fill="var(--left)" />
        <rect x="110" y="50" width="20" height="34" rx="9" fill="var(--right)" />
        <g fill="none" strokeWidth="3.5" strokeLinecap="round">
          <path d="M20 58a14 14 0 0 0 0 18M12 52a24 24 0 0 0 0 30" stroke="var(--left)" />
          <path d="M140 58a14 14 0 0 1 0 18" stroke="var(--right)" />
        </g>
      </svg>
    ),
  },
  {
    title: "Get seen in time",
    text: "Clear advice on how soon to be seen, where to go today, and a note to hand the doctor at the front desk.",
    art: (
      <svg viewBox="0 0 160 100" aria-hidden>
        <rect x="40" y="10" width="64" height="82" rx="8" fill="#fff" stroke="var(--line-strong)" strokeWidth="2" />
        <path d="M52 30h40M52 42h40M52 54h26" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
        <circle cx="110" cy="64" r="24" fill="var(--gold)" />
        <path d="M110 50v14l9 6" fill="none" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
      </svg>
    ),
  },
];

const RUNS = [
  {
    job: "Reading what you wrote",
    where: "This laptop only",
    cls: "device",
    why: "Your own words about your health never leave the device. Without Gemini Nano you get a short form instead, not a cloud call.",
  },
  {
    job: "Explaining your result",
    where: "This laptop first, cloud if needed",
    cls: "both",
    why: "Runs locally when Gemini Nano is ready, otherwise Gemini in the cloud gets only your confirmed answers.",
  },
  {
    job: "Writing the doctor note",
    where: "Cloud first, this laptop when offline",
    cls: "both",
    why: "The larger cloud model writes a cleaner note. You see exactly what is sent, and with no connection Gemini Nano writes it instead.",
  },
  {
    job: "Finding where to go",
    where: "Cloud with Google Search",
    cls: "cloud",
    why: "Sends only your city. There is no offline version on purpose, because a small model would invent hospital names.",
  },
];

export function Tracker({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const [tests, setTests] = useState<TestRecord[] | null>(null);
  useEffect(() => {
    listTests().then(setTests);
  }, []);
  if (!tests) return null;
  const gaps = tests.map((t) => asymmetry(t.thresholds).maxGap);
  const better = gaps.length > 1 && gaps[gaps.length - 1] < gaps[0];
  return (
    <div className="stack-lg">
      <div className="page-head">
        <div className="stack">
          <h2>Your recovery chart</h2>
          <p className="lead">
            The largest gap between your ears at each check. Bring this to your ENT appointments. It is stored on this laptop only.
          </p>
        </div>
        <Owl mood={better ? "cheer" : "idle"} size={92} />
      </div>
      {tests.length === 0 ? (
        <div className="card stack">
          <p className="body">No saved checks yet.</p>
          <div>
            <button className="btn" onClick={onStart}>
              Start a check
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="card stack">
            <TrendChart tests={tests} />
            <p className="muted">The dashed line marks a 30 dB gap. A home check moves a little from one day to the next, so look at the trend rather than one reading.</p>
          </div>
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Worse ear</th>
                <th>Largest gap</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {[...tests].reverse().map((t) => {
                const a = asymmetry(t.thresholds);
                return (
                  <tr key={t.id}>
                    <td>
                      {new Date(t.at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                      {t.simulated ? " (demo)" : ""}
                    </td>
                    <td>{a.worseEar ? (a.worseEar === "left" ? "Left" : "Right") : "Similar"}</td>
                    <td>{a.maxGap} dB</td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        className="link no-print"
                        onClick={async () => {
                          await deleteTest(t.id);
                          setTests(await listTests());
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="row no-print">
            <button className="btn" onClick={onStart}>
              Do today's check
            </button>
            <button className="btn ghost" onClick={() => window.print()}>
              Print for my doctor
            </button>
            <button className="link" onClick={onBack}>
              Back
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function Science() {
  return (
    <div>
      <details className="disclose">
        <summary>Why it gets missed</summary>
        <div className="inner">
          <p>
            "The primary presenting symptom of SHL is a full or blocked ear. Since this is such a common and non-specific symptom, both patients and
            physicians are not sufficiently frightened or worried by it."{" "}
            <a href="https://www.entnet.org/sites/default/files/SHL-talking-points-physicians.pdf" target="_blank" rel="noreferrer">
              AAO-HNS talking points
            </a>
          </p>
          <p>
            Delay often happens when a clinician assumes a blockage (conductive loss) without considering sudden sensorineural hearing loss.{" "}
            <a href="https://www.jabfm.org/content/jabfp/34/1/216.full.pdf" target="_blank" rel="noreferrer">
              Prince and Stucken, JABFM 2021
            </a>
          </p>
        </div>
      </details>
      <details className="disclose">
        <summary>Why it compares your two ears</summary>
        <div className="inner">
          <p>
            Doctors define sudden sensorineural hearing loss as a drop of 30 dB or more at three consecutive frequencies, and because an earlier
            hearing test is usually missing, they judge it against the other ear.{" "}
            <a href="https://www.entnet.org/sites/default/files/SHL-talking-points-physicians.pdf" target="_blank" rel="noreferrer">
              AAO-HNS
            </a>
          </p>
          <p>
            Home headphones are not calibrated, so this check cannot measure hearing in dB HL. It only measures how much louder a tone must be in one
            ear than the other. A phone app built on the same idea found a 25 dB gap between ears picked up 95.5% of sudden hearing loss in
            referred patients (with a specificity of 66.7%).{" "}
            <a href="https://pubmed.ncbi.nlm.nih.gov/33174845/" target="_blank" rel="noreferrer">
              Lin et al., JMIR mHealth 2020
            </a>
          </p>
          <p>
            The hum test is a bedside check some doctors use in place of a tuning fork. Its validity has never been adequately investigated, so here it
            can only add information.{" "}
            <a
              href="https://hra.nhs.uk/planning-and-improving-research/application-summaries/research-summaries/is-the-hum-test-a-valid-tool-in-unilateral-hearing-loss"
              target="_blank"
              rel="noreferrer"
            >
              NHS HRA study summary
            </a>
          </p>
        </div>
      </details>
    </div>
  );
}
