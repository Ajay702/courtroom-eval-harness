import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
export const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`;
export const money = (x: number) => (x < 1 ? `$${x.toFixed(2)}` : `$${x.toFixed(2)}`);
