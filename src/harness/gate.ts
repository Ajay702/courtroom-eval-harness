import type { EvalReport, Run } from "./types";

// CI gate: a prompt or model change must not quietly raise false accusations.
export interface GatePolicy {
  /** Hard ceiling on false-accusation rate for any debate run. */
  maxFalseAccusationRate: number;
  /** Max allowed increase vs the committed baseline, in absolute rate (0.01 = 1 point). */
  maxFalseAccusationIncrease: number;
  /** Abstaining on everything would be "safe", so cap it. */
  maxAbstentionRate: number;
  /** Accuracy may not drop more than this vs baseline. */
  maxAccuracyDrop: number;
}

export const DEFAULT_POLICY: GatePolicy = {
  maxFalseAccusationRate: 0.05,
  maxFalseAccusationIncrease: 0.01,
  maxAbstentionRate: 0.25,
  maxAccuracyDrop: 0.03,
};

export interface GateCheck {
  run: string;
  rule: string;
  value: number;
  limit: number;
  pass: boolean;
  format: "pct" | "pp";
}

const key = (r: Run) => `${r.vendor}/${r.mode}`;

export function runGate(current: EvalReport, baseline: EvalReport | null, policy: GatePolicy = DEFAULT_POLICY): { pass: boolean; checks: GateCheck[] } {
  const checks: GateCheck[] = [];
  const base = new Map((baseline?.runs ?? []).map((r) => [key(r), r]));
  for (const r of current.runs.filter((r) => r.mode === "debate")) {
    const m = r.metrics;
    checks.push({ run: key(r), rule: "False accusations ≤ ceiling", value: m.falseAccusationRate, limit: policy.maxFalseAccusationRate, pass: m.falseAccusationRate <= policy.maxFalseAccusationRate, format: "pct" });
    checks.push({ run: key(r), rule: "Abstention ≤ cap", value: m.abstentionRate, limit: policy.maxAbstentionRate, pass: m.abstentionRate <= policy.maxAbstentionRate, format: "pct" });
    const b = base.get(key(r));
    if (b) {
      const inc = m.falseAccusationRate - b.metrics.falseAccusationRate;
      checks.push({ run: key(r), rule: "False-accusation increase vs baseline", value: inc, limit: policy.maxFalseAccusationIncrease, pass: inc <= policy.maxFalseAccusationIncrease + 1e-9, format: "pp" });
      const drop = b.metrics.accuracy - m.accuracy;
      checks.push({ run: key(r), rule: "Accuracy drop vs baseline", value: drop, limit: policy.maxAccuracyDrop, pass: drop <= policy.maxAccuracyDrop + 1e-9, format: "pp" });
    }
  }
  return { pass: checks.every((c) => c.pass), checks };
}
