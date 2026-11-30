import { useEffect, useRef, useState } from "react";
import { audio, playPulses, SIM_PROFILES, Staircase } from "../lib/audio";
import { Owl } from "./Owl";
import { FREQS, type Ear, type Freq, type Thresholds, type Weber } from "../lib/types";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const CHECK_DB = -18;

export function Headphones({ sim, onDone }: { sim: string | null; onDone: () => void }) {
  const [phase, setPhase] = useState<"volume" | "lr" | "ok">("volume");
  const [played, setPlayed] = useState(false);
  const [order] = useState<Ear[]>(() => (Math.random() < 0.5 ? ["left", "right"] : ["right", "left"]));
  const [i, setI] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  async function playBoth() {
    audio();
    setPlaying(true);
    await playPulses(1000, "left", CHECK_DB, 2);
    await playPulses(1000, "right", CHECK_DB, 2);
    setPlaying(false);
    setPlayed(true);
  }
  async function playSide() {
    setPlaying(true);
    await playPulses(1000, order[i], CHECK_DB, 3);
    setPlaying(false);
  }
  function answer(a: Ear | "none") {
    if (a === "none") {
      setProblem(
        `You could not hear a tone in one ear at a level that should be comfortable. That can itself be a sign of a big difference between your ears. Carry on: the next test measures it.`,
      );
      return;
    }
    if (a !== order[i]) {
      setProblem(
        "That tone was played on the other side. Check that your headphones are the right way round (look for the L and R marks) and that your computer is not set to mono audio, then try again.",
      );
      setI(0);
      return;
    }
    setProblem(null);
    if (i + 1 >= order.length) setPhase("ok");
    else setI(i + 1);
  }

  if (phase === "volume")
    return (
      <div className="stack-lg">
        <div className="stack">
          <h1 className="h2-look">Put on your headphones</h1>
          <p className="lead">
            Wired or Bluetooth both work. Sit somewhere quiet. Play the tone, then set your volume so it is clear and comfortable. Leave the volume
            there for the rest of the check.
          </p>
          {sim && <SimNote sim={sim} />}
        </div>
        <p className="tone-caption" role="status">
          {playing ? "Playing a tone now: twice in your left ear, then twice in your right ear." : played ? "The tone has finished." : ""}
        </p>
        <div className="row">
          <button className="btn ghost" onClick={playBoth} disabled={playing}>
            {played ? "Play the tone again" : "Play the tone"}
          </button>
          <button className="btn" onClick={() => setPhase("lr")} disabled={!played || playing}>
            The volume is comfortable
          </button>
        </div>
        {sim && (
          <button className="link" style={{ alignSelf: "flex-start" }} onClick={() => setPhase("ok")}>
            Skip the headphone setup (simulated listener)
          </button>
        )}
      </div>
    );

  if (phase === "lr")
    return (
      <div className="stack-lg">
        <div className="stack">
          <h1 className="h2-look">Which ear do you hear it in?</h1>
          <p className="lead">This makes sure left is really left. Play the tone, then tap the side you heard it on.</p>
        </div>
        <button className="btn ghost" onClick={playSide} disabled={playing}>
          Play tone {i + 1} of 2
        </button>
        <p className="tone-caption" role="status">
          {playing ? `Playing tone ${i + 1} of 2 now, in one ear only. Which side is it on?` : ""}
        </p>
        <div className="row">
          <button className="btn" style={{ flex: 1 }} onClick={() => answer("left")} disabled={playing}>
            Left ear
          </button>
          <button className="btn" style={{ flex: 1 }} onClick={() => answer("right")} disabled={playing}>
            Right ear
          </button>
        </div>
        <button className="link" style={{ alignSelf: "flex-start" }} onClick={() => answer("none")}>
          I could not hear it at all
        </button>
        {sim && (
          <button className="link" style={{ alignSelf: "flex-start" }} onClick={() => setPhase("ok")}>
            Skip this check (simulated listener)
          </button>
        )}
        {problem && (
          <div className="banner">
            {problem}
            {problem.startsWith("You could not") && (
              <div>
                <button className="btn sm" onClick={() => setPhase("ok")}>
                  Carry on
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );

  return (
    <div className="stack-lg">
      <Owl mood="hello" headphones size={110} className="step-owl" />
      <div className="stack">
        <h1 className="h2-look">Now the ear test</h1>
        <p className="lead">
          You will hear short beeps, one ear at a time, getting quieter and louder. Press the big button (or the space bar) whenever you hear beeps,
          even very faint ones. Some rounds are silent on purpose. It takes about three minutes.
        </p>
      </div>
      <button className="btn block" onClick={onDone}>
        Start the ear test
      </button>
    </div>
  );
}

export function ToneTest({
  firstEar,
  sim,
  onDone,
}: {
  firstEar: Ear;
  sim: string | null;
  onDone: (t: Thresholds, catchMisses: number) => void;
}) {
  const ears: Ear[] = firstEar === "left" ? ["left", "right"] : ["right", "left"];
  const order: { ear: Ear; freq: Freq }[] = ears.flatMap((ear) => ([1000, 2000, 4000, 500] as Freq[]).map((freq) => ({ ear, freq })));
  const [idx, setIdx] = useState(0);
  const [flash, setFlash] = useState(false);
  const [tone, setTone] = useState(false);
  const win = useRef(false);
  const heard = useRef(false);
  const stop = useRef(false);

  const press = () => {
    if (win.current) heard.current = true;
    setFlash(true);
    setTimeout(() => setFlash(false), 160);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        press();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    stop.current = false;
    const t: Thresholds = { left: {}, right: {} };
    const profile = sim ? SIM_PROFILES[sim] : null;
    let catchTrials = 0;
    let catchMisses = 0;
    (async () => {
      await sleep(sim ? 300 : 900);
      for (let k = 0; k < order.length; k++) {
        const { ear, freq } = order[k];
        setIdx(k);
        const s = new Staircase();
        while (!s.done && !stop.current) {
          await sleep(profile ? 90 : 700 + Math.random() * 1100);
          heard.current = false;
          win.current = true;
          // About one round in eight is silent, to catch guessing.
          if (!profile && s.trials > 1 && Math.random() < 0.12) {
            await sleep(1750);
            win.current = false;
            catchTrials++;
            if (heard.current) catchMisses++;
            continue;
          }
          if (profile) {
            setTone(true);
            await sleep(140);
            heard.current = s.level >= profile[ear][freq];
            setTone(false);
          } else {
            await playPulses(freq, ear, s.level);
            await sleep(950);
          }
          win.current = false;
          s.record(heard.current);
        }
        if (stop.current) return;
        t[ear][freq] = s.threshold!;
      }
      onDone(t, catchTrials ? catchMisses : 0);
    })();
    return () => {
      stop.current = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cur = order[Math.min(idx, order.length - 1)];
  return (
    <div className="stack-lg">
      <div className="stack" style={{ textAlign: "center", alignItems: "center" }}>
        <h1 className="h2-look">Press whenever you hear beeps</h1>
        <p className="lead">Even very faint ones. Some rounds are silent on purpose, so do not guess.</p>
        {sim && <SimNote sim={sim} />}
      </div>
      <div className="listen">
        <div className="listen-row">
          <span className={`ear-side left${cur.ear === "left" ? " on" : ""}`}>
            <b>Left ear</b>
            <span>{cur.ear === "left" ? "Listening now" : ears[0] === "left" ? "Done" : "Next"}</span>
          </span>
          <Owl mood="listen" ear={cur.ear} tone={!!sim && tone} headphones size={150} />
          <span className={`ear-side right${cur.ear === "right" ? " on" : ""}`}>
            <b>Right ear</b>
            <span>{cur.ear === "right" ? "Listening now" : ears[0] === "right" ? "Done" : "Next"}</span>
          </span>
        </div>
        <button
          className={`hear-btn ${flash ? "flash" : ""}`}
          onPointerDown={press}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              press();
            }
          }}
          aria-label="I hear it"
          aria-describedby="hear-help"
        >
          <span className={`ring ${sim && tone ? "on" : ""}`} />
          I hear it
        </button>
        <p id="hear-help" className="hear-help">
          Or press the space bar
        </p>
        <div className="dots" role="img" aria-label={`Tone ${idx + 1} of ${order.length}`}>
          {order.map((o, k) => (
            <span key={k} className={`${o.ear} ${k < idx ? "done" : k === idx ? "now" : ""}`} />
          ))}
        </div>
        <p className="muted" role="status">
          {cur.ear === "left" ? "Left" : "Right"} ear, pitch {order.filter((o) => o.ear === cur.ear).findIndex((o) => o.freq === cur.freq) + 1} of{" "}
          {FREQS.length}
        </p>
      </div>
    </div>
  );
}

export function Hum({ onDone }: { onDone: (w: Weber) => void }) {
  return (
    <div className="stack-lg">
      <div className="stack">
        <h1 className="h2-look">One last thing: the hum test</h1>
        <p className="lead">
          Take your headphones off. Close your mouth and hum a low note for a few seconds. Where does the hum sound loudest?
        </p>
        <p className="muted">
          Doctors use this as a quick bedside check in place of a tuning fork. It is rough and not well studied, so it can only add information. It
          never makes the advice less urgent.
        </p>
      </div>
      <div className="stack" style={{ gap: 10 }}>
        <button className="btn ghost block" onClick={() => onDone("left")}>
          Louder in my left ear
        </button>
        <button className="btn ghost block" onClick={() => onDone("middle")}>
          In the middle
        </button>
        <button className="btn ghost block" onClick={() => onDone("right")}>
          Louder in my right ear
        </button>
      </div>
      <div className="row">
        <button className="link" onClick={() => onDone("unsure")}>
          I cannot tell
        </button>
        <button className="link" onClick={() => onDone("skipped")}>
          Skip this
        </button>
      </div>
    </div>
  );
}

function SimNote({ sim }: { sim: string }) {
  return (
    <div className="banner sim" role="note">
      Demo mode: a simulated listener ({sim.replace("-ssnhl", " ear loss")}) answers the tone test by itself. Remove ?sim from the address to test
      your own ears.
    </div>
  );
}
