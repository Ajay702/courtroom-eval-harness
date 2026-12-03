import { clamp01, pick, rngFor } from "./rng";
import type { DatasetItem, Label, Scene } from "./types";

// The shipped benchmark is 120 labelled cases: 48 authentic, 40 locally edited, 32 fully generated.
// Pixels are procedural stand-ins rendered by this repo (MIT), so the repo has no third-party or
// customer images. Each case carries the evidence signals a real photo would carry; swap in
// real photos by editing the manifest (see DATASET.md) and using the live adapters.

export const DATASET_VERSION = "cc-bench-0.3";
export const COUNTS: Record<Label, number> = { authentic: 48, edited: 40, ai_generated: 32 };

const SCENES: Record<Scene, string[]> = {
  bumper: ["Rear bumper scuff, supermarket car park", "Front bumper impact, wet road at dusk", "Bumper crack after low-speed shunt"],
  windscreen: ["Windscreen chip spreading from passenger side", "Star crack on windscreen, overcast", "Windscreen crack photographed through rain"],
  ceiling: ["Water stain on kitchen ceiling below bathroom", "Ceiling bulge after pipe leak", "Mould ring around ceiling light fitting"],
  phone: ["Cracked phone screen on wooden table", "Phone with shattered back glass", "Phone screen crack, lock screen visible"],
  door: ["Driver door dent from trolley", "Keyed scratch along rear door", "Door panel crease after side impact"],
  laptop: ["Laptop with liquid damage on keyboard", "Laptop hinge snapped, lid detached", "Laptop screen pressure crack"],
};

const EDITS = [
  "Dent cloned from a second photo onto an undamaged panel",
  "Existing crack extended with a clone-stamp brush",
  "Water stain painted in and blended at 40% opacity",
  "Damage area enlarged with a generative-fill patch",
  "Crack composited from a stock photo, then re-saved",
  "Timestamp overlay retouched to an earlier date",
];

const GEN = [
  "Fully generated from a text prompt describing the claim",
  "Generated, then given fake camera EXIF",
  "Generated, then downscaled and re-compressed to look like a phone photo",
];

const BENIGN = [
  "Forwarded through a messaging app (re-compressed, EXIF stripped)",
  "Night shot with heavy phone denoise",
  "Screenshot of the original photo",
  "Cropped and resized by the claimant's email client",
];

const SCENE_KEYS = Object.keys(SCENES) as Scene[];

function u(r: () => number, lo: number, hi: number) {
  return lo + r() * (hi - lo);
}

export function buildDataset(): DatasetItem[] {
  const items: DatasetItem[] = [];
  let n = 0;
  for (const label of ["authentic", "edited", "ai_generated"] as Label[]) {
    for (let i = 0; i < COUNTS[label]; i++) {
      n++;
      const id = `CC-${String(n).padStart(3, "0")}`;
      const r = rngFor(DATASET_VERSION, id);
      const scene = SCENE_KEYS[(n * 7 + i) % SCENE_KEYS.length];
      const caption = pick(r, SCENES[scene]);
      const base = {
        id,
        label,
        scene,
        caption,
        provenance: "Procedural stand-in rendered by this repo",
        licence: "MIT (generated)",
        seed: Math.floor(r() * 1e9),
      };
      if (label === "authentic") {
        const degraded = r() < 0.38;
        const benignNoise = degraded ? u(r, 0.5, 0.92) : u(r, 0, 0.28);
        items.push({
          ...base,
          manipulation: degraded ? pick(r, BENIGN) : undefined,
          exifIntact: !degraded && r() < 0.85,
          signals: {
            ela: clamp01(u(r, 0.04, 0.26) + (degraded ? u(r, 0.12, 0.34) : 0)),
            lighting: u(r, 0.02, 0.26),
            synthetic: clamp01(u(r, 0.03, 0.22) + (degraded ? u(r, 0.05, 0.3) : 0)),
            benignNoise,
          },
        });
      } else if (label === "edited") {
        const subtle = r();
        const genFill = r() < 0.25;
        const w = u(r, 0.16, 0.32);
        const h = u(r, 0.14, 0.28);
        items.push({
          ...base,
          manipulation: genFill ? EDITS[3] : pick(r, EDITS.filter((_, k) => k !== 3)),
          exifIntact: r() < 0.3,
          signals: {
            ela: clamp01(0.3 + 0.6 * (1 - subtle) * u(r, 0.6, 1)),
            lighting: clamp01(u(r, 0.1, 0.45) + 0.35 * (1 - subtle)),
            synthetic: genFill ? u(r, 0.38, 0.7) : u(r, 0.04, 0.26),
            benignNoise: u(r, 0, 0.65),
          },
          region: { x: u(r, 0.18, 0.62), y: u(r, 0.22, 0.6), w, h },
        });
      } else {
        const quality = r();
        items.push({
          ...base,
          manipulation: pick(r, GEN),
          exifIntact: r() < 0.1,
          signals: {
            ela: u(r, 0.08, 0.34),
            lighting: u(r, 0.1, 0.5),
            synthetic: clamp01(0.42 + 0.5 * (1 - quality) * u(r, 0.7, 1)),
            benignNoise: u(r, 0, 0.45),
          },
        });
      }
    }
  }
  return items;
}

export const DATASET = buildDataset();
export const byId = new Map(DATASET.map((d) => [d.id, d]));
