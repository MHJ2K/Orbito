import { cn } from "@/lib/utils/cn";

export interface OrbitoMarkProps {
  className?: string;
}

/**
 * Orbito's orbital glyph. The ring is the workspace; the satellite is the
 * single thread of focus moving through it. The satellite pauses to a near
 * standstill under reduced-motion preferences via the global reset.
 */
export function OrbitoMark({ className }: OrbitoMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("h-6 w-6", className)}
    >
      <circle
        cx="16"
        cy="16"
        r="12.25"
        stroke="var(--inverse-accent)"
        strokeWidth="1.8"
        opacity="0.9"
      />
      <circle
        cx="16"
        cy="16"
        r="6.1"
        stroke="currentColor"
        strokeWidth="2.7"
      />
      <circle cx="16" cy="16" r="1.7" fill="currentColor" />
      <g className="orbito-satellite animate-orbit">
        <circle cx="28.25" cy="16" r="2.7" fill="var(--inverse-accent)" />
      </g>
    </svg>
  );
}

export interface OrbitoLogoProps {
  label: string;
  collapsed?: boolean;
  className?: string;
}

export function OrbitoLogo({
  label,
  collapsed = false,
  className,
}: OrbitoLogoProps) {
  return (
    <span
      className={cn(
        "group inline-flex min-w-0 items-center gap-2.5",
        className
      )}
    >
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[13px] bg-inverse text-inverse-ink shadow-card">
        <OrbitoMark className="relative h-[26px] w-[26px]" />
      </span>
      {!collapsed ? (
        <span className="truncate font-display text-[1.2rem] font-bold leading-none tracking-[-0.04em]">
          {label}
        </span>
      ) : null}
    </span>
  );
}
