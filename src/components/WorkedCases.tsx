import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Gavel, Scale, Shield, Swords } from "lucide-react";
import { byId } from "@/harness/dataset";
import type { CaseResult, EvalReport, Verdict, VendorId } from "@/harness/types";
import { ClaimImage } from "@/components/ClaimImage";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { cn, money } from "@/lib/utils";

const NAME: Record<Verdict, string> = { authentic: "Authentic", edited: "Edited", ai_generated: "AI-generated", abstain: "Abstained" };

interface Worked {
  kind: "caught" | "missed" | "spared";
  title: string;
  single: CaseResult;
  court: CaseResult;
}

export function pickWorked(report: EvalReport, vendor: VendorId): Worked[] {
  const s = report.runs.find((r) => r.vendor === vendor && r.mode === "single");
  const d = report.runs.find((r) => r.vendor === vendor && r.mode === "debate");
  if (!s || !d) return [];
  const pairs = d.results.map((c, i) => ({ court: c, single: s.results[i] }));
  const out: Worked[] = [];
  const caught =
    pairs.find((p) => p.court.label === "edited" && p.court.verdict === "edited" && p.single.verdict !== "edited") ??
    pairs.find((p) => p.court.label === "edited" && p.court.verdict === "edited");
  if (caught) out.push({ kind: "caught", title: "Debate caught an edit", ...caught });
  const missed =
    pairs.find((p) => p.court.label === "edited" && p.court.verdict === "authentic" && p.single.verdict === "edited") ??
    pairs.find((p) => p.court.label !== "authentic" && p.court.verdict === "authentic");
  if (missed) out.push({ kind: "missed", title: "Debate missed an edit", ...missed });
  const spared =
    pairs.find((p) => p.court.label === "authentic" && p.court.verdict !== "edited" && p.court.verdict !== "ai_generated" && (p.single.verdict === "edited" || p.single.verdict === "ai_generated")) ??
    pairs.find((p) => p.court.label === "authentic" && p.court.verdict === "abstain");
  if (spared) out.push({ kind: "spared", title: "Honest claimant spared", ...spared });
  return out;
}

function VerdictPill({ v, label }: { v: Verdict; label: string }) {
  const correct = v === label;
  const tone = v === "abstain" ? "warn" : correct ? "good" : "bad";
  return <Badge tone={tone}>{NAME[v]}</Badge>;
}

const KIND_STYLE = {
  caught: "bg-emerald-500",
  missed: "bg-orange-500",
  spared: "bg-indigo-500",
};

export function WorkedCase({ w, index }: { w: Worked; index: number }) {
  const item = byId.get(w.court.id)!;
  const [truth, setTruth] = useState(false);
  const [open, setOpen] = useState(false);
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.08 }}>
      <Card className="overflow-hidden">
        <div className="grid gap-0 md:grid-cols-[300px_1fr]">
          <div className="border-b border-zinc-100 bg-zinc-50/60 p-4 md:border-r md:border-b-0">
            <div className="mb-3 flex items-center gap-2">
              <span className={cn("h-2 w-2 rounded-full", KIND_STYLE[w.kind])} />
              <span className="text-[13px] font-semibold text-zinc-800">{w.title}</span>
            </div>
            <ClaimImage item={item} showTruth={truth} />
            <div className="mt-3 space-y-1.5 text-[12px] text-zinc-600">
              <div className="flex justify-between"><span className="font-mono text-zinc-400">{item.id}</span><span>Ground truth: <b className="text-zinc-800">{NAME[item.label]}</b></span></div>
              <div className="text-zinc-500">{item.caption}</div>
              {item.manipulation && <div className="text-zinc-500"><span className="text-zinc-400">{item.label === "authentic" ? "History: " : "Manipulation: "}</span>{item.manipulation}</div>}
            </div>
            {item.region && (
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-[12px] text-zinc-600">
                <Switch checked={truth} onCheckedChange={setTruth} /> Show edited region
              </label>
            )}
          </div>
          <div className="p-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-zinc-100 p-3">
                <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-400">Single-pass</div>
                <VerdictPill v={w.single.verdict} label={item.label} />
                <p className="mt-2 text-[12px] leading-relaxed text-zinc-500">{w.single.rationale}</p>
              </div>
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3">
                <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-indigo-500">Courtroom</div>
                <VerdictPill v={w.court.verdict} label={item.label} />
                <p className="mt-2 text-[12px] text-zinc-500">{w.court.usage.calls} calls · {(w.court.usage.inputTokens + w.court.usage.outputTokens).toLocaleString()} tokens · {money(w.court.usage.usd * 100)} per 100</p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-zinc-200 bg-white">
              <div className="flex items-center gap-2 border-b border-zinc-100 px-4 py-2.5 text-[12px] font-semibold text-zinc-700">
                <Gavel className="h-3.5 w-3.5 text-zinc-400" /> Written judgement
              </div>
              <div className="space-y-2.5 px-4 py-3 text-[13px] leading-relaxed text-zinc-700">
                {(w.court.judgement ?? "").split("\n\n").map((p, i) => {
                  const [head, ...rest] = p.split(". ");
                  return <p key={i}><b className="font-semibold text-zinc-900">{head}.</b> {rest.join(". ")}</p>;
                })}
              </div>
            </div>

            <button onClick={() => setOpen((o) => !o)} className="mt-3 inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-medium text-zinc-500 hover:text-zinc-800">
              <Swords className="h-3.5 w-3.5" /> {open ? "Hide" : "Show"} prosecution and defence arguments
              <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
            </button>
            <AnimatePresence initial={false}>
              {open && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    {w.court.arguments?.map((a) => (
                      <div key={a.role} className={cn("rounded-xl border p-3 text-[12px] leading-relaxed", a.role === "prosecution" ? "border-rose-100 bg-rose-50/40" : "border-sky-100 bg-sky-50/40")}>
                        <div className="mb-1 flex items-center gap-1.5 font-semibold capitalize text-zinc-700">
                          {a.role === "prosecution" ? <Scale className="h-3.5 w-3.5 text-rose-500" /> : <Shield className="h-3.5 w-3.5 text-sky-500" />}
                          {a.role} <span className="font-normal text-zinc-400">· confidence {Math.round(a.confidence * 100)}%</span>
                        </div>
                        <p className="text-zinc-600">{a.text}</p>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
