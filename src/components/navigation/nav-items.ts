import {
  BarChart3,
  CalendarDays,
  CheckSquare,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Repeat,
  Settings,
  type LucideIcon,
} from "lucide-react";
import type { TranslationDictionary } from "@/lib/i18n/types";

export interface NavItemConfig {
  id: keyof TranslationDictionary["nav"];
  href: string;
  icon: LucideIcon;
  mobilePrimary?: boolean;
}

export const PRIMARY_NAV_ITEMS: NavItemConfig[] = [
  {
    id: "overview",
    href: "/",
    icon: LayoutDashboard,
    mobilePrimary: true,
  },
  {
    id: "tasks",
    href: "/tasks",
    icon: CheckSquare,
    mobilePrimary: true,
  },
  {
    id: "projects",
    href: "/projects",
    icon: FolderKanban,
  },
  {
    id: "calendar",
    href: "/calendar",
    icon: CalendarDays,
    mobilePrimary: true,
  },
  {
    id: "habits",
    href: "/habits",
    icon: Repeat,
    mobilePrimary: true,
  },
  {
    id: "notes",
    href: "/notes",
    icon: FileText,
  },
  {
    id: "insights",
    href: "/insights",
    icon: BarChart3,
  },
  {
    id: "settings",
    href: "/settings",
    icon: Settings,
  },
];

export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
