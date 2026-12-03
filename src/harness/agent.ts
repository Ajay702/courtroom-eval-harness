import type { DatasetItem, JudgePromptId, Verdict, VendorId } from "./types";

export type Role = "single" | "prosecution" | "defence" | "judge";

export interface Finding {
  signal: "ela" | "lighting" | "synthetic" | "metadata" | "benign";
  strength: number;
  where: string;
}

export interface TranscriptEntry {
  role: Role;
  verdict: Verdict;
  confidence: number;
  findings: Finding[];
  rationale: string;
}

export interface AgentRequest {
  role: Role;
  item: DatasetItem;
  system: string;
  transcript: TranscriptEntry[];
  judgePrompt: JudgePromptId;
  seed: number;
}

export interface AgentResponse extends TranscriptEntry {
  inputTokens: number;
  outputTokens: number;
}

/** One model endpoint. The offline simulator and the live HTTP adapters both implement this. */
export interface Agent {
  vendor: VendorId;
  model: string;
  complete(req: AgentRequest): Promise<AgentResponse>;
}
