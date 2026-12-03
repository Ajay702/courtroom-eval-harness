// npm run eval [-- --judge v2-flag-when-unsure] [--seed 7] [--live] [--write-baseline]
import { mkdirSync, writeFileSync } from "node:fs";
import { DEFAULT_CONFIG, runEval } from "../src/harness/run";
import type { EvalConfig, JudgePromptId } from "../src/harness/types";
import { liveAgentFor } from "./live";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? (args[i + 1] ?? "") : undefined;
};

const config: EvalConfig = {
  ...DEFAULT_CONFIG,
  seed: Number(flag("seed") ?? DEFAULT_CONFIG.seed),
  judgePrompt: (flag("judge") as JudgePromptId) ?? DEFAULT_CONFIG.judgePrompt,
};
const live = args.includes("--live");

const report = await runEval(config, {
  agentFor: live ? liveAgentFor : undefined,
  onProgress: (d, t, l) => process.stdout.write(`\r  ${String(d).padStart(4)}/${t}  ${l.padEnd(20)}`),
  yieldEvery: 30,
});
process.stdout.write("\n\n");

const pct = (x: number) => `${(x * 100).toFixed(1)}%`.padStart(7);
console.log("  run                    acc   false-acc  missed  abstain   $/100");
for (const r of report.runs) {
  const m = r.metrics;
  console.log(
    `  ${`${r.vendor}/${r.mode}`.padEnd(20)} ${pct(m.accuracy)} ${pct(m.falseAccusationRate)}   ${pct(m.missedFraudRate)} ${pct(m.abstentionRate)}  ${("$" + m.usdPer100.toFixed(2)).padStart(7)}`,
  );
}
console.log(`\n  fingerprint ${report.fingerprint}  (seed ${config.seed}, judge ${config.judgePrompt}${live ? ", LIVE" : ", offline sim"})`);

mkdirSync("results", { recursive: true });
writeFileSync("results/latest.json", JSON.stringify(report, null, 2));
console.log("  wrote results/latest.json");
if (args.includes("--write-baseline")) {
  mkdirSync("baseline", { recursive: true });
  const slim = { ...report, runs: report.runs.map(({ results: _r, ...rest }) => ({ ...rest, results: [] })) };
  writeFileSync("baseline/results.json", JSON.stringify(slim, null, 2));
  console.log("  wrote baseline/results.json");
}
