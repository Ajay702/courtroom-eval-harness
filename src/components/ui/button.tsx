import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const button = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg text-[15px] font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        primary: "bg-zinc-900 text-white shadow-sm hover:bg-zinc-800 active:scale-[0.98]",
        secondary: "border border-zinc-200 bg-white text-zinc-700 shadow-sm hover:bg-zinc-50",
        ghost: "text-zinc-600 hover:bg-zinc-100",
      },
      size: { sm: "h-10 px-4 text-[15px]", md: "h-11 px-5 text-[16px]" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export function Button({ className, variant, size, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button>) {
  return <button className={cn(button({ variant, size }), className)} {...p} />;
}
