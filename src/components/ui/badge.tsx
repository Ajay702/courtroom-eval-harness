import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const badge = cva("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[15px] font-medium whitespace-nowrap", {
  variants: {
    tone: {
      neutral: "border-zinc-200 bg-zinc-50 text-zinc-600",
      good: "border-emerald-200 bg-emerald-50 text-emerald-700",
      bad: "border-rose-200 bg-rose-50 text-rose-700",
      warn: "border-amber-200 bg-amber-50 text-amber-700",
      brand: "border-indigo-200 bg-indigo-50 text-indigo-700",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export function Badge({ className, tone, ...p }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badge>) {
  return <span className={cn(badge({ tone }), className)} {...p} />;
}
