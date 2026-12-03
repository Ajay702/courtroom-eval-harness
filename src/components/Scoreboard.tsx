import { motion } from "motion/react";
import { ArrowRight, CircleDollarSign, HelpCircle, ShieldAlert, Target } from "lucide-react";
import type { EvalReport, Metrics, Run } from "@/harness/types";
import { VENDORS } from "@/harness/vendors";
import { Card } from "@/components/ui/card";
import { Tip } from "@/components/ui/tooltip";
import { cn, money, pct } from "@/lib/utils";

const avg = (runs: Run[], f: (m: Metrics) => number) => runs.reduce((a, r) => a + f(r.metrics), 0) / (runs.length || 1);

export function Headline({ report }: { report: EvalReport }) {
  const single = report.runs.filter((r) => r.mode === "single");
  const debate = report.runs.filter((r) => r.mode === "debate");
  const cards = [
    { icon: ShieldAlert, label: "False accusations", help: "Share of authentic photos the system called edited or AI-generated. The number an honest claimant's lawyer will ask about.", a: avg(single, (m) => m.falseAccusationRate), b: avg(debate, (m) => m.falseAccusationRate), fmt: pct, lowerIsBetter: true },
    { icon: HelpCircle, label: "Abstention", help: "Share of cases where the system declined to rule. Safe, but each one goes back to a human.", a: avg(single, (m) => m.abstentionRate), b: avg(debate, (m) => m.abstentionRate), fmt: pct, lowerIsBetter: true },
    { icon: Target, label: "Accuracy", help: "Correct verdicts over all cases. Abstentions count as not correct.", a: avg(single, (m) => m.accuracy), b: avg(debate, (m) => m.accuracy), fmt: pct, lowerIsBetter: false },
    { icon: CircleDollarSign, label: "$ per 100 verdicts", help: "Token cost at the list prices in src/harness/vendors.ts. Debate makes 3 calls per case.", a: avg(single, (m) => m.usdPer100), b: avg(debate, (m) => m.usdPer100), fmt: money, lowerIsBetter: true },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((c, i) => {
        const better = c.lowerIsBetter ? c.b < c.a : c.b > c.a;
        const delta = c.a ? (c.b - c.a) / c.a : 0;
        return (
          <motion.div key={c.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <Tip content={c.help}>
                  <span className="inline-flex cursor-help items-center gap-1.5 text-[13px] font-medium text-zinc-500">
                    <c.icon className="h-4 w-4 text-zinc-400" /> {c.label}
                  </span>
                </Tip>
                <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold tabular", better ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>
                  {delta >= 0 ? "+" : ""}{(delta * 100).toFixed(0)}%
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-2 tabular">
                <span className="text-[15px] text-zinc-400 line-through decoration-zinc-300">{c.fmt(c.a)}</span>
                <ArrowRight className="h-3.5 w-3.5 self-center text-zinc-300" />
                <span className="text-2xl font-semibold tracking-tight text-zinc-900">{c.fmt(c.b)}</span>
              </div>
              <div className="mt-1 text-[11px] text-zinc-400">single-pass → courtroom, mean of {report.config.vendors.length} vendors</div>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
}

function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
      <motion.div className={cn("h-full rounded-full", color)} initial={{ width: 0 }} animate={{ width: `${Math.min(100, (value / max) * 100)}%` }} transition={{ duration: 0.6, ease: "easeOut" }} />
    </div>
  );
}

export function ComparisonTable({ report }: { report: EvalReport }) {
  const maxFa = Math.max(0.05, ...report.runs.map((r) => r.metrics.falseAccusationRate));
  const maxCost = Math.max(...report.runs.map((r) => r.metrics.usdPer100));
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="border-b border-zinc-100 text-left text-[11px] font-medium uppercase tracking-wide text-zinc-400">
            <th className="py-2 pr-4 font-medium">Vendor · pipeline</th>
            <th className="py-2 pr-4 font-medium">Accuracy</th>
            <th className="w-[22%] py-2 pr-4 font-medium">False accusations</th>
            <th className="py-2 pr-4 font-medium">Missed fraud</th>
            <th className="py-2 pr-4 font-medium">Abstain</th>
            <th className="w-[18%] py-2 pr-4 font-medium">$ / 100 verdicts</th>
            <th className="py-2 font-medium">Tokens / verdict</th>
          </tr>
        </thead>
        <tbody>
          {report.runs.map((r) => {
            const m = r.metrics;
            return (
              <tr key={`${r.vendor}-${r.mode}`} className={cn("border-b border-zinc-50 last:border-0", r.mode === "debate" && "bg-indigo-50/30")}>
                <td className="py-2.5 pr-4">
                  <div className="font-medium text-zinc-800">{VENDORS[r.vendor].name} <span className="font-normal text-zinc-400">· {r.mode === "single" ? "single-pass" : "courtroom"}</span></div>
                  <div className="font-mono text-[11px] text-zinc-400">{r.model}</div>
                </td>
                <td className="py-2.5 pr-4 tabular">{pct(m.accuracy)}</td>
                <td className="py-2.5 pr-4">
                  <div className="flex items-center gap-2 tabular">
                    <span className={cn("w-12 font-semibold", m.falseAccusationRate > 0.1 ? "text-rose-600" : "text-zinc-800")}>{pct(m.falseAccusationRate)}</span>
                    <Bar value={m.falseAccusationRate} max={maxFa} color="bg-rose-400" />
                  </div>
                </td>
                <td className="py-2.5 pr-4 tabular">{pct(m.missedFraudRate)}</td>
                <td className="py-2.5 pr-4 tabular">{pct(m.abstentionRate)}</td>
                <td className="py-2.5 pr-4">
                  <div className="flex items-center gap-2 tabular">
                    <span className="w-12">{money(m.usdPer100)}</span>
                    <Bar value={m.usdPer100} max={maxCost} color="bg-indigo-400" />
                  </div>
                </td>
                <td className="py-2.5 tabular text-zinc-500">{Math.round(m.tokensPerVerdict).toLocaleString()}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
