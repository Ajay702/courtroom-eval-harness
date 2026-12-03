import type { Agent } from "./agent";
import { DATASET, DATASET_VERSION } from "./dataset";
import { debate, singlePass } from "./pipelines";
import { JUDGES, PROSECUTION, DEFENCE, SINGLE_PASS } from "./prompts";
import { fingerprint } from "./rng";
import { score } from "./score";
import { SimAgent } from "./sim";
import type { CaseResult, DatasetItem, EvalConfig, EvalReport, Run, VendorId } from "./types";

export const DEFAULT_CONFIG: EvalConfig = {
  seed: 7,
  vendors: ["google", "anthropic", "openai"],
  modes: ["single", "debate"],
  judgePrompt: "v1-balanced",
};

export interface RunOptions {
  dataset?: DatasetItem[];
  agentFor?: (vendor: VendorId) => Agent;
  onProgress?: (done: number, total: number, label: string) => void;
  /** Yield to the event loop every N cases (keeps the browser responsive). */
  yieldEvery?: number;
}

export async function runEval(config: EvalConfig, opts: RunOptions = {}): Promise<EvalReport> {
  const dataset = opts.dataset ?? DATASET;
  const agentFor = opts.agentFor ?? ((v: VendorId) => new SimAgent(v));
  const total = config.vendors.length * config.modes.length * dataset.length;
  let done = 0;
  const runs: Run[] = [];
  for (const vendor of config.vendors) {
    const agent = agentFor(vendor);
    for (const mode of config.modes) {
      const results: CaseResult[] = [];
      for (const item of dataset) {
        const fn = mode === "single" ? singlePass : debate;
        results.push(await fn(agent, item, config.seed, config.judgePrompt));
        done++;
        if (opts.onProgress && (done % (opts.yieldEvery ?? 1) === 0 || done === total)) {
          opts.onProgress(done, total, `${vendor} · ${mode}`);
          await new Promise((r) => setTimeout(r, 0));
        }
      }
      runs.push({ vendor, mode, model: agent.model, results, metrics: score(results) });
    }
  }
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    config,
    datasetSize: dataset.length,
    fingerprint: fingerprint({
      config,
      dataset: DATASET_VERSION,
      prompts: [SINGLE_PASS, PROSECUTION, DEFENCE, JUDGES[config.judgePrompt].text],
      verdicts: runs.map((r) => r.results.map((x) => x.verdict).join("")),
    }),
    runs,
  };
}
