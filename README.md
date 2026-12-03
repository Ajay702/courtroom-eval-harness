# Courtroom Eval

An independent, reproducible eval harness for the "AI Courtroom" pattern: prosecution and defence agents argue
about a claim photo, then an AI judge gives a verdict and a written judgement. It measures how often the judge is wrong.

> Unofficial demo built from public information. Not affiliated with or endorsed by Veridox. No Veridox code, data or branding.

## The problem
Veridox's $6.5M seed funds a workspace with an **AI Courtroom**, where defence and prosecution agents argue and an
AI judge rules whether an image is authentic ([tech.eu, 1 Dec 2026](https://tech.eu/2026/12/01/veridox-raises-65m-to-scale-ai-powered-fraud-prevention-and-expand-across-canada-and-europe/)).
The reasoning layer mixes Google, Anthropic and OpenAI models ([techfundingnews](https://techfundingnews.com/veridox-raises-6-5m-ai-insurance-fraud-detection/)),
and the output is pitched for litigation and CPR 35 expert reports ([tech.eu](https://tech.eu/2025/09/23/veridox-secures-ps1m-to-launch-ai-forensic-fraud-detection-for-insurers/)).
Insurers and their law firms will ask: *how often does the judge call a real photo fake?* No public docs, help article
or changelog entry gives that number ([docs index](https://docs.veridox.ai/llms.txt), [changelog](https://docs.veridox.ai/changelog.md)).

## What the demo shows
- 120 labelled cases (48 authentic, 40 locally edited, 32 AI-generated). See [DATASET.md](DATASET.md).
- Each case judged per vendor by **single-pass** (one structured call, abstain allowed) and by the **courtroom**
  (prosecution → defence → judge, same JSON schema, written judgement).
- Confusion matrix per vendor and pipeline, **false-accusation rate**, missed-fraud rate, **abstention**, **$ per 100 verdicts**.
- Three worked cases with the image, both verdicts, the arguments and the judgement: one edit caught, one missed, one honest claimant spared.
- A **CI gate**: switch the judge prompt to `v2 flag-when-unsure` and false accusations jump from ~1% to ~24%, and the gate fails.
- **Score any system's output**: paste a JSONL verdict export (theirs included) and get the same metrics.

## Run it
```bash
npm install && npm run dev      # dashboard at http://localhost:5173, then click "Run evaluation"
npm run eval                    # same run from the CLI -> results/latest.json (same fingerprint as the UI)
npm run eval:gate               # exit 1 if false accusations rise vs baseline/results.json
npm run eval:score -- export.jsonl   # {"id":"CC-001","verdict":"authentic","usd":0.004} per line
```
CI: `.github/workflows/eval-gate.yml` runs the gate on every PR that touches prompts, models or the baseline.

## How it would plug into Veridox
1. Put their judge and debater prompts in `src/harness/prompts.ts`, or wrap their Courtroom endpoint as an `Agent` (`src/harness/agent.ts`).
2. Replace the stand-in images with a licensed labelled set (DATASET.md) and run `npm run eval -- --live`.
3. Commit the baseline and keep the gate on prompt and model PRs. The false-accusation number can then go into
   expert-report methodology sections and insurer due diligence.
4. Score production verdict exports with `eval:score` to track drift, counting "incomplete analysis" outcomes as abstentions.

## Honest limits
- **Offline numbers come from a seeded simulator, not real models.** Each simulated "vendor" sees the case's evidence
  signals through its own noise and bias. That checks the harness, scoring and gate end to end; it says nothing about
  real Gemini, Claude or GPT accuracy. Use `--live` with API keys and real images for that.
- The live adapters (`scripts/live.ts`) follow the public APIs but have not been run against a paid account here.
- Images are procedural stand-ins. With 48 authentic cases a 5% false-accusation rate has a ±6-point 95% interval; use 500+ before quoting numbers in court.
- Prices in `src/harness/vendors.ts` are illustrative list prices. Edit them to match your contracts.

MIT licensed.
