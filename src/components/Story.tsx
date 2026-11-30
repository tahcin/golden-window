import { useEffect, useRef, useState } from "react";
import { prepareNano, readStory, type NanoState } from "../lib/ai";
import type { Fields, Source } from "../lib/types";
import { Owl } from "./Owl";
import { Spinner } from "./ui";

const EXAMPLE =
  "I woke up around 7 this morning and my right ear sounds muffled, like it's underwater. There's a high ringing in it too. I had a cold last week. No pain. I felt a bit dizzy when I got up.";

type SR = {
  new (): {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    processLocally?: boolean;
    onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void;
    onend: () => void;
    onerror: () => void;
    start: () => void;
    stop: () => void;
  };
  available?: (o: { langs: string[]; processLocally: boolean }) => Promise<string>;
  install?: (o: { langs: string[]; processLocally: boolean }) => Promise<boolean>;
};

function speechCtor(): SR | null {
  const w = self as unknown as { SpeechRecognition?: SR; webkitSpeechRecognition?: SR };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function Story({
  nano,
  onReading,
  onSkip,
}: {
  nano: NanoState | "checking";
  onReading: (p: Promise<{ fields: Fields; source: Source; ms: number }>) => void;
  onSkip: (reason: string) => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [localSpeech, setLocalSpeech] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef<InstanceType<SR> | null>(null);

  // Dictation is offered only when Chrome can recognise speech on the device, so spoken words also stay local.
  useEffect(() => {
    const C = speechCtor();
    if (!C?.available) return;
    C.available({ langs: ["en-US"], processLocally: true })
      .then((s) => setLocalSpeech(s === "available" || s === "downloadable"))
      .catch(() => setLocalSpeech(false));
  }, []);

  async function dictate() {
    const C = speechCtor();
    if (!C) return;
    if (listening) {
      recRef.current?.stop();
      return;
    }
    try {
      if (C.available && (await C.available({ langs: ["en-US"], processLocally: true })) === "downloadable")
        await C.install?.({ langs: ["en-US"], processLocally: true });
    } catch {
      /* fall through */
    }
    const rec = new C();
    rec.lang = "en-US";
    rec.continuous = true;
    rec.interimResults = false;
    rec.processLocally = true;
    const before = text ? text.trimEnd() + " " : "";
    rec.onresult = (e) => {
      let s = "";
      for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript;
      setText(before + s.trim());
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
  }

  async function go() {
    setErr(null);
    if (nano === "unavailable") return onSkip("Gemini Nano is not available in this browser");
    try {
      if (nano !== "available") setBusy("Getting Gemini Nano ready on this laptop");
      await prepareNano((p) => setBusy(`Downloading Gemini Nano, ${Math.round(p * 100)}%`));
      // Start reading and move on at once: the answers fill in on the next screen while Gemini Nano works.
      onReading(readStory(text));
    } catch (e) {
      console.warn(e);
      setBusy(null);
      setErr("Gemini Nano could not read that. You can fill in a short form instead.");
    }
  }

  return (
    <div className="stack-lg">
      <div className="stack">
        <div className="page-head">
          <h1 className="h2-look">Tell me what happened</h1>
          <Owl mood={busy ? "think" : "hello"} size={84} />
        </div>
        <p className="lead">
          In your own words: which ear, when it started, how it sounds, and anything else you noticed. Gemini Nano reads this on your laptop. It is
          never uploaded.
        </p>
      </div>
      <div className="stack">
        <textarea
          className="story"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="For example: I woke up this morning and my left ear is muffled and ringing..."
          disabled={!!busy}
          aria-label="What happened"
        />
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div className="row">
            {localSpeech && (
              <button type="button" className="btn ghost sm" onClick={dictate} disabled={!!busy}>
                {listening ? "Stop dictating" : "Dictate"}
              </button>
            )}
            {!text && (
              <button type="button" className="link" onClick={() => setText(EXAMPLE)}>
                Use an example
              </button>
            )}
          </div>
          <span className="muted">{text.length > 0 ? `${text.length} characters` : ""}</span>
        </div>
      </div>
      {err && <div className="banner">{err}</div>}
      <div className="stack">
        <button className="btn block" disabled={!text.trim() || !!busy} aria-busy={!!busy} onClick={go}>
          {busy ? (
            <>
              <Spinner /> {busy}
            </>
          ) : (
            "Continue"
          )}
        </button>
        <button type="button" className="link" style={{ alignSelf: "center" }} onClick={() => onSkip("")} disabled={!!busy}>
          I would rather tick boxes
        </button>
      </div>
    </div>
  );
}
