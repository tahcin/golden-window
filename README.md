# Golden Window

A five-minute check in Chrome for the morning you wake up with a muffled or ringing ear.

**Live:** https://goldenwindow.tahcin.tech

Sudden sensorineural hearing loss (SSNHL) is an emergency that looks like nothing much. The most common first symptom is a full or blocked ear, so people (and often their doctors) put it down to wax or a cold and wait. UK guidance (NICE NG98) says sudden hearing loss within the past 30 days should be seen within 24 hours, and the US guideline (AAO-HNS 2019) says prompt management may improve recovery. In one study of 518 patients, the median delay to treatment was 1 day through an emergency department and 15 days through a GP (Klein et al., Laryngoscope 2025).

Golden Window closes that gap at home:

1. **Tell me what happened.** You describe your ear in your own words (typed, or dictated with on-device speech recognition). Gemini Nano turns it into guideline fields on your laptop. You confirm or fix every field. Your words are never uploaded.
2. **Headphone check.** A comfortable volume, then a left/right check so the channels are not swapped or mono.
3. **Ear-vs-ear tone test.** Pure tones at 500, 1000, 2000 and 4000 Hz in each ear with an adaptive staircase (down 10 dB, up 5 dB, threshold = lowest level heard twice on the way up), plus silent catch rounds. Uncalibrated headphones cannot give dB HL, so the app only uses the difference between your ears, which is also how the guideline judges loss when no earlier audiogram exists.
4. **Hum test (optional).** A tuning-fork-free Weber check. It can only add information, never lower urgency.
5. **Result.** Fixed rules, not a model, decide urgency from the confirmed fields and the ear gap. Any sudden loss in the last 30 days ends with "get seen today". There is no "probably wax, relax" result. Gemini writes a plain-language explanation, and a guard rejects any text that softens the advice.
6. **Get help.** Find where to be seen today, and a doctor-ready note written from structured, non-identifying data after showing you exactly what will be sent.
7. **Recovery chart.** Every check is saved in IndexedDB on your device, so you can show your ENT how the gap changes day by day.

It is a triage aid, not a medical device, and it does not diagnose.

## How Firebase AI Logic is used

All AI goes through Firebase AI Logic (`firebase/ai`, Gemini Developer API backend) with App Check (reCAPTCHA Enterprise). Each job runs where it makes sense for privacy, quality and connectivity:

| Job | Inference mode | Why | Code |
|---|---|---|---|
| Read the person's story into JSON fields | `ONLY_ON_DEVICE` with a JSON Schema `responseConstraint` | Free-text health details never leave the laptop. Without Nano the app shows a short form instead, never a cloud call. A keyword pass on the device can only add warning signs the model missed, never remove one. | [`src/lib/ai.ts`](src/lib/ai.ts) `storyReader()`, `readStory()`, `raiseFromKeywords()` |
| Explain the result in plain words | `PREFER_ON_DEVICE` | Runs locally when Nano is ready, falls back to cloud Gemini with only confirmed structured fields. Prefetched while the person does the hum test, because a Nano session takes seconds to start. Output is checked against a list of softening phrases. | `src/lib/ai.ts` `explain()`; guard in [`src/lib/triage.ts`](src/lib/triage.ts) `safeExplanation()` |
| Doctor note | `PREFER_IN_CLOUD` | The cloud model writes a cleaner clinical note. Offline, the SDK falls back to Gemini Nano automatically, and the badge shows which side wrote it. The app's "Try it offline" switch blocks the Gemini endpoints in the tab so anyone can watch the handoff. | `src/lib/ai.ts` `draftLetter()`, `setOffline()` |
| Where to go today | `ONLY_IN_CLOUD` with the `googleSearch` tool | Sends only the city and a fixed query. No on-device fallback on purpose: a small offline model would invent hospital names. If grounding is unavailable the app links to a Google Maps search instead. | `src/lib/ai.ts` `findCare()` |

Every AI output shows an `inferenceSource` badge ("On this device, Gemini Nano" or "In the cloud, Gemini"), and the result page ends with "What ran where in this check": each AI job in that check with its `InferenceMode`, where it actually ran and how long it took (`runStore` in `src/lib/ai.ts`). Firebase setup, App Check and Remote Config (parameter `golden_window_cloud_model` picks the cloud model without a redeploy) are in [`src/lib/firebase.ts`](src/lib/firebase.ts). Urgency rules with their sources are in [`src/lib/triage.ts`](src/lib/triage.ts); the tone engine and staircase are in [`src/lib/audio.ts`](src/lib/audio.ts).

## Testing it (for judges)

**Fastest path, no headphones needed:** open https://goldenwindow.tahcin.tech/?sim=right-ssnhl. A simulated listener with a right-ear loss answers the tone test by itself (it is labelled on screen). Other profiles: `?sim=left-ssnhl`, `?sim=normal`.

1. Press **Start the check**, then **Use an example** and **Continue**. With Gemini Nano, the fields fill in on the device. Without Nano you get the short form: tap Suddenly, Today, Right.
2. Press **Play the tone**, **The volume is comfortable**, then **Skip this check (simulated listener)** and **Start the ear test**.
3. Choose a hum answer. The result page shows the urgency, the ear-vs-ear chart and the explanation.
4. Under **A note for the doctor**, open **What leaves this laptop** to see the exact payload, then **Write the note** (cloud). Press **Write it again**, turn on **Try it offline** and write it again: with Nano available it is written on the device, and the badge changes.
5. **Open my recovery chart** shows saved checks.

**Without Gemini Nano** (any browser): the story step falls back to a form, the explanation and the doctor note run in the cloud, and everything else works the same. Only the offline note needs Nano.

**Enable Gemini Nano in Chrome** (desktop Chrome 138 or later, 22 GB free disk, 4 GB+ VRAM or 16 GB RAM):
1. Open `chrome://flags/#prompt-api-for-gemini-nano` and set it to **Enabled** (if present, also `chrome://flags/#optimization-guide-on-device-model` to **Enabled BypassPerfRequirement**). Relaunch Chrome.
2. Open `chrome://on-device-internals` and check the model status, or start the check in Golden Window: the first Continue triggers the download and shows progress.
3. The header chip says "Gemini Nano ready" when it is available.

## Run it locally

```bash
git clone https://github.com/tahcin/golden-window && cd golden-window
npm install
cp .env.example .env.local   # fill in your Firebase web config, reCAPTCHA Enterprise key and an App Check debug token
npm run dev                  # http://localhost:5174
```

In your Firebase project: enable Firebase AI Logic (Gemini Developer API), register the web app, set up App Check with reCAPTCHA Enterprise and add a debug token for local development. Deploy with `npm run deploy` (Cloudflare Workers static assets, see `wrangler.jsonc`).

## Science and limits

- SSNHL is defined on an audiogram as a drop of 30 dB or more at three consecutive frequencies, judged against the opposite ear when no earlier test exists (AAO-HNS). The app flags a 30 dB gap at three adjacent test frequencies, or 20 dB at two, but a home check is not an audiogram, and it never lets a small gap lower the advice.
- A phone app built on ear-vs-ear comparison found that a 25 dB gap picked up 95.5% of SSNHL in referred patients, with 66.7% specificity (Lin et al., JMIR mHealth 2020).
- The hum test's validity "has never been adequately investigated" (NHS HRA study summary), so it only adds information.

Sources: NICE NG98 (https://www.nice.org.uk/guidance/ng98/chapter/Recommendations), AAO-HNS 2019 guideline (https://pubmed.ncbi.nlm.nih.gov/31369359/), AAO-HNS talking points (https://www.entnet.org/sites/default/files/SHL-talking-points-physicians.pdf), Prince and Stucken, JABFM 2021 (https://www.jabfm.org/content/jabfp/34/1/216.full.pdf), Klein et al. 2025 (https://pubmed.ncbi.nlm.nih.gov/39301868/), Lin et al. 2020 (https://pubmed.ncbi.nlm.nih.gov/33174845/).

## Built with

React, TypeScript, Vite, Firebase AI Logic (Gemini Nano in Chrome and Gemini in the cloud), Firebase App Check (reCAPTCHA Enterprise), Firebase Remote Config, Web Audio API, Web Speech API (on-device recognition), IndexedDB, Cloudflare Workers.

Built during the #BuildHybridAI hackathon (Nov 2026), with help from an AI coding assistant.

## License

Apache-2.0
