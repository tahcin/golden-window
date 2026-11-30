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
import { NanoChip } from "./components/ui";
import { CheckBar, SiteNav } from "./components/Nav";

type Step = "home" | "story" | "fields" | "headphones" | "tones" | "hum" | "result" | "tracker";
const REQUIRED: (keyof Fields)[] = ["hearing_change", "hours_since_onset", "affected_ear"];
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
  const [filling, setFilling] = useState(false);
  const touched = useRef<Set<keyof Fields>>(new Set());
  const readId = useRef(0);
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


  function restart() {
    readId.current++;
    setFilling(false);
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
      {step === "home" ? (
        <SiteNav onHome={() => window.scrollTo({ top: 0 })} onStart={() => setStep("story")} onTracker={() => setStep("tracker")} />
      ) : (
        <CheckBar
          step={idx >= 0 && step !== "result" ? idx + 1 : null}
          total={FLOW.length - 1}
          nano={nano}
          onExit={() => {
            readId.current++;
            setFilling(false);
            setStep("home");
          }}
        />
      )}
      <main id="main" tabIndex={-1} className={step === "home" ? "landing" : step === "result" || step === "tracker" ? "wide" : "flow"}>
        <div key={step} className={step === "home" ? "" : "step-in"}>
        {step === "home" && <Home onStart={() => setStep("story")} hasHistory={hasHistory} onTracker={() => setStep("tracker")} nanoChip={<NanoChip state={nano} />} />}
        {step === "story" && (
          <Story
            nano={nano}
            onReading={(p) => {
              const id = ++readId.current;
              touched.current = new Set();
              setFields(EMPTY_FIELDS);
              setFieldSource(null);
              setFormNote(null);
              setFilling(true);
              setStep("fields");
              p.then((r) => {
                if (id !== readId.current) return;
                // Gemini Nano fills only the answers the person has not already chosen.
                setFields((prev) => {
                  const next = { ...prev } as Record<string, unknown>;
                  for (const k of Object.keys(r.fields) as (keyof Fields)[]) if (!touched.current.has(k)) next[k] = r.fields[k];
                  return next as unknown as Fields;
                });
                setFieldSource({ source: r.source, ms: r.ms });
                setFilling(false);
                nanoState().then(setNano);
              }).catch((e) => {
                console.warn(e);
                if (id !== readId.current) return;
                setFilling(false);
                setFormNote("Gemini Nano could not read that, so please choose the answers yourself. Your words were not sent anywhere.");
              });
            }}
            onSkip={(reason) => {
              readId.current++;
              touched.current = new Set();
              setFilling(false);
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
            setFields={(f) => {
              for (const k of Object.keys(f) as (keyof Fields)[]) if (f[k] !== fields[k]) touched.current.add(k);
              setFields(f);
            }}
            source={fieldSource?.source ?? null}
            ms={fieldSource?.ms ?? null}
            note={formNote}
            filling={filling}
            pending={(k) => filling && !touched.current.has(k)}
            chosen={(k) => touched.current.has(k)}
            canContinue={!filling || REQUIRED.every((k) => touched.current.has(k))}
            onNext={() => {
              readId.current++;
              setFilling(false);
              setStep("headphones");
            }}
            onEmergency={() => {
              readId.current++;
              setFilling(false);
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
