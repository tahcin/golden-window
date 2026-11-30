import { useEffect, useMemo, useState } from "react";
import { careQuery, draftLetter, explain, findCare, isOffline, letterPayload, setOffline, type CarePlace } from "../lib/ai";
import { triage } from "../lib/triage";
import type { Fields, Source, Thresholds, Weber } from "../lib/types";
import { EarChart } from "./charts";
import { EMERGENCY_NUMBERS, SourceBadge, Spinner, Switch } from "./ui";

export function Result({
  fields,
  thresholds,
  weber,
  at,
  catchMisses,
  tested,
  onTracker,
  onRestart,
}: {
  fields: Fields;
  thresholds: Thresholds;
  weber: Weber;
  at: number;
  catchMisses: number;
  tested: boolean;
  onTracker: () => void;
  onRestart: () => void;
}) {
  const tr = useMemo(() => triage(fields, thresholds, weber), [fields, thresholds, weber]);
  const [exp, setExp] = useState<{ text: string; source: Source } | null>(null);
  const [expErr, setExpErr] = useState(false);

  useEffect(() => {
    let live = true;
    explain(fields, tr)
      .then((r) => live && setExp(r))
      .catch((e) => {
        console.warn(e);
        if (live) setExpErr(true);
      });
    return () => {
      live = false;
    };
  }, [fields, tr]);

  return (
    <div className="stack-lg">
      <section className={`result ${tr.level}`} aria-live="polite">
        <h1>{tr.headline}</h1>
        <p>{tr.action}</p>
        {(tr.level === "emergency" || tr.level === "today") && (
          <p style={{ fontSize: 15.5 }}>
            Face drooping, weakness, numbness or slurred speech: call your emergency number now ({EMERGENCY_NUMBERS}).
          </p>
        )}
        {tr.level === "today" && (
          <div className="row no-print" style={{ marginTop: 6 }}>
            <a className="btn sm" href="#help">
              Find where to go today
            </a>
            <a className="btn ghost sm" href="#letter">
              Get a note for the doctor
            </a>
          </div>
        )}
      </section>

      <section className="ai-block">
        <div className="ai-head">
          <h3>What this means</h3>
          {exp && <SourceBadge source={exp.source} />}
        </div>
        {exp ? (
          <p className="body" style={{ fontSize: 17.5 }}>
            {exp.text}
          </p>
        ) : expErr ? (
          <p className="body">{tr.action}</p>
        ) : (
          <p className="muted row">
            <Spinner /> Writing a plain-language explanation
          </p>
        )}
        <p className="muted">The advice above comes from fixed rules based on clinical guidance. The AI only explains it and cannot change it.</p>
      </section>

      {tested && (
        <section className="card stack">
          <h3>Your ears compared</h3>
          <EarChart t={thresholds} />
        </section>
      )}

      <section className="stack">
        <h3>Why this advice</h3>
        <ul className="reasons">
          {tr.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
          {tr.weberNote && <li>{tr.weberNote}</li>}
          {catchMisses > 1 && (
            <li>You pressed during {catchMisses} silent rounds, so the tone results may be less exact. That does not change the advice.</li>
          )}
          {!tested && tr.level !== "emergency" && <li>You did not finish the tone test, so this advice is based on what you told me.</li>}
        </ul>
      </section>

      {tr.level !== "check" && <FindCare />}
      <Letter payload={letterPayload(fields, tr, weber, at)} />

      <section className="stack no-print">
        <h3>Track your recovery</h3>
        <p className="body">
          This check is saved on this laptop only. Repeat it each day after you have been seen, and show your doctor how the gap between your ears
          changes.
        </p>
        <div className="row">
          <button className="btn ghost sm" onClick={onTracker}>
            Open my recovery chart
          </button>
          <button className="btn ghost sm" onClick={() => window.print()}>
            Print this page
          </button>
          <button className="link" onClick={onRestart}>
            Start a new check
          </button>
        </div>
      </section>
    </div>
  );
}

function FindCare() {
  const [city, setCity] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<(CarePlace & { source: Source }) | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function go() {
    setBusy(true);
    setErr(null);
    setRes(null);
    try {
      setRes(await findCare(city));
    } catch (e) {
      console.warn(e);
      setErr(
        isOffline()
          ? "You are offline, so I cannot search. Go to the nearest hospital emergency department, or call your emergency number and say you have sudden hearing loss."
          : "The AI search is not available right now, so open the map search below instead. Go to the nearest hospital emergency department if unsure, and say you have sudden hearing loss.",
      );
    }
    setBusy(false);
  }

  return (
    <section id="help" className="card stack no-print">
      <div className="ai-head">
        <h3>Where to go today</h3>
        {res && <SourceBadge source={res.source} note="Google Search" />}
      </div>
      <p className="body">Type your city. Only the search below is sent, never your answers or results.</p>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          if (city.trim()) void go();
        }}
      >
        <input className="input" value={city} onChange={(e) => setCity(e.target.value)} placeholder="City, for example Bengaluru" aria-label="City" />
        <button className="btn" disabled={!city.trim() || busy}>
          {busy ? <Spinner /> : "Search"}
        </button>
      </form>
      {city.trim() && !res && <p className="muted">Sends: "{careQuery(city)}"</p>}
      {err && <div className="banner info">{err}</div>}
      {(err || res) && <MapLinks city={city} />}
      {res && (
        <div className="stack">
          <p className="care-list">{res.text}</p>
          {res.sources.length > 0 && (
            <div className="sources">
              {res.sources.slice(0, 6).map((s) => (
                <a key={s.uri} href={s.uri} target="_blank" rel="noreferrer">
                  {s.title}
                </a>
              ))}
            </div>
          )}
          {res.searchHtml && <iframe title="Google Search suggestions" srcDoc={res.searchHtml} style={{ border: 0, width: "100%", height: 64 }} />}
          <p className="muted">Search results can be out of date. Call ahead, and if in doubt go to the nearest emergency department.</p>
        </div>
      )}
    </section>
  );
}

function MapLinks({ city }: { city: string }) {
  const q = (s: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s)}`;
  const where = city.trim() ? `in ${city.trim()}` : "near me";
  return (
    <div className="row">
      <a className="btn ghost sm" href={q(`hospital emergency department ${where}`)} target="_blank" rel="noreferrer">
        Emergency departments on the map
      </a>
      <a className="btn ghost sm" href={q(`ENT hospital ${where}`)} target="_blank" rel="noreferrer">
        ENT clinics on the map
      </a>
    </div>
  );
}

function Letter({ payload }: { payload: ReturnType<typeof letterPayload> }) {
  const [text, setText] = useState("");
  const [source, setSource] = useState<Source | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [off, setOff] = useState(false);
  const [copied, setCopied] = useState(false);

  async function go() {
    setBusy(true);
    setErr(null);
    setOffline(off);
    try {
      const r = await draftLetter(payload);
      setText(r.text);
      setSource(r.source);
    } catch (e) {
      console.warn(e);
      setErr(
        off || isOffline()
          ? "No connection, and Gemini Nano is not available in this browser to write the note offline. Print this page and take it with you instead."
          : "The note could not be written just now. Try again, or print this page and take it with you.",
      );
    }
    setOffline(false);
    setBusy(false);
  }

  return (
    <section id="letter" className="card stack">
      <div className="ai-head">
        <h3>A note for the doctor</h3>
        {source && <SourceBadge source={source} note={source === "on_device" ? "written offline" : undefined} />}
      </div>
      {!text && (
        <>
          <p className="body">
            Gemini in the cloud writes a short note you can show at the front desk. It receives only the answers you confirmed and your ear-gap
            numbers: no name, no location and none of your own words. Without a connection, Gemini Nano writes it on this laptop instead.
          </p>
          <details className="disclose" open={false}>
            <summary>What leaves this laptop</summary>
            <div className="inner">
              <pre className="sends">{JSON.stringify(payload, null, 2)}</pre>
            </div>
          </details>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <button className="btn" onClick={go} disabled={busy}>
              {busy ? (
                <>
                  <Spinner /> {off ? "Writing on this laptop" : "Writing the note"}
                </>
              ) : (
                "Write the note"
              )}
            </button>
            <Switch on={off} onChange={setOff}>
              Try it offline
            </Switch>
          </div>
        </>
      )}
      {err && <div className="banner info">{err}</div>}
      {text && (
        <>
          {source === "on_device" && (
            <div className="banner info no-print">The cloud could not be reached, so Gemini Nano wrote this note on your laptop. Nothing was sent.</div>
          )}
          <textarea className="letter" value={text} onChange={(e) => setText(e.target.value)} aria-label="Note for the doctor" />
          <div className="row no-print">
            <button
              className="btn sm"
              onClick={async () => {
                await navigator.clipboard.writeText(text);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? "Copied" : "Copy"}
            </button>
            <button className="btn ghost sm" onClick={() => window.print()}>
              Print
            </button>
            <button
              className="link"
              onClick={() => {
                setText("");
                setSource(null);
              }}
            >
              Write it again
            </button>
          </div>
        </>
      )}
    </section>
  );
}
