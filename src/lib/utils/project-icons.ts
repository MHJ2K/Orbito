import {
  BookOpen,
  Briefcase,
  Code2,
  Compass,
  Folder,
  Layers,
  Target,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export const PROJECT_ICON_KEYS = [
  "folder",
  "briefcase",
  "book",
  "code",
  "target",
  "layers",
  "compass",
  "wrench",
] as const;

export type ProjectIconKey = (typeof PROJECT_ICON_KEYS)[number];

const PROJECT_ICON_MAP: Record<string, LucideIcon> = {
  folder: Folder,
  briefcase: Briefcase,
  book: BookOpen,
  code: Code2,
  target: Target,
  layers: Layers,
  compass: Compass,
  wrench: Wrench,
};

export function getProjectIcon(key: string): LucideIcon {
  return PROJECT_ICON_MAP[key] ?? Folder;
}
