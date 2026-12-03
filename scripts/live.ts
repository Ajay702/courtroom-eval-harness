// Live adapters: run the same prompts against the real vendor APIs.
// Needs a manifest whose items have real image files (see DATASET.md) and API keys in env:
//   GOOGLE_API_KEY, ANTHROPIC_API_KEY, OPENAI_API_KEY  (+ optional *_MODEL overrides)
// Not used by the default offline run.
import { readFileSync } from "node:fs";
import type { Agent, AgentRequest, AgentResponse } from "../src/harness/agent";
import { VENDORS } from "../src/harness/vendors";
import type { VendorId, Verdict } from "../src/harness/types";

const VERDICTS = new Set(["authentic", "edited", "ai_generated", "abstain"]);

function userText(req: AgentRequest): string {
  const t = req.transcript.map((e) => `--- ${e.role.toUpperCase()} (${e.verdict}, ${e.confidence}) ---\n${e.rationale}`).join("\n\n");
  return `Case ${req.item.id}: ${req.item.caption}.${t ? `\n\n${t}` : ""}`;
}

function imageB64(req: AgentRequest): { data: string; mime: string } {
  const file = (req.item as { file?: string }).file;
  if (!file) throw new Error(`${req.item.id} has no "file" in the manifest; live mode needs real images`);
  const mime = file.endsWith(".png") ? "image/png" : "image/jpeg";
  return { data: readFileSync(file).toString("base64"), mime };
}

function parse(text: string, req: AgentRequest, inputTokens: number, outputTokens: number): AgentResponse {
  const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  let o: { verdict?: string; confidence?: number; findings?: AgentResponse["findings"]; rationale?: string } = {};
  try {
    o = JSON.parse(json);
  } catch {
    // An unparseable answer is scored as an abstention, never silently as "authentic".
  }
  return {
    role: req.role,
    verdict: (VERDICTS.has(o.verdict ?? "") ? o.verdict : "abstain") as Verdict,
    confidence: typeof o.confidence === "number" ? o.confidence : 0.5,
    findings: Array.isArray(o.findings) ? o.findings : [],
    rationale: o.rationale ?? text.slice(0, 2000),
    inputTokens,
    outputTokens,
  };
}

async function post(url: string, headers: Record<string, string>, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`${url} -> ${res.status} ${await res.text()}`);
  return res.json() as Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
}

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Live mode: set ${name}`);
  return v;
}

export function liveAgentFor(vendor: VendorId): Agent {
  const model = process.env[`${vendor.toUpperCase()}_MODEL`] ?? VENDORS[vendor].model;
  const complete = async (req: AgentRequest): Promise<AgentResponse> => {
    const img = imageB64(req);
    if (vendor === "anthropic") {
      const r = await post("https://api.anthropic.com/v1/messages", { "x-api-key": need("ANTHROPIC_API_KEY"), "anthropic-version": "2023-06-01" }, {
        model, max_tokens: 1200, system: req.system,
        messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: img.mime, data: img.data } }, { type: "text", text: userText(req) }] }],
      });
      return parse(r.content?.[0]?.text ?? "", req, r.usage?.input_tokens ?? 0, r.usage?.output_tokens ?? 0);
    }
    if (vendor === "openai") {
      const r = await post("https://api.openai.com/v1/chat/completions", { authorization: `Bearer ${need("OPENAI_API_KEY")}` }, {
        model, response_format: { type: "json_object" },
        messages: [{ role: "system", content: req.system }, { role: "user", content: [{ type: "text", text: userText(req) }, { type: "image_url", image_url: { url: `data:${img.mime};base64,${img.data}` } }] }],
      });
      return parse(r.choices?.[0]?.message?.content ?? "", req, r.usage?.prompt_tokens ?? 0, r.usage?.completion_tokens ?? 0);
    }
    const r = await post(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${need("GOOGLE_API_KEY")}`, {}, {
      systemInstruction: { parts: [{ text: req.system }] },
      contents: [{ role: "user", parts: [{ inlineData: { mimeType: img.mime, data: img.data } }, { text: userText(req) }] }],
      generationConfig: { responseMimeType: "application/json" },
    });
    return parse(r.candidates?.[0]?.content?.parts?.[0]?.text ?? "", req, r.usageMetadata?.promptTokenCount ?? 0, r.usageMetadata?.candidatesTokenCount ?? 0);
  };
  return { vendor, model, complete };
}
