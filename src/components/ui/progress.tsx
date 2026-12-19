import { cn } from "@/lib/utils/cn";

export interface ProgressBarProps {
  value: number;
  max?: number;
  label: string;
  className?: string;
  indicatorClassName?: string;
}

export function ProgressBar({
  value,
  max = 100,
  label,
  className,
  indicatorClassName,
}: ProgressBarProps) {
  const safeMax = max <= 0 ? 100 : max;
  const percentage = Math.min(100, Math.max(0, (value / safeMax) * 100));

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={Math.round(value)}
      className={cn(
        "h-2 w-full overflow-hidden rounded-full bg-surface-subtle ring-1 ring-inset ring-border/50",
        className
      )}
    >
      <div
        className={cn(
          "h-full origin-left animate-progress-in rounded-full bg-accent transition-[width] duration-500 ease-out rtl:origin-right",
          indicatorClassName
        )}
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
}
