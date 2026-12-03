import type { Scorable } from "./score";
import type { DatasetItem, Verdict } from "./types";

const OK = new Set(["authentic", "edited", "ai_generated", "abstain"]);
// Common synonyms other systems emit, mapped onto the harness vocabulary.
const ALIASES: Record<string, Verdict> = {
  real: "authentic", genuine: "authentic", pass: "authentic",
  manipulated: "edited", tampered: "edited", altered: "edited",
  synthetic: "ai_generated", generated: "ai_generated", ai: "ai_generated",
  inconclusive: "abstain", unknown: "abstain", incomplete: "abstain",
};

export interface ParseError { line: number; message: string }

export function parsePredictions(text: string, manifest: Map<string, DatasetItem>): { rows: (Scorable & { id: string })[]; errors: ParseError[] } {
  const rows: (Scorable & { id: string })[] = [];
  const errors: ParseError[] = [];
  const seen = new Set<string>();
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    let o: { id?: unknown; verdict?: unknown; usd?: unknown };
    try {
      o = JSON.parse(line);
    } catch {
      errors.push({ line: i + 1, message: "not valid JSON" });
      return;
    }
    const id = String(o.id ?? "");
    const item = manifest.get(id);
    if (!item) return void errors.push({ line: i + 1, message: `unknown case id "${id}"` });
    if (seen.has(id)) return void errors.push({ line: i + 1, message: `duplicate id ${id}` });
    const v0 = String(o.verdict ?? "").toLowerCase();
    const verdict = (OK.has(v0) ? v0 : ALIASES[v0]) as Verdict | undefined;
    if (!verdict) return void errors.push({ line: i + 1, message: `unknown verdict "${o.verdict}"` });
    seen.add(id);
    rows.push({ id, label: item.label, verdict, usage: { usd: typeof o.usd === "number" ? o.usd : 0 } });
  });
  // Missing cases are scored as abstentions so a system can't look good by skipping hard ones.
  for (const item of manifest.values()) {
    if (!seen.has(item.id)) rows.push({ id: item.id, label: item.label, verdict: "abstain" });
  }
  if (seen.size < manifest.size) errors.push({ line: 0, message: `${manifest.size - seen.size} cases missing: scored as abstain` });
  return { rows, errors };
}
