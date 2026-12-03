import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown, ArrowRight, Check, CheckCircle2, Loader2, Play, RotateCcw, X, XCircle } from "lucide-react";
import { byId, COUNTS, DATASET } from "@/harness/dataset";
import { DEFAULT_POLICY, runGate } from "@/harness/gate";
import type { EvalReport, Metrics, Run, Verdict, VendorId } from "@/harness/types";
import { VENDORS } from "@/harness/vendors";
import { ClaimImage } from "@/components/ClaimImage";
import { pickWorked } from "@/components/WorkedCases";
import baselineJson from "../../../baseline/results.json";
import { cn, money, pct } from "@/lib/utils";
import { CountUp, H2, Lead, Reveal, Section } from "./primitives";

const baseline = baselineJson as unknown as EvalReport;
const avg = (runs: Run[], f: (m: Metrics) => number) => runs.reduce((a, r) => a + f(r.metrics), 0) / (runs.length || 1);
const byMode = (r: EvalReport, mode: "single" | "debate") => r.runs.filter((x) => x.mode === mode);

// ---------------------------------------------------------------- 1. Question
export function QuestionSection({ onStart }: { onStart: () => void }) {
  return (
    <Section id="question">
      <Reveal>
        <div className="mb-8 text-[18px] font-medium text-zinc-500">An independent test for the AI Courtroom</div>
        <h1 className="max-w-[1000px] text-[68px] leading-[1.05] font-semibold tracking-tight text-zinc-900">
          How often does the AI judge call a real photo <span className="text-indigo-600">fake</span>?
        </h1>
        <p className="mt-8 max-w-[780px] text-[24px] leading-relaxed text-zinc-500">
          Two AI agents argue over an insurance claim photo, then an AI judge rules. Every wrong "fake" is an honest claimant accused of fraud.
        </p>
      </Reveal>
      <Reveal delay={0.15}>
        <div className="mt-12 flex flex-wrap items-center gap-6">
          <button onClick={onStart} className="inline-flex cursor-pointer items-center gap-2 text-[19px] font-medium text-zinc-900 hover:text-indigo-600">
            See how we test it <ArrowDown className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-16 inline-block rounded-full border border-zinc-200 bg-zinc-50 px-5 py-2.5 text-[16px] text-zinc-500">
          Unofficial demo · simulated verdicts, not real models · not affiliated with Veridox
        </p>
      </Reveal>
    </Section>
  );
}

// ---------------------------------------------------------------- 2. Run
export function RunSection({
  running,
  progress,
  report,
  error,
  onRun,
  onSeeResult,
}: {
  running: boolean;
  progress: { done: number; total: number } | null;
  report: EvalReport | null;
  error: string | null;
  onRun: () => void;
  onSeeResult: () => void;
}) {
  const strip = useMemo(() => [0, 50, 90, 3, 55, 95, 10, 60].map((i) => DATASET[i]).filter(Boolean), []);
  const frac = progress ? progress.done / progress.total : report ? 1 : 0;
  return (
    <Section id="run" step="Step 1 · Run">
      <Reveal>
        <H2>Test it on {DATASET.length} labelled claim photos</H2>
        <Lead>
          {COUNTS.authentic} real, {COUNTS.edited} edited and {COUNTS.ai_generated} AI-generated. Each photo is judged by three AI vendors, once by a single judge and once in the courtroom.
        </Lead>
      </Reveal>

      <Reveal delay={0.1}>
        <div className="mt-10 grid grid-cols-8 gap-3">
          {strip.map((d, i) => (
            <motion.div key={d.id} animate={{ opacity: running ? (frac * strip.length > i ? 1 : 0.35) : 1 }} transition={{ duration: 0.3 }}>
              <ClaimImage item={d} className="rounded-lg" />
            </motion.div>
          ))}
        </div>
      </Reveal>

      <Reveal delay={0.15}>
        <div className="mt-12 flex flex-wrap items-center gap-6">
          <button
            onClick={onRun}
            disabled={running}
            className="inline-flex h-16 cursor-pointer items-center gap-3 rounded-2xl bg-indigo-600 px-9 text-[21px] font-semibold text-white shadow-sm transition hover:bg-indigo-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {running ? <Loader2 className="h-6 w-6 animate-spin" /> : report ? <RotateCcw className="h-6 w-6" /> : <Play className="h-6 w-6" />}
            {running ? "Running…" : report ? "Run again" : "Run evaluation"}
          </button>
          {report && !running && (
            <button onClick={onSeeResult} className="inline-flex cursor-pointer items-center gap-2 text-[19px] font-medium text-indigo-600 hover:text-indigo-700">
              See the result <ArrowDown className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="mt-10 max-w-[760px]" aria-live="polite">
          <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
            <div className="h-full rounded-full bg-indigo-600 transition-[width] duration-100 ease-linear" style={{ width: `${frac * 100}%` }} />
          </div>
          <div className="mt-3 text-[18px] text-zinc-500 tabular">
            {running && progress
              ? `Judging… ${progress.done} of ${progress.total} verdicts`
              : report
                ? `Done · ${report.runs.reduce((a, r) => a + r.results.length, 0)} verdicts`
                : "Ready · 720 verdicts, runs in your browser, no keys needed"}
          </div>
          {error && <div className="mt-3 text-[18px] text-rose-600">Run failed: {error}</div>}
        </div>
      </Reveal>
    </Section>
  );
}

// ---------------------------------------------------------------- 3. Result
export function ResultSection({ report }: { report: EvalReport }) {
  const single = byMode(report, "single");
  const court = byMode(report, "debate");
  const faA = avg(single, (m) => m.falseAccusationRate);
  const faB = avg(court, (m) => m.falseAccusationRate);
  const oneIn = (x: number) => (x > 0 ? `about 1 in ${Math.max(1, Math.round(1 / x))}` : "none");
  return (
    <Section id="result" step="Step 2 · Result">
      <Reveal>
        <H2>Real photos wrongly called fake</H2>
        <Lead>One AI judge on its own, versus the courtroom where two AI agents argue before the judge rules. Average of three AI vendors on the same {report.datasetSize} photos.</Lead>
      </Reveal>

      <div className="mt-14 grid grid-cols-2 items-stretch gap-8">
        <Reveal delay={0.05}>
          <div className="h-full rounded-3xl border border-zinc-200 p-10">
            <div className="text-[22px] font-medium text-zinc-500">Single AI judge</div>
            <div className="mt-3 text-[104px] leading-none font-semibold tracking-tight text-zinc-400">
              <CountUp value={faA * 100} format={(v) => `${v.toFixed(1)}%`} />
            </div>
            <div className="mt-5 text-[19px] text-zinc-500">{oneIn(faA)} honest claimants accused</div>
          </div>
        </Reveal>
        <Reveal delay={0.15}>
          <div className="h-full rounded-3xl border-2 border-indigo-600 bg-indigo-50/40 p-10">
            <div className="text-[22px] font-medium text-indigo-700">Courtroom</div>
            <div className="mt-3 text-[104px] leading-none font-semibold tracking-tight text-zinc-900">
              <CountUp value={faB * 100} format={(v) => `${v.toFixed(1)}%`} />
            </div>
            <div className="mt-5 text-[19px] text-zinc-600">{oneIn(faB)} honest claimants accused</div>
          </div>
        </Reveal>
      </div>

      <Reveal delay={0.25}>
        <div className="mt-10 flex flex-wrap gap-x-16 gap-y-4 text-[19px] text-zinc-500">
          <Stat label="Says “not sure” instead" a={pct(avg(single, (m) => m.abstentionRate))} b={pct(avg(court, (m) => m.abstentionRate))} />
          <Stat label="Cost per 100 verdicts" a={money(avg(single, (m) => m.usdPer100))} b={money(avg(court, (m) => m.usdPer100))} />
        </div>
      </Reveal>
    </Section>
  );
}

function Stat({ label, a, b }: { label: string; a: string; b: string }) {
  return (
    <div>
      <div>{label}</div>
      <div className="mt-1 flex items-center gap-3 text-[30px] font-semibold text-zinc-900 tabular">
        <span className="text-zinc-400">{a}</span>
        <ArrowRight className="h-6 w-6 text-zinc-300" />
        <span>{b}</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 4. One case
const PLAIN: Record<Verdict, string> = { authentic: "Real", edited: "Edited", ai_generated: "AI-generated", abstain: "Not sure" };
const ORDER: VendorId[] = ["openai", "google", "anthropic"];

function caseTitle(label: Verdict, v: Verdict): string {
  if (label === "authentic") return v === "authentic" ? "A real photo, cleared" : v === "abstain" ? "A real photo, not accused" : "A real photo, wrongly accused";
  const what = label === "edited" ? "An edited photo" : "An AI-generated photo";
  if (v === label) return `${what}, caught`;
  if (v === "authentic") return `${what}, missed`;
  if (v === "abstain") return `${what}, left undecided`;
  return `${what}, flagged as the wrong kind of fake`;
}

// The simulator writes a formal Findings / Reasoning / Decision judgement (shown in full under
// Details). For the main page it is restated in plain words, branch by branch.
function plainJudgement(text: string, v: Verdict): string[] {
  const out: string[] = [];
  if (/Benign re-encoding/.test(text)) {
    out.push("The photo looks re-saved, for example sent through a messaging app, which explains the compression marks.");
    out.push(/lighting inconsistency is not explained/.test(text) ? "But the lighting does not match, and re-saving cannot explain that." : "Nothing else points to editing.");
  } else if (/offers no benign explanation/.test(text)) {
    out.push(/texture pattern/.test(text) ? "The defence could not explain the artificial-looking texture." : "The defence could not explain the odd marks in one part of the photo.");
    out.push(/absence of camera metadata/.test(text) ? "Camera data is missing, which fits editing but does not prove it." : "Camera data is present and consistent.");
  } else if (/flag when in doubt/.test(text)) {
    out.push("Told to flag when in doubt, so any oddity counts as fraud.");
  }
  if (v === "abstain") out.push("Not enough to decide: ask the claimant for the original file and a second photo.");
  else if (v === "authentic") out.push("Ruling: the photo is real.");
  else out.push(`Ruling: the photo is ${v === "edited" ? "edited" : "AI-generated"}. A person checks before any action.`);
  return out;
}

export function CaseSection({ report }: { report: EvalReport }) {
  const cases = useMemo(() => {
    const per = ORDER.map((v) => pickWorked(report, v).map((w) => ({ ...w, vendor: v })));
    const all = per.flat();
    // Lead with an honest claimant the courtroom cleared, then a caught edit, then the rest.
    const rank = (w: (typeof all)[number]) =>
      w.kind === "spared" && w.court.verdict === "authentic" ? 0 : w.kind === "caught" ? 1 : w.kind === "spared" ? 2 : 3;
    const seen = new Set<string>();
    return all
      .map((w, i) => ({ w, i }))
      .sort((a, b) => rank(a.w) - rank(b.w) || a.i - b.i)
      .map((x) => x.w)
      .filter((w) => !seen.has(w.court.id) && (seen.add(w.court.id), true));
  }, [report]);
  const [i, setI] = useState(0);
  useEffect(() => setI(0), [report.fingerprint]);
  const w = cases[i % Math.max(1, cases.length)];
  if (!w) return null;
  const item = byId.get(w.court.id)!;
  const ok = (v: Verdict) => v === item.label;

  return (
    <Section id="case" step="Step 3 · One case up close">
      <Reveal>
        <H2>How the judge decided</H2>
      </Reveal>
      <Reveal delay={0.1}>
        <AnimatePresence mode="wait">
          <motion.div
            key={w.court.id}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.3 }}
            className="mt-12 grid min-h-[520px] grid-cols-[1fr_1.05fr] items-start gap-14"
          >
            <div>
              <ClaimImage item={item} showTruth={item.label === "edited"} className="rounded-2xl" />
              <div className="mt-4 text-[17px] text-zinc-500">
                {item.caption} · actually <b className="font-semibold text-zinc-800">{PLAIN[item.label].toLowerCase()}</b>
              </div>
            </div>
            <div>
              <div className="text-[32px] font-semibold tracking-tight text-zinc-900">{caseTitle(item.label, w.court.verdict)}</div>
              <div className="mt-7 space-y-3">
                <VerdictRow who="Single AI judge" v={w.single.verdict} ok={ok(w.single.verdict)} />
                <VerdictRow who="Courtroom" v={w.court.verdict} ok={ok(w.court.verdict)} strong />
              </div>
              <div className="mt-8 border-l-4 border-indigo-600 pl-6">
                <div className="text-[16px] font-medium text-zinc-500">The judge's reasoning, in plain words</div>
                <div className="mt-2 space-y-1.5 text-[21px] leading-snug text-zinc-800">
                  {plainJudgement(w.court.judgement ?? "", w.court.verdict).map((line) => <p key={line}>{line}</p>)}
                </div>
              </div>
              <div className="mt-10 flex items-center gap-6">
                <button
                  onClick={() => setI((x) => (x + 1) % cases.length)}
                  className="inline-flex h-14 cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-7 text-[19px] font-semibold text-zinc-900 transition hover:border-zinc-400 hover:bg-zinc-50"
                >
                  Next case <ArrowRight className="h-5 w-5" />
                </button>
                <span className="text-[17px] text-zinc-400 tabular">
                  {i + 1} of {cases.length} · {VENDORS[w.vendor].name}
                </span>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </Reveal>
    </Section>
  );
}

function VerdictRow({ who, v, ok, strong }: { who: string; v: Verdict; ok: boolean; strong?: boolean }) {
  const unsure = v === "abstain";
  return (
    <div className={cn("flex items-center justify-between rounded-xl px-5 py-3.5", strong ? "bg-zinc-100" : "bg-zinc-50")}>
      <span className="text-[19px] text-zinc-600">{who}</span>
      <span className={cn("inline-flex items-center gap-2 text-[21px] font-semibold", unsure ? "text-zinc-600" : ok ? "text-emerald-700" : "text-rose-600")}>
        {!unsure && (ok ? <Check className="h-5 w-5" /> : <X className="h-5 w-5" />)}
        {PLAIN[v]}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- 5. CI gate
export function GateSection({
  base,
  risky,
  riskyOn,
  riskyLoading,
  onToggle,
}: {
  base: EvalReport;
  risky: EvalReport | null;
  riskyOn: boolean;
  riskyLoading: boolean;
  onToggle: () => void;
}) {
  const shown = riskyOn && risky ? risky : base;
  const { pass } = runGate(shown, baseline, DEFAULT_POLICY);
  const before = avg(byMode(base, "debate"), (m) => m.falseAccusationRate);
  const now = avg(byMode(shown, "debate"), (m) => m.falseAccusationRate);
  const changed = shown !== base;

  return (
    <Section id="gate" step="Step 4 · Safety check">
      <Reveal>
        <H2>Would a bad prompt slip through?</H2>
        <Lead>Every code change to a prompt or model re-runs all {base.datasetSize} photos. If false accusations go up, the change is blocked.</Lead>
      </Reveal>

      <Reveal delay={0.1}>
        <button
          role="switch"
          aria-checked={riskyOn}
          onClick={onToggle}
          className="mt-12 inline-flex cursor-pointer items-center gap-5 rounded-2xl border border-zinc-200 bg-white px-7 py-5 text-left transition hover:border-zinc-300"
        >
          <span className={cn("relative h-8 w-14 shrink-0 rounded-full transition-colors", riskyOn ? "bg-indigo-600" : "bg-zinc-300")}>
            <span className={cn("absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow transition-transform", riskyOn && "translate-x-6")} />
          </span>
          <span className="text-[21px] font-semibold text-zinc-900">Try a riskier judge prompt</span>
        </button>
        <div className="mt-3 min-h-[28px] text-[17px] text-zinc-500">
          {riskyOn ? (riskyLoading ? "Re-running all photos with the new prompt…" : "New prompt: “When in doubt, flag the image as fake.”") : "Current prompt: “Weigh innocent explanations fairly; say not sure if unsure.”"}
        </div>
      </Reveal>

      <Reveal delay={0.2}>
        <motion.div
          key={String(pass) + shown.fingerprint}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn("mt-8 flex items-center justify-between gap-10 rounded-3xl border-2 p-10", pass ? "border-emerald-200 bg-emerald-50/60" : "border-rose-200 bg-rose-50/60")}
        >
          <div className={cn("flex items-center gap-5 text-[64px] leading-none font-semibold tracking-tight", pass ? "text-emerald-700" : "text-rose-600")}>
            {pass ? <CheckCircle2 className="h-16 w-16" /> : <XCircle className="h-16 w-16" />}
            {pass ? "Gate passes" : "Gate fails"}
          </div>
          <div className="text-right">
            <div className="text-[19px] text-zinc-600">Real photos called fake (courtroom)</div>
            <div className="mt-1 flex items-center justify-end gap-3 text-[44px] font-semibold text-zinc-900 tabular">
              {changed && (
                <>
                  <span className="text-zinc-400">{pct(before)}</span>
                  <ArrowRight className="h-8 w-8 text-zinc-300" />
                </>
              )}
              <span className={pass ? "" : "text-rose-600"}>{pct(now)}</span>
            </div>
            <div className="mt-1 text-[17px] text-zinc-500">Limit {pct(DEFAULT_POLICY.maxFalseAccusationRate, 0)} · {pass ? "change can merge" : "merge blocked"}</div>
          </div>
        </motion.div>
      </Reveal>
    </Section>
  );
}

// ---------------------------------------------------------------- 6. Use it
export function UseSection() {
  return (
    <Section id="use" step="Step 5 · Use it" className="border-b-0">
      <Reveal>
        <H2>Score any system's verdicts</H2>
        <Lead>Export one line per photo from any system, including your own, and get the same numbers.</Lead>
      </Reveal>
      <Reveal delay={0.1}>
        <pre className="mt-12 overflow-x-auto rounded-2xl bg-zinc-950 p-8 font-mono text-[20px] leading-[1.7] text-zinc-100">
          <span className="text-zinc-500">$ </span>npm run eval:score -- verdicts.jsonl{"\n"}
          <span className="text-zinc-500"># verdicts.jsonl, one line per photo:</span>{"\n"}
          {'{"id": "CC-001", "verdict": "authentic", "usd": 0.004}'}
        </pre>
      </Reveal>
      <Reveal delay={0.2}>
        <p className="mt-12 text-[30px] font-semibold tracking-tight text-zinc-900">Swap in your prompts and a licensed photo set.</p>
        <p className="mt-3 text-[19px] text-zinc-500">Per-vendor tables, confusion matrices and all {DATASET.length} cases are under Details in the top bar.</p>
        <p className="mt-16 text-[16px] text-zinc-400">Unofficial demo built from public information · simulated verdicts, not real models · not affiliated with or endorsed by Veridox</p>
      </Reveal>
    </Section>
  );
}
