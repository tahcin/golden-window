import { useEffect, useState } from "react";
import { deleteTest, listTests } from "../lib/store";
import { asymmetry } from "../lib/triage";
import type { TestRecord } from "../lib/types";
import { TrendChart } from "./charts";
import { EMERGENCY_NUMBERS } from "./ui";

export function Home({ onStart, hasHistory, onTracker }: { onStart: () => void; hasHistory: boolean; onTracker: () => void }) {
  return (
    <div className="stack-lg">
      <div className="stack" style={{ gap: 18, paddingTop: 24 }}>
        <h1>Woke up with a muffled or ringing ear?</h1>
        <p className="lead">
          Sudden hearing loss in one ear can be a medical emergency, and treatment works best when it starts early. In five minutes, this check
          compares your two ears in Chrome, tells you how soon to be seen, and writes a note for the doctor.
        </p>
        <div className="row" style={{ marginTop: 6 }}>
          <button className="btn" onClick={onStart}>
            Start the check
          </button>
          {hasHistory && (
            <button className="btn ghost" onClick={onTracker}>
              My recovery chart
            </button>
          )}
        </div>
      </div>

      <div className="hero-steps">
        <div>
          <span className="num">1</span>
          <b>Say what happened</b>
          <span>Gemini Nano reads your words on this laptop. They are never uploaded.</span>
        </div>
        <div>
          <span className="num">2</span>
          <b>Compare your ears</b>
          <span>Beeps in each ear with headphones find how far apart your ears are.</span>
        </div>
        <div>
          <span className="num">3</span>
          <b>Get seen in time</b>
          <span>Clear advice, where to go today, and a note to hand the doctor.</span>
        </div>
      </div>

      <div className="banner emergency">
        <b>Face drooping, weakness, numbness or slurred speech?</b>
        <span>Do not use this check. Call your emergency number now ({EMERGENCY_NUMBERS}).</span>
      </div>

      <p className="muted">
        You need headphones, a quiet room and Chrome. This is a triage aid, not a diagnosis, and it never tells you to wait and see.
      </p>
      <Science />
    </div>
  );
}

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
    <section className="stack" style={{ gap: 0 }}>
      <h3 style={{ marginBottom: 6 }}>About the science</h3>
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
      <details className="disclose">
        <summary>What stays on this laptop</summary>
        <div className="inner">
          <p>
            Your description is read by Gemini Nano inside Chrome and is never uploaded. If Nano is not available, you get a short form instead, and
            your words are still not sent.
          </p>
          <p>
            The explanation of your result is written on this laptop when Nano is available, otherwise by Gemini in the cloud from your confirmed
            answers only. The doctor note is written in the cloud from the same answers and your ear-gap numbers, after showing you exactly what will
            be sent. The place search sends only your city. Saved checks stay in this browser.
          </p>
        </div>
      </details>
    </section>
  );
}
