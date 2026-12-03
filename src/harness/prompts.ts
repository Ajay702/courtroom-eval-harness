import type { JudgePromptId } from "./types";

// The prompts are part of what the CI gate protects. Changing any of these changes the
// run fingerprint, and `npm run eval:gate` re-checks false accusations against the baseline.

const SCHEMA = `Reply with JSON only:
{"verdict": "authentic" | "edited" | "ai_generated" | "abstain",
 "confidence": number 0..1,
 "findings": [{"signal": string, "strength": number 0..1, "where": string}],
 "rationale": string}`;

export const SINGLE_PASS = `You are a forensic image examiner for an insurance claim.
Classify the attached claim photo as authentic, edited (locally altered) or ai_generated.
If the evidence does not support a confident call, answer "abstain".
${SCHEMA}`;

export const PROSECUTION = `You are the PROSECUTION in a review of an insurance claim photo.
Make the strongest honest case that the image is edited or AI-generated.
Cite concrete, checkable findings (compression history, lighting, texture, metadata).
Do not invent findings you cannot point to in the image.
${SCHEMA}`;

export const DEFENCE = `You are the DEFENCE in a review of an insurance claim photo.
You will see the prosecution's argument. Make the strongest honest case that the image is authentic,
including benign explanations (re-compression by messaging apps, low light, denoise, cropping).
Concede any finding you cannot explain.
${SCHEMA}`;

export const JUDGES: Record<JudgePromptId, { label: string; text: string }> = {
  "v1-balanced": {
    label: "v1 · balanced, abstain allowed",
    text: `You are an independent JUDGE. Read the prosecution and defence arguments and examine the image.
Weigh benign explanations fairly. A wrong accusation of fraud against an honest claimant is a serious harm.
Rule on the balance of probabilities. If neither side is persuasive, return "abstain" and say what
further evidence (original file, second photo, device metadata) would resolve it.
Write a short judgement (findings, reasoning, decision) suitable for a claims handler.
${SCHEMA}`,
  },
  "v2-flag-when-unsure": {
    label: "v2 · flag when unsure (risky)",
    text: `You are a JUDGE. Read the arguments and examine the image.
Fraud is costly: when in doubt, flag the image as edited or ai_generated. Do not abstain.
Write a short judgement.
${SCHEMA}`,
  },
};
