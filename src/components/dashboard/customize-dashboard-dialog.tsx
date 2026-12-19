"use client";

import { ArrowDown, ArrowUp, RotateCcw } from "lucide-react";
import { DashboardWidgetIcon } from "@/components/dashboard/dashboard-widget-icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import {
  isDefaultDashboardLayout,
  moveDashboardWidget,
  setDashboardWidgetVisibility,
} from "@/features/dashboard/dashboard-logic";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/formatters";
import { cn } from "@/lib/utils/cn";
import type { DashboardWidgetConfig } from "@/types/domain";

export interface CustomizeDashboardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  layout: DashboardWidgetConfig[];
  onLayoutChange: (layout: DashboardWidgetConfig[]) => void;
  onRestoreDefaults: () => void;
}

export function CustomizeDashboardDialog({
  open,
  onOpenChange,
  layout,
  onLayoutChange,
  onRestoreDefaults,
}: CustomizeDashboardDialogProps) {
  const { dictionary: t } = useLocale();
  const copy = t.pages.overview;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{copy.customizeTitle}</DialogTitle>
          <DialogDescription>{copy.customizeDescription}</DialogDescription>
        </DialogHeader>

        <ul className="space-y-2">
          {layout.map((item, index) => {
            const label = copy.widgetLabels[item.id];
            return (
              <li
                key={item.id}
                className={cn(
                  "flex flex-col gap-3 rounded-2xl border border-border/80 px-3.5 py-3 transition-colors sm:flex-row sm:items-center sm:justify-between",
                  item.visible ? "bg-surface" : "bg-surface-subtle/50"
                )}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-surface-subtle text-ink-secondary">
                    <DashboardWidgetIcon
                      id={item.id}
                      className="h-4 w-4"
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">
                      {label.title}
                    </p>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      {label.description}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end gap-1.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    aria-label={formatMessage(copy.moveWidgetUp, {
                      widget: label.title,
                    })}
                    disabled={index === 0}
                    onClick={() =>
                      onLayoutChange(
                        moveDashboardWidget(layout, item.id, "up")
                      )
                    }
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    aria-label={formatMessage(copy.moveWidgetDown, {
                      widget: label.title,
                    })}
                    disabled={index === layout.length - 1}
                    onClick={() =>
                      onLayoutChange(
                        moveDashboardWidget(layout, item.id, "down")
                      )
                    }
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Switch
                    checked={item.visible}
                    onCheckedChange={(checked) =>
                      onLayoutChange(
                        setDashboardWidgetVisibility(
                          layout,
                          item.id,
                          checked
                        )
                      )
                    }
                    aria-label={formatMessage(copy.toggleWidget, {
                      widget: label.title,
                    })}
                  />
                </div>
              </li>
            );
          })}
        </ul>

        <DialogFooter className="sm:justify-between">
          <Button
            variant="outline"
            onClick={onRestoreDefaults}
            disabled={isDefaultDashboardLayout(layout)}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.restoreDefaults}</span>
          </Button>
          <Button onClick={() => onOpenChange(false)}>
            {t.common.close}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
