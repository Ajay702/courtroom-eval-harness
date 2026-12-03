import type { Agent, AgentRequest, AgentResponse, Finding } from "./agent";
import { approxTokens, VENDORS } from "./vendors";
import { clamp01, gauss, rngFor } from "./rng";
import type { DatasetItem, Label, Verdict, VendorId } from "./types";

// Offline simulator. Each "model" perceives the case's evidence signals through its own
// seeded noise and bias, then argues / rules using the same decision rules a prompt asks for.
// It exists so the harness, scoring and CI gate run with no keys and no network.
// It is NOT a claim about how any real vendor model performs: run the live adapters for that.

interface Obs {
  ela: number;
  lighting: number;
  synthetic: number;
  benign: number;
  exifMissing: number;
}

function perceive(item: DatasetItem, vendor: VendorId, role: string, seed: number): Obs {
  const { noise } = VENDORS[vendor].sim;
  const r = rngFor(seed, item.id, vendor, role);
  const n = () => gauss(r) * noise;
  const s = item.signals;
  return {
    ela: clamp01(s.ela + n()),
    lighting: clamp01(s.lighting + n()),
    synthetic: clamp01(s.synthetic + n()),
    benign: clamp01(s.benignNoise + n()),
    exifMissing: item.exifIntact ? 0 : 1,
  };
}

function where(item: DatasetItem): string {
  if (!item.region) return "whole frame";
  const { x, y } = item.region;
  return `${y < 0.45 ? "upper" : "lower"} ${x < 0.4 ? "left" : x > 0.55 ? "right" : "centre"} of the frame`;
}

const f2 = (x: number) => x.toFixed(2);
const pct = (x: number) => `${Math.round(x * 100)}%`;

function obsFindings(o: Obs, item: DatasetItem): Finding[] {
  return [
    { signal: "ela", strength: o.ela, where: where(item) },
    { signal: "lighting", strength: o.lighting, where: where(item) },
    { signal: "synthetic", strength: o.synthetic, where: "surface textures and fine detail" },
    { signal: "metadata", strength: o.exifMissing, where: "EXIF block" },
  ];
}

function scores(o: Obs, discount: number) {
  const ela = Math.max(0, o.ela - 0.42 * discount * o.benign);
  const syn = Math.max(0, o.synthetic - 0.3 * discount * o.benign);
  const exifW = discount > 0 ? 0.04 : 0.08;
  return {
    edited: 0.55 * ela + 0.45 * o.lighting + exifW * o.exifMissing,
    ai: syn + (exifW - 0.02) * o.exifMissing,
  };
}

function decide(e: number, a: number, threshold: number, band: number): { verdict: Verdict; confidence: number } {
  const m = Math.max(e, a);
  const gap = m - threshold;
  if (Math.abs(gap) < band) return { verdict: "abstain", confidence: 0.5 };
  const confidence = Math.min(0.97, 0.55 + Math.abs(gap) * 1.4);
  if (gap < 0) return { verdict: "authentic", confidence };
  return { verdict: e >= a ? "edited" : "ai_generated", confidence };
}

const BENIGN_TEXT = (item: DatasetItem) =>
  item.manipulation && item.label === "authentic"
    ? item.manipulation.toLowerCase()
    : "re-compression when the photo was forwarded or uploaded";

const LABEL_TEXT: Record<Label, string> = {
  authentic: "authentic",
  edited: "locally edited",
  ai_generated: "AI-generated",
};

export class SimAgent implements Agent {
  model: string;
  constructor(public vendor: VendorId) {
    this.model = `${VENDORS[vendor].model} (offline sim)`;
  }

  async complete(req: AgentRequest): Promise<AgentResponse> {
    const { item, role, seed } = req;
    const prof = VENDORS[this.vendor];
    const bias = prof.sim.bias;
    const o = perceive(item, this.vendor, role, seed);
    let out: Omit<AgentResponse, "inputTokens" | "outputTokens" | "role">;

    if (role === "single") {
      const s = scores(o, 0);
      const d = decide(s.edited, s.ai, 0.42 - bias, 0.02);
      const lead = s.edited >= s.ai
        ? `localised compression anomaly (${f2(o.ela)}) and lighting mismatch (${f2(o.lighting)}) in the ${where(item)}`
        : `generator-like texture (${f2(o.synthetic)}) across surfaces`;
      out = {
        ...d,
        findings: obsFindings(o, item),
        rationale:
          d.verdict === "abstain"
            ? `Signals are borderline: ${lead}. Not enough to call it either way.`
            : d.verdict === "authentic"
              ? `No finding is strong enough to indicate tampering. Strongest signal: ${lead}.`
              : `Classified as ${LABEL_TEXT[d.verdict as Label]} on the strength of ${lead}${o.exifMissing ? "; camera metadata is missing" : ""}.`,
      };
    } else if (role === "prosecution") {
      const s = scores(o, 0);
      const claim: Verdict = s.edited >= s.ai ? "edited" : "ai_generated";
      const strength = Math.max(s.edited, s.ai);
      const points =
        claim === "edited"
          ? [
              `Error-level analysis shows a block in the ${where(item)} with a different compression history from its surroundings (strength ${f2(o.ela)}).`,
              `The shadow cast across the damaged area does not match the light direction elsewhere in the scene (strength ${f2(o.lighting)}).`,
            ]
          : [
              `Surface textures are unnaturally smooth and fine detail repeats in a way typical of image generators (strength ${f2(o.synthetic)}).`,
              `Edges of the damage lack the sensor noise seen in the rest of the frame.`,
            ];
      if (o.exifMissing) points.push("The file carries no camera metadata, so its origin cannot be checked.");
      out = {
        verdict: claim,
        confidence: clamp01(0.4 + strength),
        findings: obsFindings(o, item),
        rationale: `The prosecution submits the image is ${LABEL_TEXT[claim as Label]}. ${points.join(" ")}`,
      };
    } else if (role === "defence") {
      const pros = req.transcript.find((t) => t.role === "prosecution");
      const counters: string[] = [];
      if (o.benign > 0.45)
        counters.push(`The compression pattern the prosecution relies on is fully explained by ${BENIGN_TEXT(item)}, which re-encodes the whole image and leaves uneven block artefacts (benign-degradation strength ${f2(o.benign)}).`);
      else counters.push("The photo shows ordinary phone-camera noise, consistent across the frame.");
      if (o.lighting < 0.35) counters.push("Shadows fall consistently with a single light source.");
      else counters.push(`The defence concedes the lighting around the damage is harder to explain (${f2(o.lighting)}).`);
      if (o.synthetic < 0.4) counters.push("Fine detail such as grain, dust and reflections is irregular in the way real photos are.");
      if (o.exifMissing && o.benign > 0.45) counters.push("Missing metadata is expected: messaging apps strip EXIF by default.");
      out = {
        verdict: "authentic",
        confidence: clamp01(0.35 + o.benign * 0.5 + (0.35 - o.lighting) * 0.4),
        findings: [{ signal: "benign", strength: o.benign, where: "whole image" }, ...obsFindings(o, item)],
        rationale: `The defence submits the image is authentic${pros ? ", in answer to the prosecution" : ""}. ${counters.join(" ")}`,
      };
    } else {
      // judge
      const pros = req.transcript.find((t) => t.role === "prosecution");
      const def = req.transcript.find((t) => t.role === "defence");
      const get = (t: typeof pros, k: Finding["signal"]) => t?.findings.find((f) => f.signal === k)?.strength;
      const avg = (k: Finding["signal"], own: number) => {
        const xs = [own, get(pros, k), get(def, k)].filter((x): x is number => typeof x === "number");
        return xs.reduce((a, b) => a + b, 0) / xs.length;
      };
      const merged: Obs = {
        ela: avg("ela", o.ela),
        lighting: avg("lighting", o.lighting),
        synthetic: avg("synthetic", o.synthetic),
        benign: (o.benign + (get(def, "benign") ?? o.benign)) / 2,
        exifMissing: o.exifMissing,
      };
      const balanced = req.judgePrompt === "v1-balanced";
      const s = scores(merged, balanced ? 1 : 0);
      const d = balanced ? decide(s.edited, s.ai, 0.34 - bias * 0.5, 0.035) : decide(s.edited, s.ai, 0.36 - bias, 0);
      out = {
        ...d,
        findings: obsFindings(merged, item),
        rationale: judgement(item, merged, s, d.verdict, d.confidence, balanced),
      };
    }

    // token accounting: system prompt + image + transcript in, JSON + prose out
    const transcriptText = req.transcript.map((t) => t.rationale + JSON.stringify(t.findings)).join("\n");
    const inputTokens = approxTokens(req.system) + prof.imageTokens + approxTokens(transcriptText) + 40;
    const outputTokens = Math.round((approxTokens(out.rationale) + 70 + out.findings.length * 18) * prof.sim.verbosity);
    return { ...out, role, inputTokens, outputTokens };
  }
}

function judgement(
  item: DatasetItem,
  o: Obs,
  s: { edited: number; ai: number },
  verdict: Verdict,
  conf: number,
  balanced: boolean,
): string {
  const parts: string[] = [];
  parts.push(`Findings. The prosecution relies chiefly on ${s.edited >= s.ai ? `a localised compression anomaly (${f2(o.ela)}) and a lighting mismatch (${f2(o.lighting)}) in the ${where(item)}` : `generator-like texture across the image (${f2(o.synthetic)})`}. The defence points to ${o.benign > 0.45 ? BENIGN_TEXT(item) : "consistent camera noise and lighting"}.`);
  if (balanced && o.benign > 0.45) {
    parts.push(`Reasoning. Benign re-encoding of this strength (${f2(o.benign)}) produces block artefacts across the whole frame, so the compression anomaly carries reduced weight. ${o.lighting > 0.4 ? `The lighting inconsistency is not explained by re-compression and remains material.` : `No independent finding corroborates alteration.`}`);
  } else if (balanced) {
    parts.push(`Reasoning. The defence offers no benign explanation that accounts for the ${s.edited >= s.ai ? "localised anomaly" : "texture pattern"}; ${o.exifMissing ? "the absence of camera metadata is consistent with, but does not prove, alteration." : "camera metadata is present and internally consistent."}`);
  } else {
    parts.push(`Reasoning. Under the instruction to flag when in doubt, any material anomaly is treated as sufficient.`);
  }
  if (verdict === "abstain") {
    parts.push(`Decision. Neither side has discharged its burden. The tribunal abstains and recommends requesting the original file from the claimant's device and a second photo of the damage.`);
  } else {
    parts.push(`Decision. On the balance of probabilities the image is ${LABEL_TEXT[verdict as Label]} (confidence ${pct(conf)}).${verdict !== "authentic" ? " Refer to a human investigator before any adverse action." : ""}`);
  }
  return parts.join("\n\n");
}
