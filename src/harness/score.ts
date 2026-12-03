import { LABELS, VERDICTS, type Label, type Metrics, type Usage, type Verdict } from "./types";

export interface Scorable {
  label: Label;
  verdict: Verdict;
  usage?: Partial<Usage>;
}

export function emptyMatrix(): Record<Label, Record<Verdict, number>> {
  const m = {} as Record<Label, Record<Verdict, number>>;
  for (const l of LABELS) {
    m[l] = {} as Record<Verdict, number>;
    for (const v of VERDICTS) m[l][v] = 0;
  }
  return m;
}

/** Scores any system's verdicts against ground truth. Works for sim runs, live runs and external JSONL. */
export function score(rows: Scorable[]): Metrics {
  const matrix = emptyMatrix();
  let correct = 0, answered = 0, abstain = 0, usd = 0, tokens = 0;
  let authentic = 0, falseAcc = 0, manipulated = 0, missed = 0;
  for (const r of rows) {
    matrix[r.label][r.verdict]++;
    if (r.verdict === "abstain") abstain++;
    else answered++;
    if (r.verdict === r.label) correct++;
    if (r.label === "authentic") {
      authentic++;
      if (r.verdict === "edited" || r.verdict === "ai_generated") falseAcc++;
    } else {
      manipulated++;
      if (r.verdict === "authentic") missed++;
    }
    usd += r.usage?.usd ?? 0;
    tokens += (r.usage?.inputTokens ?? 0) + (r.usage?.outputTokens ?? 0);
  }
  const n = rows.length || 1;
  return {
    n: rows.length,
    answered,
    accuracy: correct / n,
    answeredAccuracy: answered ? correct / answered : 0,
    falseAccusationRate: authentic ? falseAcc / authentic : 0,
    missedFraudRate: manipulated ? missed / manipulated : 0,
    abstentionRate: abstain / n,
    usdPer100: (usd / n) * 100,
    tokensPerVerdict: tokens / n,
    confusion: { matrix },
  };
}
