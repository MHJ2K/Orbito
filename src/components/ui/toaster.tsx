"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "@/lib/i18n/context";
import { cn } from "@/lib/utils/cn";
import { useToastStore, type ToastItem } from "@/stores/toast-store";

function ToastRow({ toast }: { toast: ToastItem }) {
  const t = useTranslation();
  const dismissToast = useToastStore((state) => state.dismissToast);

  useEffect(() => {
    if (toast.durationMs <= 0) return;
    const timer = window.setTimeout(() => {
      dismissToast(toast.id);
    }, toast.durationMs);
    return () => window.clearTimeout(timer);
  }, [toast.id, toast.durationMs, dismissToast]);

  const tone =
    toast.variant === "success"
      ? "success"
      : toast.variant === "danger"
        ? "danger"
        : toast.variant === "warning"
          ? "warning"
          : "info";

  const Icon =
    tone === "success"
      ? CheckCircle2
      : tone === "danger" || tone === "warning"
        ? AlertCircle
        : Info;

  return (
    <div
      role="status"
      className="pointer-events-auto relative flex w-full max-w-sm animate-toast-in items-start gap-3 overflow-hidden rounded-2xl border border-border bg-elevated p-4 pe-3 text-start shadow-lift"
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0 start-0 w-1",
          tone === "success" && "bg-success",
          tone === "danger" && "bg-danger",
          tone === "warning" && "bg-warning",
          tone === "info" && "bg-accent"
        )}
      />
      <span
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]",
          tone === "success" && "bg-success-soft text-success",
          tone === "danger" && "bg-danger-soft text-danger",
          tone === "warning" && "bg-warning-soft text-warning",
          tone === "info" && "bg-accent-soft text-accent-soft-text"
        )}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-sm font-semibold leading-snug text-ink">
          {toast.title}
        </p>
        {toast.description ? (
          <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
            {toast.description}
          </p>
        ) : null}
      </div>
      {toast.action ? (
        <button
          type="button"
          onClick={() => {
            toast.action?.onClick();
            dismissToast(toast.id);
          }}
          className="shrink-0 rounded-lg bg-accent-soft px-2.5 py-1.5 text-xs font-semibold text-accent-soft-text transition-colors hover:bg-accent-soft/70"
        >
          {toast.action.label}
        </button>
      ) : null}
      <button
        type="button"
        aria-label={t.common.dismiss}
        onClick={() => dismissToast(toast.id)}
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

export function Toaster() {
  const toasts = useToastStore((state) => state.toasts);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex flex-col items-end gap-2 md:inset-x-auto md:bottom-6 md:end-6"
    >
      {toasts.map((toast) => (
        <ToastRow key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
