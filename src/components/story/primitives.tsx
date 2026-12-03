import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useInView } from "motion/react";
import { cn } from "@/lib/utils";

/** One idea per screen: a full-viewport section with centred content. */
export function Section({ id, step, children, className }: { id: string; step?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={cn("flex min-h-[calc(100vh-64px)] items-center border-b border-zinc-100 py-20", className)}>
      <div className="mx-auto w-full max-w-[1100px] px-8">
        {step && <Reveal><div className="mb-5 text-[17px] font-semibold tracking-wide text-indigo-600 uppercase">{step}</div></Reveal>}
        {children}
      </div>
    </section>
  );
}

export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.55, delay, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

export function H2({ children }: { children: ReactNode }) {
  return <h2 className="max-w-[900px] text-[52px] leading-[1.1] font-semibold tracking-tight text-zinc-900">{children}</h2>;
}

export function Lead({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("mt-5 max-w-[760px] text-[22px] leading-relaxed text-zinc-500", className)}>{children}</p>;
}

/** Counts up from 0 to `value` the first time it scrolls into view. */
export function CountUp({ value, format, duration = 1.1 }: { value: number; format: (v: number) => string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const c = animate(0, value, { duration, ease: "easeOut", onUpdate: setV });
    return () => c.stop();
  }, [inView, value, duration]);
  return <span ref={ref} className="tabular">{format(v)}</span>;
}
