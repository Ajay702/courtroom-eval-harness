import type { VendorId } from "./types";

export interface VendorProfile {
  id: VendorId;
  name: string;
  model: string;
  /** USD per 1M tokens. Illustrative list prices: edit here to match your contract. */
  price: { input: number; output: number };
  /** Approximate tokens charged for one claim photo at ~1024px. */
  imageTokens: number;
  /** Offline simulator only: perception noise and accusation bias of this model family. */
  sim: { noise: number; bias: number; verbosity: number };
}

export const VENDORS: Record<VendorId, VendorProfile> = {
  google: {
    id: "google",
    name: "Google",
    model: "gemini-flash-class",
    price: { input: 0.3, output: 2.5 },
    imageTokens: 260,
    sim: { noise: 0.15, bias: 0.025, verbosity: 0.9 },
  },
  anthropic: {
    id: "anthropic",
    name: "Anthropic",
    model: "claude-sonnet-class",
    price: { input: 3, output: 15 },
    imageTokens: 1600,
    sim: { noise: 0.115, bias: -0.03, verbosity: 1.15 },
  },
  openai: {
    id: "openai",
    name: "OpenAI",
    model: "gpt-class",
    price: { input: 1.25, output: 10 },
    imageTokens: 1100,
    sim: { noise: 0.13, bias: 0, verbosity: 1 },
  },
};

export const VENDOR_IDS = Object.keys(VENDORS) as VendorId[];

export function usd(vendor: VendorId, inputTokens: number, outputTokens: number): number {
  const p = VENDORS[vendor].price;
  return (inputTokens * p.input + outputTokens * p.output) / 1_000_000;
}

export const approxTokens = (text: string) => Math.ceil(text.length / 4);
