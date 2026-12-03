// npm run eval:score -- path/to/predictions.jsonl
// Score ANY system's output (including a production verdict export) against the labelled manifest.
// One JSON object per line: {"id":"CC-001","verdict":"authentic|edited|ai_generated|abstain","usd":0.004}
import { readFileSync } from "node:fs";
import { byId } from "../src/harness/dataset";
import { parsePredictions } from "../src/harness/external";
import { score } from "../src/harness/score";

const file = process.argv[2];
if (!file) {
  console.error("usage: npm run eval:score -- predictions.jsonl");
  process.exit(2);
}
const { rows, errors } = parsePredictions(readFileSync(file, "utf8"), byId);
for (const e of errors) console.warn(`  line ${e.line}: ${e.message}`);
const m = score(rows);
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
console.log(`  scored ${m.n} of ${byId.size} cases`);
console.log(`  accuracy ${pct(m.accuracy)} | false accusations ${pct(m.falseAccusationRate)} | missed fraud ${pct(m.missedFraudRate)} | abstain ${pct(m.abstentionRate)} | $/100 ${m.usdPer100.toFixed(2)}`);
