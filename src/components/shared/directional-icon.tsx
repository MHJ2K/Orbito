import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface DirectionalIconProps {
  icon: LucideIcon;
  className?: string;
}

/** Flips directional icons horizontally when the document direction is RTL. */
export function DirectionalIcon({
  icon: Icon,
  className,
}: DirectionalIconProps) {
  return (
    <Icon
      className={cn("rtl:-scale-x-100", className)}
      aria-hidden="true"
    />
  );
}
