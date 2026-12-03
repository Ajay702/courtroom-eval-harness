// Core types for the courtroom eval harness. Pure TypeScript, no Node or DOM APIs,
// so the exact same code runs in the CLI (`npm run eval`) and in the dashboard.

export type Label = "authentic" | "edited" | "ai_generated";
export type Verdict = Label | "abstain";
export const LABELS: Label[] = ["authentic", "edited", "ai_generated"];
export const VERDICTS: Verdict[] = ["authentic", "edited", "ai_generated", "abstain"];

export type Scene = "bumper" | "windscreen" | "ceiling" | "phone" | "door" | "laptop";

/** Measurable evidence an image carries, each in [0, 1]. Used by the offline simulator. */
export interface Signals {
  /** Localised error-level / recompression anomaly (splices, pasted patches). */
  ela: number;
  /** Shadow / lighting direction inconsistency inside the frame. */
  lighting: number;
  /** Generator texture artefacts (over-smooth gradients, garbled glyphs). */
  synthetic: number;
  /** Benign degradation that mimics tampering: re-saved via messaging apps, low light, heavy denoise. */
  benignNoise: number;
}

export interface DatasetItem {
  id: string;
  label: Label;
  scene: Scene;
  caption: string;
  /** Where the image came from and under what licence (see DATASET.md). */
  provenance: string;
  licence: string;
  /** What was changed, for edited / generated items. */
  manipulation?: string;
  exifIntact: boolean;
  signals: Signals;
  /** Normalised box of the edited region (for edited items), used for the overlay. */
  region?: { x: number; y: number; w: number; h: number };
  seed: number;
}

export type Mode = "single" | "debate";
export type VendorId = "google" | "anthropic" | "openai";

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  usd: number;
  calls: number;
}

export interface Argument {
  role: "prosecution" | "defence";
  text: string;
  confidence: number;
}

export interface CaseResult {
  id: string;
  label: Label;
  verdict: Verdict;
  confidence: number;
  rationale: string;
  /** Debate only. */
  arguments?: Argument[];
  judgement?: string;
  usage: Usage;
}

export interface Confusion {
  /** matrix[trueLabel][predictedVerdict] = count */
  matrix: Record<Label, Record<Verdict, number>>;
}

export interface Metrics {
  n: number;
  answered: number;
  accuracy: number; // correct / all cases (abstain counts as not correct)
  answeredAccuracy: number; // correct / answered
  falseAccusationRate: number; // authentic called edited or AI / authentic total
  missedFraudRate: number; // manipulated called authentic / manipulated total
  abstentionRate: number;
  usdPer100: number;
  tokensPerVerdict: number;
  confusion: Confusion;
}

export interface RunKey {
  vendor: VendorId;
  mode: Mode;
}

export interface Run extends RunKey {
  model: string;
  results: CaseResult[];
  metrics: Metrics;
}

export interface EvalConfig {
  seed: number;
  vendors: VendorId[];
  modes: Mode[];
  judgePrompt: JudgePromptId;
}

export type JudgePromptId = "v1-balanced" | "v2-flag-when-unsure";

export interface EvalReport {
  version: 1;
  createdAt: string;
  config: EvalConfig;
  datasetSize: number;
  fingerprint: string;
  runs: Run[];
}
