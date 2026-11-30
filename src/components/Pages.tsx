import { useEffect, useState } from "react";
import { deleteTest, listTests } from "../lib/store";
import { asymmetry } from "../lib/triage";
import type { TestRecord, Thresholds } from "../lib/types";
import { EarChart, TrendChart } from "./charts";
import { EMERGENCY_NUMBERS, Icon, SourceBadge } from "./ui";

const SAMPLE: Thresholds = {
  left: { 500: -75, 1000: -80, 2000: -80, 4000: -70 },
  right: { 500: -45, 1000: -40, 2000: -35, 4000: -30 },
};

export function Home({ onStart, hasHistory, onTracker }: { onStart: () => void; hasHistory: boolean; onTracker: () => void }) {
  return (
    <div>
      <section className="hero">
        <div className="hero-copy">
          <h1>Woke up with a muffled or ringing ear?</h1>
          <p className="lead">
            Sudden hearing loss in one ear is a medical emergency that is easy to mistake for wax or a cold. Golden Window is a five-minute check
            in Chrome that compares your two ears with ordinary headphones, tells you how soon you need to be seen, and writes a note for the
            doctor.
          </p>
          <div className="row">
            <button className="btn" onClick={onStart}>
              Start the five-minute check
            </button>
            {hasHistory && (
              <button className="btn ghost" onClick={onTracker}>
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
        <div className="preview" aria-label="Example of a result">
          <div className="preview-cap">
            <span>Example result</span>
            <span>Simulated right-ear loss</span>
          </div>
          <div className="result today">
            <span className="level">
              <Icon name="alert" size={18} /> Within 24 hours
            </span>
            <h1>Get seen today</h1>
            <p>Your right ear needed much louder tones than your left. Go to an emergency department or an urgent ENT clinic today.</p>
          </div>
          <div className="card">
            <EarChart t={SAMPLE} compact />
          </div>
          <div className="row" style={{ gap: 8 }}>
            <SourceBadge source="on_device" note="explanation" />
            <SourceBadge source="in_cloud" note="doctor note" />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>How the check works</h2>
        </div>
        <div className="grid3">
          <div>
            <span className="step-n">1</span>
            <b>Say what happened</b>
            <span>Type or dictate it in your own words. Gemini Nano turns it into a few answers on your laptop, and you check each one.</span>
          </div>
          <div>
            <span className="step-n">2</span>
            <b>Compare your ears</b>
            <span>Short beeps in one ear at a time find the quietest tone each ear hears, so the gap between them shows up.</span>
          </div>
          <div>
            <span className="step-n">3</span>
            <b>Get seen in time</b>
            <span>Clear advice on how soon to be seen, where to go today, and a note to hand the doctor at the front desk.</span>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Why the first day matters</h2>
          <p className="lead">
            The first sign is usually a full or blocked ear, so people wait for it to pop, and doctors who see it first can make the same mistake.
          </p>
          <p className="body">
            I built Golden Window after it happened to me, when my right ear felt blocked one morning in October and I was sent home with ear
            drops, and it was five days before anyone tested my hearing and found a severe sudden loss that needed treatment straight away.
          </p>
        </div>
        <div className="grid3">
          <div>
            <span className="stat">24 hours</span>
            <span>UK guidance says sudden hearing loss from the last 30 days should be seen within a day by ENT or an emergency department.</span>
            <a className="src" href="https://www.nice.org.uk/guidance/ng98/chapter/Recommendations" target="_blank" rel="noreferrer">
              NICE NG98, 1.1.2
            </a>
          </div>
          <div>
            <span className="stat">1 day or 15</span>
            <span>The median wait for treatment in 518 patients was one day through an emergency department and fifteen days through a GP.</span>
            <a className="src" href="https://pubmed.ncbi.nlm.nih.gov/39301868/" target="_blank" rel="noreferrer">
              Klein et al., Laryngoscope 2025
            </a>
          </div>
          <div>
            <span className="stat">2 weeks</span>
            <span>The US guideline puts the treatment options in the first two weeks, and says prompt management may improve recovery.</span>
            <a className="src" href="https://pubmed.ncbi.nlm.nih.gov/31369359/" target="_blank" rel="noreferrer">
              AAO-HNS 2019, KAS 8
            </a>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Your words stay on your laptop</h2>
          <p className="lead">
            Each AI job runs where it makes most sense, either on this laptop with Gemini Nano in Chrome or in the cloud with Gemini, through
            Firebase AI Logic. No model decides how urgent you are: fixed rules from clinical guidance do, and the AI only explains them.
          </p>
        </div>
        <div className="runs">
          <div className="head">
            <span>Job</span>
            <span>Where it runs</span>
            <span>Why</span>
          </div>
          {RUNS.map((r) => (
            <div key={r.job}>
              <span className="job">{r.job}</span>
              <span className={`where ${r.cls}`}>
                {r.cls !== "cloud" && <span className="dot" style={{ background: "var(--ok)" }} />}
                {r.cls !== "device" && <span className="dot" style={{ background: "var(--accent)" }} />}
                {r.where}
              </span>
              <span className="why">{r.why}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="two-col">
          <div className="stack">
            <h2>The science behind it</h2>
            <p className="body">
              Golden Window is a triage aid, not a medical device, and it does not diagnose. It never tells you to wait and see, and when in doubt it
              sends you to be seen today.
            </p>
          </div>
          <Science />
        </div>
      </section>
    </div>
  );
}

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
  return (
    <div className="stack-lg">
      <div className="stack">
        <h2>Your recovery chart</h2>
        <p className="lead">
          The largest gap between your ears at each check. Bring this to your ENT appointments. It is stored on this laptop only.
        </p>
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
        <summary>Why it is urgent</summary>
        <div className="inner">
          <p>
            UK guidance says sudden hearing loss that developed over 3 days or less, within the past 30 days, should be seen within 24 hours by an
            ENT service or an emergency department.{" "}
            <a href="https://www.nice.org.uk/guidance/ng98/chapter/Recommendations" target="_blank" rel="noreferrer">
              NICE NG98, 1.1.2
            </a>
          </p>
          <p>
            The US guideline says prompt recognition and management may improve hearing recovery, and that steroids may be offered within 2 weeks of
            onset.{" "}
            <a href="https://pubmed.ncbi.nlm.nih.gov/31369359/" target="_blank" rel="noreferrer">
              AAO-HNS 2019, KAS 8
            </a>
          </p>
          <p>
            In one study of 518 patients, the median delay to treatment was 1 day through an emergency department and 15 days through a general
            practitioner.{" "}
            <a href="https://pubmed.ncbi.nlm.nih.gov/39301868/" target="_blank" rel="noreferrer">
              Klein et al., Laryngoscope 2025
            </a>
          </p>
        </div>
      </details>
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
