import { useRef, useState } from "react";
import { motion } from "motion/react";
import { AlertTriangle, FileJson, Upload } from "lucide-react";
import { byId, DATASET } from "@/harness/dataset";
import { parsePredictions, type ParseError } from "@/harness/external";
import { score } from "@/harness/score";
import { SimAgent } from "@/harness/sim";
import { SINGLE_PASS } from "@/harness/prompts";
import type { Metrics } from "@/harness/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn, money, pct } from "@/lib/utils";

// Builds a realistic-looking third-party export: different vocabulary ("real", "tampered"),
// a few skipped cases and one malformed line, to show validation.
async function sampleExport(): Promise<string> {
  const agent = new SimAgent("google");
  const map: Record<string, string> = { authentic: "real", edited: "tampered", ai_generated: "synthetic", abstain: "inconclusive" };
  const lines: string[] = [];
  for (const item of DATASET) {
    if (item.id.endsWith("7")) continue; // skipped cases
    const r = await agent.complete({ role: "single", item, system: SINGLE_PASS, transcript: [], judgePrompt: "v1-balanced", seed: 99 });
    lines.push(JSON.stringify({ id: item.id, verdict: map[r.verdict], usd: 0.0021 }));
  }
  lines.splice(12, 0, `{"id": "CC-013", "verdict": tampered}`);
  return lines.join("\n");
}

export function ExternalScorer() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<{ m: Metrics; errors: ParseError[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const run = (t: string) => {
    setText(t);
    setErr(null);
    if (!t.trim()) {
      setResult(null);
      return;
    }
    const { rows, errors } = parsePredictions(t, byId);
    if (rows.every((r) => r.verdict === "abstain") && errors.length) {
      setResult(null);
      setErr("No usable predictions found. Expected one JSON object per line: {\"id\": \"CC-001\", \"verdict\": \"edited\"}");
      return;
    }
    setResult({ m: score(rows), errors });
  };

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle className="flex items-center gap-2"><FileJson className="h-4 w-4 text-zinc-400" /> Score any system's output</CardTitle>
          <CardDescription>
            Paste or upload a JSONL export of verdicts (one <span className="font-mono">{"{id, verdict, usd?}"}</span> per line). Same scorer as <span className="font-mono">npm run eval:score</span>. Missing cases count as abstentions.
          </CardDescription>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="secondary" size="sm" onClick={async () => run(await sampleExport())}>Load sample export</Button>
          <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}><Upload className="h-3.5 w-3.5" /> Upload</Button>
          <input ref={fileRef} type="file" accept=".jsonl,.json,.txt" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) run(await f.text()); e.target.value = ""; }} />
        </div>
      </CardHeader>
      <CardContent className="grid gap-4 lg:grid-cols-2">
        <textarea
          value={text}
          onChange={(e) => run(e.target.value)}
          spellCheck={false}
          placeholder={'{"id":"CC-001","verdict":"authentic"}\n{"id":"CC-049","verdict":"tampered","usd":0.003}'}
          className="h-52 w-full resize-none rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 font-mono text-[11.5px] leading-5 text-zinc-700 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-500/10"
        />
        <div className="min-h-52">
          {err && (
            <div className="flex h-full items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-[13px] text-rose-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {err}
            </div>
          )}
          {!err && !result && (
            <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 p-6 text-center text-[13px] text-zinc-400">
              <FileJson className="mb-2 h-6 w-6 text-zinc-300" />
              No export loaded. Point this at a production verdict log to get the same numbers as the benchmark above.
            </div>
          )}
          {result && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {[
                  ["Accuracy", pct(result.m.accuracy), false],
                  ["False accusations", pct(result.m.falseAccusationRate), result.m.falseAccusationRate > 0.1],
                  ["Missed fraud", pct(result.m.missedFraudRate), false],
                  ["Abstain", pct(result.m.abstentionRate), false],
                  ["$ / 100", money(result.m.usdPer100), false],
                  ["Cases", `${result.m.n}`, false],
                ].map(([l, v, bad]) => (
                  <div key={l as string} className="rounded-xl border border-zinc-100 p-3">
                    <div className="text-[11px] text-zinc-400">{l}</div>
                    <div className={cn("text-lg font-semibold tabular", bad ? "text-rose-600" : "text-zinc-900")}>{v}</div>
                  </div>
                ))}
              </div>
              {result.errors.length > 0 && (
                <div className="max-h-24 overflow-auto rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[12px] text-amber-800">
                  {result.errors.slice(0, 6).map((e, i) => (
                    <div key={i}>{e.line ? `line ${e.line}: ` : ""}{e.message}</div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
