import { motion } from "motion/react";
import { CheckCircle2, GitPullRequest, XCircle } from "lucide-react";
import { DEFAULT_POLICY, runGate } from "@/harness/gate";
import type { EvalReport } from "@/harness/types";
import { VENDORS } from "@/harness/vendors";
import baselineJson from "../../baseline/results.json";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const baseline = baselineJson as unknown as EvalReport;
const fmt = (v: number, f: string) => (f === "pp" ? `${v >= 0 ? "+" : ""}${(v * 100).toFixed(1)}pp` : `${(v * 100).toFixed(1)}%`);

export function GatePanel({ report }: { report: EvalReport }) {
  const { pass, checks } = runGate(report, baseline, DEFAULT_POLICY);
  const failing = checks.filter((c) => !c.pass);
  const shown = failing.length ? failing : checks.filter((c) => c.rule.startsWith("False"));
  return (
    <Card className={cn("overflow-hidden", !pass && "border-rose-200")}>
      <CardHeader>
        <div>
          <CardTitle className="flex items-center gap-2"><GitPullRequest className="h-4 w-4 text-zinc-400" /> CI gate · <span className="font-mono text-[15px] font-normal text-zinc-500">npm run eval:gate</span></CardTitle>
          <CardDescription>
            Runs on every PR that touches a prompt, model or threshold. Compared with the committed baseline (fingerprint <span className="font-mono">{baseline.fingerprint}</span>).
          </CardDescription>
        </div>
        <motion.div key={String(pass) + report.fingerprint} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
          {pass ? (
            <Badge tone="good" className="px-3 py-1 text-[15px]"><CheckCircle2 className="h-3.5 w-3.5" /> Gate passed</Badge>
          ) : (
            <Badge tone="bad" className="px-3 py-1 text-[15px]"><XCircle className="h-3.5 w-3.5" /> Gate failed · merge blocked</Badge>
          )}
        </motion.div>
      </CardHeader>
      <CardContent>
        <div className="overflow-hidden rounded-xl border border-zinc-100 bg-zinc-950 p-4 font-mono text-[15px] leading-6 text-zinc-300">
          {shown.map((c, i) => (
            <motion.div key={c.run + c.rule} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="flex gap-3 whitespace-nowrap">
              <span className={c.pass ? "text-emerald-400" : "text-rose-400"}>{c.pass ? "PASS" : "FAIL"}</span>
              <span className="w-52 shrink-0 text-zinc-400">{VENDORS[c.run.split("/")[0] as keyof typeof VENDORS].name}/courtroom</span>
              <span className="flex-1">{c.rule}</span>
              <span className={cn("tabular", c.pass ? "text-zinc-200" : "text-rose-300")}>{fmt(c.value, c.format)}</span>
              <span className="text-zinc-500">limit {fmt(c.limit, c.format)}</span>
            </motion.div>
          ))}
          <div className={cn("mt-2 border-t border-zinc-800 pt-2", pass ? "text-emerald-400" : "text-rose-400")}>
            gate: {pass ? "PASSED" : "FAILED"} · {checks.length - failing.length}/{checks.length} checks · exit {pass ? 0 : 1}
          </div>
        </div>
        <p className="mt-3 text-[15px] text-zinc-500">
          Policy: false accusations ≤ {fmt(DEFAULT_POLICY.maxFalseAccusationRate, "pct")} and no more than {fmt(DEFAULT_POLICY.maxFalseAccusationIncrease, "pp")} above baseline; abstention ≤ {fmt(DEFAULT_POLICY.maxAbstentionRate, "pct")}; accuracy may not drop more than {fmt(DEFAULT_POLICY.maxAccuracyDrop, "pp")}.
        </p>
      </CardContent>
    </Card>
  );
}
