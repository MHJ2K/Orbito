import { AlertCircle, ArrowDown, ArrowUp, Minus } from "lucide-react";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { useTranslation } from "@/lib/i18n/context";
import type { TaskPriority } from "@/types/domain";

const PRIORITY_BADGE_MAP: Record<
  TaskPriority,
  { variant: BadgeVariant; icon: typeof Minus }
> = {
  low: { variant: "neutral", icon: ArrowDown },
  medium: { variant: "info", icon: Minus },
  high: { variant: "warning", icon: ArrowUp },
  urgent: { variant: "danger", icon: AlertCircle },
};

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const t = useTranslation();
  const cfg = PRIORITY_BADGE_MAP[priority];
  const Icon = cfg.icon;

  return (
    <Badge variant={cfg.variant} className="gap-1">
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{t.taskPriority[priority]}</span>
    </Badge>
  );
}
