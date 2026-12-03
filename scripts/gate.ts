// npm run eval:gate [-- --judge v2-flag-when-unsure]
// Re-runs the eval with the current prompts/models and fails (exit 1) if false accusations
// rise vs the committed baseline (baseline/results.json) or break the policy in src/harness/gate.ts.
import { existsSync, readFileSync } from "node:fs";
import { DEFAULT_POLICY, runGate } from "../src/harness/gate";
import { DEFAULT_CONFIG, runEval } from "../src/harness/run";
import type { EvalReport, JudgePromptId } from "../src/harness/types";

const args = process.argv.slice(2);
const i = args.indexOf("--judge");
const judgePrompt = (i >= 0 ? args[i + 1] : DEFAULT_CONFIG.judgePrompt) as JudgePromptId;

const baseline: EvalReport | null = existsSync("baseline/results.json")
  ? JSON.parse(readFileSync("baseline/results.json", "utf8"))
  : null;
if (!baseline) console.warn("  no baseline/results.json: only absolute ceilings are checked");

const current = await runEval({ ...DEFAULT_CONFIG, judgePrompt });
const { pass, checks } = runGate(current, baseline, DEFAULT_POLICY);
const fmt = (v: number, f: string) => (f === "pp" ? `${v >= 0 ? "+" : ""}${(v * 100).toFixed(1)}pp` : `${(v * 100).toFixed(1)}%`);
for (const c of checks) {
  console.log(`  ${c.pass ? "PASS" : "FAIL"}  ${c.run.padEnd(18)} ${c.rule.padEnd(40)} ${fmt(c.value, c.format).padStart(8)}  (limit ${fmt(c.limit, c.format)})`);
}
console.log(`\n  gate: ${pass ? "PASSED" : "FAILED"}  (judge prompt ${judgePrompt}, fingerprint ${current.fingerprint})`);
process.exit(pass ? 0 : 1);
