"use client";

import { Kanban, LayoutDashboard } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "@/lib/i18n/context";
import { cn } from "@/lib/utils/cn";

export interface ProjectWorkspaceNavProps {
  projectId: string;
}

/** Switches between a project's overview page and its dedicated board page. */
export function ProjectWorkspaceNav({ projectId }: ProjectWorkspaceNavProps) {
  const pathname = usePathname();
  const { dictionary: t } = useLocale();

  const overviewHref = `/projects/${projectId}`;
  const boardHref = `/projects/${projectId}/board`;
  // `trailingSlash: true` (GitHub Pages export) makes usePathname() end in "/".
  const currentPath = pathname.replace(/\/+$/, "") || "/";
  const isBoard =
    currentPath === boardHref || currentPath.startsWith(`${boardHref}/`);

  const items = [
    {
      href: overviewHref,
      label: t.nav.overview,
      icon: LayoutDashboard,
      active: !isBoard && currentPath === overviewHref,
    },
    {
      href: boardHref,
      label: t.pages.tasks.viewBoard,
      icon: Kanban,
      active: isBoard,
    },
  ];

  return (
    <nav
      aria-label={t.pages.projects.projectNavLabel}
      className="flex w-fit items-center gap-1 rounded-full border border-border/80 bg-surface p-1 shadow-card"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.active ? "page" : undefined}
            className={cn(
              "inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold transition-[background-color,color,box-shadow,transform] duration-200 active:scale-[0.97]",
              item.active
                ? "bg-inverse text-inverse-ink shadow-card"
                : "text-ink-secondary hover:bg-surface-subtle hover:text-ink"
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
