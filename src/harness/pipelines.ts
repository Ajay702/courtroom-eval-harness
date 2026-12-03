import type { Agent, AgentResponse, TranscriptEntry } from "./agent";
import { DEFENCE, JUDGES, PROSECUTION, SINGLE_PASS } from "./prompts";
import { usd } from "./vendors";
import type { CaseResult, DatasetItem, JudgePromptId, Usage } from "./types";

function addUsage(agent: Agent, rs: AgentResponse[]): Usage {
  const inputTokens = rs.reduce((a, r) => a + r.inputTokens, 0);
  const outputTokens = rs.reduce((a, r) => a + r.outputTokens, 0);
  return { inputTokens, outputTokens, usd: usd(agent.vendor, inputTokens, outputTokens), calls: rs.length };
}

const strip = ({ role, verdict, confidence, findings, rationale }: AgentResponse): TranscriptEntry => ({
  role, verdict, confidence, findings, rationale,
});

/** Baseline: one call, one structured verdict, abstain allowed. */
export async function singlePass(agent: Agent, item: DatasetItem, seed: number, judgePrompt: JudgePromptId): Promise<CaseResult> {
  const r = await agent.complete({ role: "single", item, system: SINGLE_PASS, transcript: [], judgePrompt, seed });
  return {
    id: item.id,
    label: item.label,
    verdict: r.verdict,
    confidence: r.confidence,
    rationale: r.rationale,
    usage: addUsage(agent, [r]),
  };
}

/** AI Courtroom pattern: prosecution -> defence (sees prosecution) -> judge (sees both) with written judgement. */
export async function debate(agent: Agent, item: DatasetItem, seed: number, judgePrompt: JudgePromptId): Promise<CaseResult> {
  const p = await agent.complete({ role: "prosecution", item, system: PROSECUTION, transcript: [], judgePrompt, seed });
  const d = await agent.complete({ role: "defence", item, system: DEFENCE, transcript: [strip(p)], judgePrompt, seed });
  const j = await agent.complete({
    role: "judge",
    item,
    system: JUDGES[judgePrompt].text,
    transcript: [strip(p), strip(d)],
    judgePrompt,
    seed,
  });
  return {
    id: item.id,
    label: item.label,
    verdict: j.verdict,
    confidence: j.confidence,
    rationale: j.rationale,
    judgement: j.rationale,
    arguments: [
      { role: "prosecution", text: p.rationale, confidence: p.confidence },
      { role: "defence", text: d.rationale, confidence: d.confidence },
    ],
    usage: addUsage(agent, [p, d, j]),
  };
}
