import { motion } from "motion/react";
import { LABELS, VERDICTS, type Label, type Metrics, type Verdict } from "@/harness/types";
import { cn } from "@/lib/utils";

const SHORT: Record<Verdict, string> = { authentic: "Authentic", edited: "Edited", ai_generated: "AI-gen", abstain: "Abstain" };

function tone(label: Label, v: Verdict): string {
  if (v === "abstain") return "amber";
  if (v === label) return "emerald";
  if (label === "authentic") return "rose"; // false accusation
  if (v === "authentic") return "orange"; // missed fraud
  return "zinc"; // wrong manipulation type
}

const FILL: Record<string, string> = {
  emerald: "16,185,129",
  rose: "244,63,94",
  orange: "249,115,22",
  amber: "245,158,11",
  zinc: "113,113,122",
};

export function ConfusionMatrix({ metrics, title }: { metrics: Metrics; title: string }) {
  const m = metrics.confusion.matrix;
  return (
    <div>
      <div className="mb-2 text-[15px] font-medium uppercase tracking-wide text-zinc-500">{title}</div>
      <div className="grid grid-cols-[130px_repeat(4,1fr)] gap-1 text-[15px]">
        <div className="flex items-end pb-1 text-[15px] text-zinc-400">truth ↓ / verdict →</div>
        {VERDICTS.map((v) => (
          <div key={v} className="pb-1 text-center font-medium text-zinc-500">{SHORT[v]}</div>
        ))}
        {LABELS.map((l) => {
          const rowTotal = VERDICTS.reduce((a, v) => a + m[l][v], 0) || 1;
          return [
            <div key={l} className="flex items-center font-medium text-zinc-600">{SHORT[l]}</div>,
            ...VERDICTS.map((v, i) => {
              const c = m[l][v];
              const share = c / rowTotal;
              const t = tone(l, v);
              return (
                <motion.div
                  key={`${l}-${v}`}
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.03 * i, duration: 0.25 }}
                  className={cn("relative flex h-16 flex-col items-center justify-center rounded-lg border tabular", c === 0 ? "border-zinc-100 text-zinc-300" : "border-transparent")}
                  style={c ? { backgroundColor: `rgba(${FILL[t]},${0.08 + share * 0.55})` } : undefined}
                  title={`${c} of ${rowTotal} ${SHORT[l].toLowerCase()} cases called ${SHORT[v].toLowerCase()}`}
                >
                  <span className={cn("text-[18px] font-semibold", c && share > 0.55 ? "text-white" : c ? "text-zinc-800" : "")}>{c}</span>
                  {c > 0 && <span className={cn("text-[15px]", share > 0.55 ? "text-white/80" : "text-zinc-500")}>{Math.round(share * 100)}%</span>}
                  {l === "authentic" && (v === "edited" || v === "ai_generated") && c > 0 && (
                    <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
                  )}
                </motion.div>
              );
            }),
          ];
        })}
      </div>
    </div>
  );
}

export function MatrixLegend() {
  const items: [string, string][] = [
    ["emerald", "Correct"],
    ["rose", "False accusation (real called fake)"],
    ["orange", "Missed fraud"],
    ["amber", "Abstained"],
    ["zinc", "Wrong manipulation type"],
  ];
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-zinc-500">
      {items.map(([c, l]) => (
        <span key={c} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: `rgba(${FILL[c]},0.6)` }} />
          {l}
        </span>
      ))}
    </div>
  );
}
