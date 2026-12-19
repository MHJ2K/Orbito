import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-border-strong/70 bg-surface/70 px-6 py-12 text-center",
        className
      )}
    >
      <div className="relative mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-dashed border-border-strong/70">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent-soft-text shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <span
          aria-hidden="true"
          className="absolute -end-0.5 top-2 h-2 w-2 rounded-full bg-accent ring-2 ring-surface"
        />
      </div>
      <h3 className="font-display text-lg font-semibold tracking-tight text-ink">
        {title}
      </h3>
      <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-ink-secondary">
        {description}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
