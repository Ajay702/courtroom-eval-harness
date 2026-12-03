import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { byId, COUNTS, DATASET, DATASET_VERSION } from "@/harness/dataset";
import { DEFAULT_POLICY } from "@/harness/gate";
import type { EvalReport, Verdict, VendorId } from "@/harness/types";
import { VENDORS, VENDOR_IDS } from "@/harness/vendors";
import { ConfusionMatrix, MatrixLegend } from "@/components/ConfusionMatrix";
import { ExternalScorer } from "@/components/ExternalScorer";
import { GatePanel } from "@/components/GatePanel";
import { ComparisonTable } from "@/components/Scoreboard";
import { pickWorked, WorkedCase } from "@/components/WorkedCases";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

const SEEDS = [7, 13, 42];
const NAME: Record<Verdict, string> = { authentic: "Real", edited: "Edited", ai_generated: "AI-generated", abstain: "Not sure" };

export function DetailsDrawer({
  open,
  onClose,
  report,
  gateReport,
  seed,
  onSeed,
  running,
}: {
  open: boolean;
  onClose: () => void;
  report: EvalReport | null;
  gateReport: EvalReport | null;
  seed: number;
  onSeed: (s: number) => void;
  running: boolean;
}) {
  const [vendor, setVendor] = useState<VendorId>("openai");
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-40 bg-zinc-900/30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Details"
            className="fixed top-0 right-0 bottom-0 z-50 flex w-[min(1180px,94vw)] flex-col bg-white shadow-2xl"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "tween", duration: 0.3, ease: "easeOut" }}
          >
            <div className="flex items-center justify-between border-b border-zinc-100 px-10 py-6">
              <div>
                <h2 className="text-[32px] font-semibold tracking-tight">Details</h2>
                <p className="text-[16px] text-zinc-500">
                  {report ? <>Run <span className="font-mono">{report.fingerprint}</span> · seed {report.config.seed} · </> : null}
                  dataset {DATASET_VERSION} · simulated verdicts
                </p>
              </div>
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-3 text-[16px] text-zinc-500">
                  Seed
                  <div className="inline-flex rounded-lg bg-zinc-100 p-1">
                    {SEEDS.map((s) => (
                      <button
                        key={s}
                        disabled={running}
                        onClick={() => onSeed(s)}
                        className={cn("cursor-pointer rounded-md px-4 py-1.5 text-[16px] font-medium disabled:cursor-not-allowed", s === seed ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500")}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <button onClick={onClose} aria-label="Close" className="cursor-pointer rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900">
                  <X className="h-7 w-7" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-10 py-8">
              <Tabs defaultValue={report ? "vendors" : "method"}>
                <TabsList className="mb-8 flex-wrap">
                  <TabsTrigger value="vendors">By vendor</TabsTrigger>
                  <TabsTrigger value="matrices">Confusion matrices</TabsTrigger>
                  <TabsTrigger value="worked">Worked cases</TabsTrigger>
                  <TabsTrigger value="cases">All {DATASET.length} cases</TabsTrigger>
                  <TabsTrigger value="gate">Gate checks</TabsTrigger>
                  <TabsTrigger value="score">Score a JSONL file</TabsTrigger>
                  <TabsTrigger value="method">Method</TabsTrigger>
                </TabsList>

                <TabsContent value="vendors">{report ? <ComparisonTable report={report} /> : <NeedRun />}</TabsContent>
                <TabsContent value="matrices">
                  {report ? (
                    <>
                      <VendorPicker vendor={vendor} onChange={setVendor} />
                      <Matrices report={report} vendor={vendor} />
                    </>
                  ) : (
                    <NeedRun />
                  )}
                </TabsContent>
                <TabsContent value="worked">
                  {report ? (
                    <>
                      <VendorPicker vendor={vendor} onChange={setVendor} />
                      <Worked report={report} vendor={vendor} />
                    </>
                  ) : (
                    <NeedRun />
                  )}
                </TabsContent>
                <TabsContent value="cases">
                  {report ? (
                    <>
                      <VendorPicker vendor={vendor} onChange={setVendor} />
                      <AllCases report={report} vendor={vendor} />
                    </>
                  ) : (
                    <NeedRun />
                  )}
                </TabsContent>
                <TabsContent value="gate">{gateReport ? <GatePanel report={gateReport} /> : <NeedRun />}</TabsContent>
                <TabsContent value="score"><ExternalScorer /></TabsContent>
                <TabsContent value="method"><Method /></TabsContent>
              </Tabs>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function NeedRun() {
  return <p className="py-16 text-center text-[19px] text-zinc-500">Run the evaluation on the main page first (Step 1).</p>;
}

function VendorPicker({ vendor, onChange }: { vendor: VendorId; onChange: (v: VendorId) => void }) {
  return (
    <div className="mb-6 flex items-center gap-3 text-[16px] text-zinc-500">
      Vendor
      <div className="inline-flex rounded-lg bg-zinc-100 p-1">
        {VENDOR_IDS.map((v) => (
          <button key={v} onClick={() => onChange(v)} className={cn("cursor-pointer rounded-md px-4 py-1.5 text-[16px] font-medium", v === vendor ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500")}>
            {VENDORS[v].name}
          </button>
        ))}
      </div>
    </div>
  );
}

function Matrices({ report, vendor }: { report: EvalReport; vendor: VendorId }) {
  const s = report.runs.find((r) => r.vendor === vendor && r.mode === "single");
  const d = report.runs.find((r) => r.vendor === vendor && r.mode === "debate");
  return (
    <div>
      <div className="grid gap-10 lg:grid-cols-2">
        {s && <ConfusionMatrix metrics={s.metrics} title={`Single-pass · ${s.model}`} />}
        {d && <ConfusionMatrix metrics={d.metrics} title={`Courtroom · ${d.model}`} />}
      </div>
      <div className="mt-6 border-t border-zinc-100 pt-4"><MatrixLegend /></div>
    </div>
  );
}

function Worked({ report, vendor }: { report: EvalReport; vendor: VendorId }) {
  const worked = useMemo(() => pickWorked(report, vendor), [report, vendor]);
  return <div className="space-y-6">{worked.map((w, i) => <WorkedCase key={`${w.court.id}-${report.fingerprint}`} w={w} index={i} />)}</div>;
}

function AllCases({ report, vendor }: { report: EvalReport; vendor: VendorId }) {
  const s = report.runs.find((r) => r.vendor === vendor && r.mode === "single");
  const d = report.runs.find((r) => r.vendor === vendor && r.mode === "debate");
  if (!s || !d) return null;
  const cell = (v: Verdict, label: string) => (
    <span className={cn("font-medium", v === "abstain" ? "text-zinc-500" : v === label ? "text-emerald-700" : "text-rose-600")}>{NAME[v]}</span>
  );
  return (
    <table className="w-full text-[16px]">
      <thead>
        <tr className="border-b border-zinc-200 text-left text-zinc-500">
          <th className="py-3 pr-4 font-medium">Case</th>
          <th className="py-3 pr-4 font-medium">Photo</th>
          <th className="py-3 pr-4 font-medium">Truth</th>
          <th className="py-3 pr-4 font-medium">Single-pass</th>
          <th className="py-3 font-medium">Courtroom</th>
        </tr>
      </thead>
      <tbody>
        {d.results.map((c, i) => {
          const item = byId.get(c.id)!;
          return (
            <tr key={c.id} className="border-b border-zinc-50">
              <td className="py-2.5 pr-4 font-mono text-zinc-500">{c.id}</td>
              <td className="py-2.5 pr-4 text-zinc-700">{item.caption}</td>
              <td className="py-2.5 pr-4 text-zinc-900">{NAME[c.label]}</td>
              <td className="py-2.5 pr-4">{cell(s.results[i].verdict, c.label)}</td>
              <td className="py-2.5">{cell(c.verdict, c.label)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Method() {
  const P = "mb-5 max-w-[860px] text-[17px] leading-relaxed text-zinc-700";
  const H = "mt-8 mb-3 text-[22px] font-semibold tracking-tight text-zinc-900";
  return (
    <div>
      <h3 className={cn(H, "mt-0")}>Dataset</h3>
      <p className={P}>
        {DATASET.length} labelled cases: {COUNTS.authentic} authentic, {COUNTS.edited} locally edited, {COUNTS.ai_generated} AI-generated (dataset {DATASET_VERSION}, see DATASET.md). The images are procedural stand-ins, not third-party photos.
      </p>
      <h3 className={H}>Two ways of judging</h3>
      <p className={P}>
        <b>Single-pass:</b> one structured call per case, abstaining allowed. <b>Courtroom:</b> prosecution argues the photo is fake, defence argues it is real, then a judge rules with the same JSON schema and writes a judgement. Same prompts and token budget for every vendor.
      </p>
      <h3 className={H}>What is measured</h3>
      <p className={P}>
        <b>False accusations:</b> share of authentic photos called edited or AI-generated. <b>Missed fraud:</b> share of manipulated photos called authentic. <b>Abstention:</b> share of cases with no ruling. <b>$ per 100 verdicts:</b> token cost at the illustrative list prices in src/harness/vendors.ts.
      </p>
      <h3 className={H}>CI gate</h3>
      <p className={P}>
        Every courtroom run must keep false accusations at or below {(DEFAULT_POLICY.maxFalseAccusationRate * 100).toFixed(0)}%, no more than {(DEFAULT_POLICY.maxFalseAccusationIncrease * 100).toFixed(0)} point above the committed baseline, abstention at or below {(DEFAULT_POLICY.maxAbstentionRate * 100).toFixed(0)}%, and accuracy may not drop more than {(DEFAULT_POLICY.maxAccuracyDrop * 100).toFixed(0)} points.
      </p>
      <h3 className={H}>Honest limits</h3>
      <p className={P}>
        Offline numbers come from a seeded simulator, not real models. Each simulated vendor sees the case's evidence through its own noise and bias. That checks the harness, scoring and gate end to end; it says nothing about real Gemini, Claude or GPT accuracy. With 48 authentic cases a 5% false-accusation rate has a ±6-point 95% interval; use 500+ cases before quoting numbers.
      </p>
      <h3 className={H}>Reproduce from the repo</h3>
      <div className="flex flex-wrap gap-3 font-mono text-[16px]">
        {["npm run eval", "npm run eval:gate", "npm run eval:score -- export.jsonl", "npm run eval -- --live"].map((c) => (
          <code key={c} className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-zinc-700">{c}</code>
        ))}
      </div>
    </div>
  );
}
