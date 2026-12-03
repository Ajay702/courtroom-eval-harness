import { useCallback, useRef, useState } from "react";
import { Gavel } from "lucide-react";
import { DATASET } from "@/harness/dataset";
import { DEFAULT_CONFIG, runEval } from "@/harness/run";
import type { EvalReport, JudgePromptId } from "@/harness/types";
import { DetailsDrawer } from "@/components/DetailsDrawer";
import { CaseSection, GateSection, QuestionSection, ResultSection, RunSection, UseSection } from "@/components/story/sections";
import { TooltipProvider } from "@/components/ui/tooltip";

const RISKY: JudgePromptId = "v2-flag-when-unsure";
const MIN_RUN_MS = 2400;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

export default function App() {
  const [seed, setSeed] = useState(DEFAULT_CONFIG.seed);
  const [report, setReport] = useState<EvalReport | null>(null);
  const [risky, setRisky] = useState<EvalReport | null>(null);
  const [riskyOn, setRiskyOn] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const runId = useRef(0);

  // Same harness code as `npm run eval`: the balanced judge is the main run, the risky judge
  // prompt is computed right after in the background so the gate toggle is instant.
  const start = useCallback(async (s: number) => {
    const id = ++runId.current;
    setError(null);
    setRisky(null);
    // The simulator finishes in well under a second; pace the visible progress over a couple of
    // seconds so a viewer can follow it. The numbers are the same either way.
    const total = DEFAULT_CONFIG.vendors.length * DEFAULT_CONFIG.modes.length * DATASET.length;
    const actual = { done: 0, total };
    const t0 = performance.now();
    const tick = () => {
      const f = Math.min(actual.done / actual.total, (performance.now() - t0) / MIN_RUN_MS);
      if (id === runId.current) setProgress({ done: Math.round(f * actual.total), total: actual.total });
    };
    setProgress({ done: 0, total });
    const iv = setInterval(tick, 40);
    try {
      const r = await runEval({ ...DEFAULT_CONFIG, seed: s }, {
        yieldEvery: 12,
        onProgress: (done, t) => {
          actual.done = done;
          actual.total = t;
        },
      });
      while (performance.now() - t0 < MIN_RUN_MS) await sleep(40);
      tick();
      clearInterval(iv);
      await sleep(350);
      if (id !== runId.current) return;
      setReport(r);
      setProgress(null);
      await sleep(600);
      const rr = await runEval({ ...DEFAULT_CONFIG, seed: s, judgePrompt: RISKY }, { yieldEvery: 24, onProgress: () => {} });
      if (id === runId.current) setRisky(rr);
    } catch (e) {
      clearInterval(iv);
      if (id === runId.current) {
        setError(e instanceof Error ? e.message : String(e));
        setProgress(null);
      }
    }
  }, []);

  const running = progress !== null;
  const gateReport = report ? (riskyOn && risky ? risky : report) : null;

  return (
    <TooltipProvider>
      <header className="sticky top-0 z-30 border-b border-zinc-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1100px] items-center justify-between px-8">
          <a href="#question" className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white"><Gavel className="h-[18px] w-[18px]" /></span>
            <span className="text-[19px] font-semibold tracking-tight">Courtroom Eval</span>
          </a>
          <button onClick={() => setDetailsOpen(true)} className="cursor-pointer rounded-lg border border-zinc-200 px-5 py-2 text-[17px] font-medium text-zinc-700 transition hover:bg-zinc-50">
            Details
          </button>
        </div>
      </header>

      <main>
        <QuestionSection onStart={() => scrollTo("run")} />
        <RunSection running={running} progress={progress} report={report} error={error} onRun={() => start(seed)} onSeeResult={() => scrollTo("result")} />
        {report && (
          <>
            <ResultSection key={`r-${report.fingerprint}`} report={report} />
            <CaseSection report={report} />
            <GateSection base={report} risky={risky} riskyOn={riskyOn} riskyLoading={riskyOn && !risky} onToggle={() => setRiskyOn((x) => !x)} />
          </>
        )}
        <UseSection />
      </main>

      <DetailsDrawer
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        report={report}
        gateReport={gateReport}
        seed={seed}
        running={running}
        onSeed={(s) => {
          setSeed(s);
          if (report) void start(s);
        }}
      />
    </TooltipProvider>
  );
}
