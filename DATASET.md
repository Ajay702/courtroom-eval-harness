# Dataset: cc-bench-0.3

120 labelled cases, built by `src/harness/dataset.ts` (deterministic, no downloads).

| label | count | what it is |
|---|---|---|
| authentic | 48 | genuine damage photo; 38% are degraded in benign ways (messaging-app re-compression, night denoise, screenshots, email resize) |
| edited | 40 | real photo with a local change: cloned dent, extended crack, painted stain, generative-fill patch, composited crack, retouched timestamp; each has a ground-truth region |
| ai_generated | 32 | fully generated from a prompt, some with fake EXIF or re-compressed to look like a phone photo |

**Licence notes.** The shipped pixels are procedural stand-ins drawn by `src/components/ClaimImage.tsx`
(MIT, part of this repo). There are no third-party, customer or Veridox images in the repo.

**Swapping in real photos (live mode).** Add a `file` path to each manifest item and run
`npm run eval -- --live`. Good sources: public vehicle- and property-damage photo sets for the
authentic class (check each set's licence; many are research-only), local edits you make yourself in
an image editor, and images you generate yourself with a text-to-image model whose terms allow it.
Record source and licence per item in `provenance` / `licence`, and keep the label split close to the one above
so the false-accusation rate stays comparable.
