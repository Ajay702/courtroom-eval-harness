import { useCallback, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Database, FlaskConical, Gavel, Loader2, Play, RotateCcw, Terminal, TriangleAlert } from "lucide-react";
import { COUNTS, DATASET, DATASET_VERSION } from "@/harness/dataset";
import { JUDGES } from "@/harness/prompts";
import { DEFAULT_CONFIG, runEval } from "@/harness/run";
import type { EvalReport, JudgePromptId, VendorId } from "@/harness/types";
import { VENDORS, VENDOR_IDS } from "@/harness/vendors";
import { ClaimImage } from "@/components/ClaimImage";
import { ConfusionMatrix, MatrixLegend } from "@/components/ConfusionMatrix";
import { ExternalScorer } from "@/components/ExternalScorer";
import { GatePanel } from "@/components/GatePanel";
import { ComparisonTable, Headline } from "@/components/Scoreboard";
import { pickWorked, WorkedCase } from "@/components/WorkedCases";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const SEEDS = [7, 13, 42];

function Segmented<T extends string | number>({ value, options, onChange, disabled }: { value: T; options: { v: T; label: string; risky?: boolean }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className="inline-flex rounded-lg bg-zinc-100 p-0.5">
      {options.map((o) => (
        <button
          key={String(o.v)}
          disabled={disabled}
          onClick={() => onChange(o.v)}
          className={cn(
            "cursor-pointer rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors disabled:cursor-not-allowed",
            value === o.v ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-800",
            value === o.v && o.risky && "text-rose-600",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function App() {
  const [seed, setSeed] = useState(DEFAULT_CONFIG.seed);
  const [judge, setJudge] = useState<JudgePromptId>(DEFAULT_CONFIG.judgePrompt);
  const [report, setReport] = useState<EvalReport | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number; label: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vendor, setVendor] = useState<VendorId>("openai");
  const runId = useRef(0);

  const start = useCallback(async (s: number, j: JudgePromptId) => {
    const id = ++runId.current;
    setError(null);
    setProgress({ done: 0, total: 1, label: "starting" });
    try {
      const r = await runEval({ ...DEFAULT_CONFIG, seed: s, judgePrompt: j }, {
        yieldEvery: 12,
        onProgress: (done, total, label) => {
          if (id === runId.current) setProgress({ done, total, label });
        },
      });
      // a short settle so the progress is visible even on fast machines
      await new Promise((res) => setTimeout(res, 250));
      if (id === runId.current) setReport(r);
    } catch (e) {
      if (id === runId.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (id === runId.current) setProgress(null);
    }
  }, []);

  const change = (s: number, j: JudgePromptId) => {
    setSeed(s);
    setJudge(j);
    if (report) void start(s, j);
  };

  const worked = useMemo(() => (report ? pickWorked(report, vendor) : []), [report, vendor]);
  const running = progress !== null;

  return (
    <TooltipProvider>
      <div className="min-h-screen">
        <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-white/80 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm"><Gavel className="h-4 w-4" /></div>
              <span className="text-[15px] font-semibold tracking-tight">Courtroom Eval</span>
              <span className="hidden text-[13px] text-zinc-400 sm:inline">· independent harness for the AI Courtroom pattern</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone="neutral"><Database className="h-3 w-3" /> {DATASET.length} cases · {DATASET_VERSION}</Badge>
              <Badge tone="brand"><FlaskConical className="h-3 w-3" /> Offline simulator · no keys</Badge>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
          <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">How often is the AI judge wrong?</h1>
              <p className="mt-2 text-[15px] leading-relaxed text-zinc-500">
                Single-pass classification vs a prosecution → defence → judge debate, on Google, Anthropic and OpenAI model classes.
                Scored on accuracy, <span className="font-medium text-zinc-700">false accusations</span> (a real photo called fake), abstentions and $ per 100 verdicts, with a CI gate so a prompt change can't quietly make it worse.
              </p>
            </div>
            <Card className="flex flex-wrap items-center gap-3 p-3">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-medium text-zinc-400">Seed</span>
                <Segmented value={seed} disabled={running} onChange={(s) => change(s, judge)} options={SEEDS.map((s) => ({ v: s, label: String(s) }))} />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-medium text-zinc-400">Judge prompt</span>
                <Segmented
                  value={judge}
                  disabled={running}
                  onChange={(j) => change(seed, j)}
                  options={[{ v: "v1-balanced", label: "v1 balanced" }, { v: "v2-flag-when-unsure", label: "v2 flag-when-unsure", risky: true }]}
                />
              </div>
              <Button onClick={() => start(seed, judge)} disabled={running}>
                {running ? <Loader2 className="h-4 w-4 animate-spin" /> : report ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {running ? "Running…" : report ? "Re-run" : "Run evaluation"}
              </Button>
            </Card>
          </section>

          <AnimatePresence>
            {running && progress && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
                <Card className="p-4">
                  <div className="mb-2 flex items-center justify-between text-[13px]">
                    <span className="flex items-center gap-2 font-medium text-zinc-700"><Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" /> Running {progress.label}</span>
                    <span className="tabular text-zinc-400">{progress.done} / {progress.total} verdicts</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100">
                    <motion.div className="h-full rounded-full bg-indigo-500" animate={{ width: `${(progress.done / progress.total) * 100}%` }} transition={{ ease: "linear", duration: 0.1 }} />
                  </div>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          {error && (
            <Card className="flex items-start gap-3 border-rose-200 bg-rose-50 p-4 text-[13px] text-rose-700">
              <TriangleAlert className="mt-0.5 h-4 w-4" />
              <div><b>Run failed.</b> {error} <button className="ml-2 underline" onClick={() => start(seed, judge)}>Retry</button></div>
            </Card>
          )}

          {!report && !running && <EmptyState onRun={() => start(seed, judge)} />}

          {report && (
            <motion.div key={report.fingerprint} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }} className={cn("space-y-6 transition-opacity", running && "opacity-50")}>
              {report.config.judgePrompt !== "v1-balanced" && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
                  <TriangleAlert className="h-4 w-4" /> Simulating a prompt change: the judge is now told "{JUDGES[report.config.judgePrompt].label}". Watch false accusations and the CI gate.
                </div>
              )}
              <Headline report={report} />

              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Per vendor, per pipeline</CardTitle>
                    <CardDescription>Same 120 cases, same prompts and token budget for every vendor. Courtroom rows are shaded.</CardDescription>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-400">run {report.fingerprint} · seed {report.config.seed}</span>
                </CardHeader>
                <CardContent><ComparisonTable report={report} /></CardContent>
              </Card>

              <Tabs value={vendor} onValueChange={(v) => setVendor(v as VendorId)}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold tracking-tight">Confusion matrices and worked cases</h2>
                  <TabsList>
                    {VENDOR_IDS.map((v) => <TabsTrigger key={v} value={v}>{VENDORS[v].name}</TabsTrigger>)}
                  </TabsList>
                </div>
                {VENDOR_IDS.map((v) => {
                  const s = report.runs.find((r) => r.vendor === v && r.mode === "single");
                  const d = report.runs.find((r) => r.vendor === v && r.mode === "debate");
                  return (
                    <TabsContent key={v} value={v} className="space-y-4">
                      <Card>
                        <CardContent className="pt-5">
                          <div className="grid gap-8 lg:grid-cols-2">
                            {s && <ConfusionMatrix metrics={s.metrics} title={`Single-pass · ${s.model}`} />}
                            {d && <ConfusionMatrix metrics={d.metrics} title={`Courtroom (prosecution / defence / judge) · ${d.model}`} />}
                          </div>
                          <div className="mt-4 border-t border-zinc-100 pt-3"><MatrixLegend /></div>
                        </CardContent>
                      </Card>
                      <div className="space-y-4">
                        {worked.map((w, i) => <WorkedCase key={`${w.court.id}-${report.fingerprint}`} w={w} index={i} />)}
                      </div>
                    </TabsContent>
                  );
                })}
              </Tabs>

              <GatePanel report={report} />
              <ExternalScorer />
            </motion.div>
          )}

          <Card className="p-5">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-start gap-3">
                <Terminal className="mt-0.5 h-4 w-4 text-zinc-400" />
                <div className="text-[13px] text-zinc-600">
                  <div className="font-medium text-zinc-800">Reproduce from the repo</div>
                  The CLI runs the same code as this page and prints the same fingerprint for the same seed.
                </div>
              </div>
              <div className="flex flex-wrap gap-2 font-mono text-[12px]">
                {["npm run eval", "npm run eval:gate", "npm run eval:score -- export.jsonl", "npm run eval -- --live"].map((c) => (
                  <code key={c} className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-zinc-700">{c}</code>
                ))}
              </div>
            </div>
          </Card>
          <p className="pb-6 text-center text-[12px] text-zinc-400">
            Unofficial demo built from public information. Not affiliated with or endorsed by Veridox. Offline numbers come from a seeded simulator, not from real vendor models.
          </p>
        </main>
      </div>
    </TooltipProvider>
  );
}

function EmptyState({ onRun }: { onRun: () => void }) {
  const preview = [0, 1, 50, 52, 90, 92, 3, 55, 95, 10].map((i) => DATASET[i]).filter(Boolean);
  const NAME = { authentic: "Authentic", edited: "Edited", ai_generated: "AI-generated" } as const;
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="overflow-hidden">
        <div className="grid lg:grid-cols-[1fr_1.3fr]">
          <div className="flex flex-col justify-center p-8">
            <Badge tone="neutral" className="w-fit">No run yet</Badge>
            <h2 className="mt-3 text-xl font-semibold tracking-tight">Benchmark the courtroom before a claimant's lawyer does</h2>
            <ol className="mt-4 space-y-2.5 text-[13px] text-zinc-600">
              <li><b className="text-zinc-800">1.</b> {COUNTS.authentic} authentic, {COUNTS.edited} locally edited and {COUNTS.ai_generated} AI-generated claim photos, each with a label and licence note.</li>
              <li><b className="text-zinc-800">2.</b> Each case judged twice per vendor: one structured call, then prosecution → defence → judge with a written judgement.</li>
              <li><b className="text-zinc-800">3.</b> Scored into confusion matrices, false-accusation and abstention rates and $ per 100 verdicts, then checked by the CI gate.</li>
            </ol>
            <Button className="mt-6 w-fit" onClick={onRun}><Play className="h-4 w-4" /> Run evaluation · 720 verdicts</Button>
          </div>
          <div className="grid grid-cols-5 content-center gap-2 bg-zinc-50 p-5">
            {preview.map((d) => (
              <div key={d.id} className="space-y-1">
                <ClaimImage item={d} className="rounded-lg" />
                <div className="flex justify-between text-[10px] text-zinc-400"><span className="font-mono">{d.id}</span><span>{NAME[d.label]}</span></div>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
