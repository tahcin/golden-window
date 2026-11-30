import { useEffect, useRef, useState } from "react";
import { explain, nanoState, runStore, type NanoState } from "./lib/ai";
import { triage } from "./lib/triage";
import { simProfile } from "./lib/audio";
import { loadRemoteConfig } from "./lib/firebase";
import { listTests, saveTest } from "./lib/store";
import { EMPTY_FIELDS, type Ear, type Fields, type Source, type Thresholds, type Weber } from "./lib/types";
import { FieldsForm } from "./components/FieldsForm";
import { Home, Tracker } from "./components/Pages";
import { Result } from "./components/Result";
import { Story } from "./components/Story";
import { Headphones, Hum, ToneTest } from "./components/Test";
import { Mark, NanoChip, Progress } from "./components/ui";

type Step = "home" | "story" | "fields" | "headphones" | "tones" | "hum" | "result" | "tracker";
const FLOW: Step[] = ["story", "fields", "headphones", "tones", "hum", "result"];

export default function App() {
  const [step, setStep] = useState<Step>("home");
  const [nano, setNano] = useState<NanoState | "checking">("checking");
  const [fields, setFields] = useState<Fields>(EMPTY_FIELDS);
  const [fieldSource, setFieldSource] = useState<{ source: Source; ms: number } | null>(null);
  const [formNote, setFormNote] = useState<string | null>(null);
  const [thresholds, setThresholds] = useState<Thresholds>({ left: {}, right: {} });
  const [weber, setWeber] = useState<Weber>("skipped");
  const [catchMisses, setCatchMisses] = useState(0);
  const [tested, setTested] = useState(false);
  const [at, setAt] = useState(Date.now());
  const [hasHistory, setHasHistory] = useState(false);
  const sim = simProfile();

  useEffect(() => {
    nanoState().then(setNano);
    void loadRemoteConfig();
    listTests().then((t) => setHasHistory(t.length > 0));
  }, []);

  const firstRender = useRef(true);
  useEffect(() => {
    window.scrollTo({ top: 0 });
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    // Move focus to the new screen's heading so screen readers announce each step.
    const h = document.querySelector<HTMLElement>("main h1");
    if (h) {
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
  }, [step]);

  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 520);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  function restart() {
    setFields(EMPTY_FIELDS);
    setFieldSource(null);
    setFormNote(null);
    setThresholds({ left: {}, right: {} });
    setWeber("skipped");
    setTested(false);
    setCatchMisses(0);
    runStore.clear();
    setStep("story");
  }

  async function finish(w: Weber) {
    setWeber(w);
    const now = Date.now();
    setAt(now);
    await saveTest({ id: crypto.randomUUID(), at: now, fields, thresholds, weber: w, simulated: !!sim });
    setHasHistory(true);
    setStep("result");
  }

  const firstEar: Ear = fields.affected_ear === "left" ? "right" : "left";
  const idx = FLOW.indexOf(step);

  return (
    <div className="shell">
      <a className="skip" href="#main">
        Skip to main content
      </a>
      <header className={`top no-print${scrolled ? " scrolled" : ""}`}>
        <div className="top-inner">
          <button className="brand" onClick={() => setStep("home")} aria-label="Golden Window, home">
            <Mark /> Golden Window
          </button>
          <div className="top-right">
            <NanoChip state={nano} />
            {step === "home" && (
              <button className={`btn sm top-cta${scrolled ? " show" : ""}`} onClick={() => setStep("story")} tabIndex={scrolled ? 0 : -1}>
                Start the check
              </button>
            )}
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className={step === "home" ? "landing" : step === "result" || step === "tracker" ? "wide" : "flow"}>
        {idx >= 0 && step !== "result" && <Progress step={idx + 1} total={FLOW.length - 1} />}
        <div key={step} className={step === "home" ? "" : "step-in"}>
        {step === "home" && <Home onStart={() => setStep("story")} hasHistory={hasHistory} onTracker={() => setStep("tracker")} />}
        {step === "story" && (
          <Story
            nano={nano}
            onDone={(f, source, ms) => {
              setFields(f);
              setFieldSource({ source, ms });
              setFormNote(null);
              setStep("fields");
              nanoState().then(setNano);
            }}
            onSkip={(reason) => {
              setFields(EMPTY_FIELDS);
              setFieldSource(null);
              setFormNote(reason ? `${reason}, so here is a short form instead. Your words were not sent anywhere.` : null);
              setStep("fields");
            }}
          />
        )}
        {step === "fields" && (
          <FieldsForm
            fields={fields}
            setFields={setFields}
            source={fieldSource?.source ?? null}
            ms={fieldSource?.ms ?? null}
            note={formNote}
            onNext={() => setStep("headphones")}
            onEmergency={() => {
              setTested(false);
              setAt(Date.now());
              setStep("result");
            }}
          />
        )}
        {step === "headphones" && <Headphones sim={sim} onDone={() => setStep("tones")} />}
        {step === "tones" && (
          <ToneTest
            firstEar={firstEar}
            sim={sim}
            onDone={(t, misses) => {
              setThresholds(t);
              setCatchMisses(misses);
              setTested(true);
              setStep("hum");
              explain(fields, triage(fields, t, "skipped")).catch(() => {});
            }}
          />
        )}
        {step === "hum" && <Hum onDone={finish} />}
        {step === "result" && (
          <Result
            fields={fields}
            thresholds={thresholds}
            weber={weber}
            at={at}
            catchMisses={catchMisses}
            tested={tested}
            onTracker={() => setStep("tracker")}
            onRestart={restart}
          />
        )}
        {step === "tracker" && <Tracker onBack={() => setStep("home")} onStart={restart} />}
        </div>
      </main>
      <footer className="foot">
        <div className="foot-inner">
          <span>
            Golden Window is a triage aid, not a medical device, and it does not diagnose. If in doubt, get seen today. For face drooping, weakness,
            numbness or slurred speech, call your local emergency number.
          </span>
          <span>
            Built with Firebase AI Logic: Gemini Nano in Chrome on your device, Gemini in the cloud when needed.{" "}
            <a href="https://github.com/tahcin/golden-window" target="_blank" rel="noreferrer">
              Source code
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
