import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { DirectionalIcon } from "@/components/shared/directional-icon";
import { cn } from "@/lib/utils/cn";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface PageHeaderProps {
  title: string;
  description?: string;
  eyebrow?: string;
  breadcrumbs?: BreadcrumbItem[];
  leading?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  eyebrow,
  breadcrumbs,
  leading,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "mb-7 flex flex-col gap-5 border-b border-border/70 pb-6 sm:mb-8 md:flex-row md:items-end md:justify-between",
        className
      )}
    >
      <div className="flex min-w-0 items-start gap-4">
        {leading ? <div className="shrink-0">{leading}</div> : null}
        <div className="min-w-0">
          {breadcrumbs && breadcrumbs.length > 0 ? (
            <nav
              aria-label="Breadcrumb"
              className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted"
            >
              {breadcrumbs.map((crumb, index) => (
                <span
                  key={`${crumb.label}-${index}`}
                  className="inline-flex items-center gap-1.5"
                >
                  {index > 0 ? (
                    <DirectionalIcon
                      icon={ChevronRight}
                      className="h-3.5 w-3.5 text-ink-muted/70"
                    />
                  ) : null}
                  {crumb.href ? (
                    <Link
                      href={crumb.href}
                      className="rounded-md font-medium transition-colors hover:text-ink"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      className="max-w-56 truncate font-medium text-ink-secondary"
                      dir="auto"
                    >
                      {crumb.label}
                    </span>
                  )}
                </span>
              ))}
            </nav>
          ) : eyebrow ? (
            <p className="eyebrow mb-2.5 flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-accent"
              />
              <span>{eyebrow}</span>
            </p>
          ) : null}

          <h1 className="break-words font-display text-[2rem] font-semibold leading-[1.04] tracking-[-0.035em] text-ink sm:text-[2.45rem]">
            {title}
          </h1>
          {description ? (
            <p
              dir="auto"
              className="mt-2.5 max-w-2xl text-[13.5px] leading-relaxed text-ink-secondary sm:text-sm"
            >
              {description}
            </p>
          ) : null}
        </div>
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {actions}
        </div>
      ) : null}
    </header>
  );
}
