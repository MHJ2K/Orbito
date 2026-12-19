import {
  BookOpen,
  Briefcase,
  Code2,
  Compass,
  Folder,
  Layers,
  Target,
  Wrench,
} from "lucide-react";

export function ProjectIconView({
  iconKey,
  className,
}: {
  iconKey: string;
  className?: string;
}) {
  switch (iconKey) {
    case "briefcase":
      return <Briefcase className={className} aria-hidden="true" />;
    case "book":
      return <BookOpen className={className} aria-hidden="true" />;
    case "code":
      return <Code2 className={className} aria-hidden="true" />;
    case "target":
      return <Target className={className} aria-hidden="true" />;
    case "layers":
      return <Layers className={className} aria-hidden="true" />;
    case "compass":
      return <Compass className={className} aria-hidden="true" />;
    case "wrench":
      return <Wrench className={className} aria-hidden="true" />;
    case "folder":
    default:
      return <Folder className={className} aria-hidden="true" />;
  }
}
