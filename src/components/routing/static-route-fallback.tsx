"use client";

import { Compass } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ProjectBoardShell } from "@/components/projects/project-board-shell";
import { ProjectDetailShell } from "@/components/projects/project-detail-shell";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { useLocale } from "@/lib/i18n/context";
import { parseProjectRoute } from "@/lib/routing/static-export";

function subscribeToLocation(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
}

function getLocationPathname(): string {
  return window.location.pathname;
}

function getServerPathname(): null {
  return null;
}

/**
 * GitHub Pages serves `404.html` for `/projects/<id>` and
 * `/projects/<id>/board` because project ids only exist in the browser.
 * After hydration, read the real id from the URL and render the right shell.
 * The server snapshot is null, so the first render is a neutral loading state
 * that matches the exported HTML.
 */
export function StaticRouteFallback() {
  const { dictionary: t } = useLocale();
  const pathname = useSyncExternalStore(
    subscribeToLocation,
    getLocationPathname,
    getServerPathname
  );

  if (pathname === null) {
    return <LoadingState label={t.common.loading} rows={3} />;
  }

  const target = parseProjectRoute(pathname);
  if (target) {
    return target.view === "board" ? (
      <ProjectBoardShell projectId={target.projectId} />
    ) : (
      <ProjectDetailShell projectId={target.projectId} />
    );
  }

  return (
    <EmptyState
      icon={Compass}
      title={t.notFound.title}
      description={t.notFound.description}
      action={
        <Button asChild variant="outline">
          <Link href="/">{t.notFound.action}</Link>
        </Button>
      }
    />
  );
}
