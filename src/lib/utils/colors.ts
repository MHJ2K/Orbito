import type { AccentColor } from "@/types/domain";

export const ACCENT_COLORS: readonly AccentColor[] = [
  "indigo",
  "teal",
  "emerald",
  "amber",
  "rose",
  "violet",
  "slate",
] as const;

export const ACCENT_COLOR_STYLES: Record<
  AccentColor,
  { dot: string; softBg: string; text: string; bar: string }
> = {
  indigo: {
    dot: "bg-indigo-500 dark:bg-indigo-400",
    softBg: "bg-indigo-100 dark:bg-indigo-950/60",
    text: "text-indigo-700 dark:text-indigo-300",
    bar: "bg-indigo-500 dark:bg-indigo-400",
  },
  teal: {
    dot: "bg-teal-500 dark:bg-teal-400",
    softBg: "bg-teal-100 dark:bg-teal-950/60",
    text: "text-teal-700 dark:text-teal-300",
    bar: "bg-teal-500 dark:bg-teal-400",
  },
  emerald: {
    dot: "bg-emerald-500 dark:bg-emerald-400",
    softBg: "bg-emerald-100 dark:bg-emerald-950/60",
    text: "text-emerald-700 dark:text-emerald-300",
    bar: "bg-emerald-500 dark:bg-emerald-400",
  },
  amber: {
    dot: "bg-amber-500 dark:bg-amber-400",
    softBg: "bg-amber-100 dark:bg-amber-950/60",
    text: "text-amber-700 dark:text-amber-300",
    bar: "bg-amber-500 dark:bg-amber-400",
  },
  rose: {
    dot: "bg-rose-500 dark:bg-rose-400",
    softBg: "bg-rose-100 dark:bg-rose-950/60",
    text: "text-rose-700 dark:text-rose-300",
    bar: "bg-rose-500 dark:bg-rose-400",
  },
  violet: {
    dot: "bg-violet-500 dark:bg-violet-400",
    softBg: "bg-violet-100 dark:bg-violet-950/60",
    text: "text-violet-700 dark:text-violet-300",
    bar: "bg-violet-500 dark:bg-violet-400",
  },
  slate: {
    dot: "bg-zinc-500 dark:bg-zinc-400",
    softBg: "bg-zinc-200 dark:bg-zinc-800/80",
    text: "text-zinc-700 dark:text-zinc-300",
    bar: "bg-zinc-500 dark:bg-zinc-400",
  },
};
