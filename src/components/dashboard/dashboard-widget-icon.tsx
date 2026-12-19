import {
  CalendarClock,
  CheckSquare,
  FolderKanban,
  Repeat,
  Target,
  Zap,
} from "lucide-react";
import type { DashboardWidgetId } from "@/types/domain";

export function DashboardWidgetIcon({
  id,
  className,
}: {
  id: DashboardWidgetId;
  className?: string;
}) {
  switch (id) {
    case "today_progress":
      return <Target className={className} aria-hidden="true" />;
    case "today_tasks":
      return <CheckSquare className={className} aria-hidden="true" />;
    case "upcoming":
      return <CalendarClock className={className} aria-hidden="true" />;
    case "projects_overview":
      return <FolderKanban className={className} aria-hidden="true" />;
    case "habit_summary":
      return <Repeat className={className} aria-hidden="true" />;
    case "quick_actions":
      return <Zap className={className} aria-hidden="true" />;
  }
}
