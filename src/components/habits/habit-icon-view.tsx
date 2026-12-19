import {
  Activity,
  BookOpen,
  Droplet,
  HeartPulse,
  Moon,
  PenLine,
  Sunrise,
  Target,
} from "lucide-react";

export function HabitIconView({
  iconKey,
  className,
}: {
  iconKey: string;
  className?: string;
}) {
  switch (iconKey) {
    case "book":
      return <BookOpen className={className} aria-hidden="true" />;
    case "droplet":
      return <Droplet className={className} aria-hidden="true" />;
    case "activity":
      return <Activity className={className} aria-hidden="true" />;
    case "moon":
      return <Moon className={className} aria-hidden="true" />;
    case "sunrise":
      return <Sunrise className={className} aria-hidden="true" />;
    case "heart":
      return <HeartPulse className={className} aria-hidden="true" />;
    case "penLine":
      return <PenLine className={className} aria-hidden="true" />;
    case "target":
    default:
      return <Target className={className} aria-hidden="true" />;
  }
}
