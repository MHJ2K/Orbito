"use client";

import { ArchiveRestore, Download, Info, Upload } from "lucide-react";
import { useTheme } from "next-themes";
import { useRef, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getTodayISODate, formatLocalizedTimestamp } from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { formatMessage, formatNumber } from "@/lib/i18n/formatters";
import {
  exportOrbitoBackup,
  importOrbitoBackup,
  validateOrbitoBackup,
} from "@/lib/storage/backup";
import { getLocalizedStorageError } from "@/lib/storage/error-messages";
import { useToastStore } from "@/stores/toast-store";
import type { OrbitoBackup } from "@/types/domain";

const MAX_BACKUP_FILE_BYTES = 50 * 1024 * 1024;

function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === "function") {
    return file.text();
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === "string" ? reader.result : "");
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error("Unable to read backup file."));
    };
    reader.readAsText(file);
  });
}

export interface BackupCardProps {
  /** Called after a validated backup has replaced the local dataset. */
  onDataReplaced: () => void;
}

export function BackupCard({ onDataReplaced }: BackupCardProps) {
  const { locale, dictionary: t, setLocale } = useLocale();
  const { setTheme } = useTheme();
  const showToast = useToastStore((state) => state.showToast);
  const copy = t.pages.settings;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingBackup, setPendingBackup] = useState<OrbitoBackup | null>(null);

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    setImportError(null);

    try {
      const result = await exportOrbitoBackup();
      if (!result.ok) {
        showToast({
          title: copy.exportErrorToast,
          description: getLocalizedStorageError(result.error.code, t.storage),
          variant: "danger",
        });
        return;
      }

      const blob = new Blob([JSON.stringify(result.data, null, 2)], {
        type: "application/json",
      });
      const objectUrl = URL.createObjectURL(blob);
      try {
        const anchor = document.createElement("a");
        anchor.href = objectUrl;
        anchor.download = `orbito-backup-${getTodayISODate()}.json`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      } finally {
        URL.revokeObjectURL(objectUrl);
      }

      showToast({
        title: copy.exportSuccessToast,
        variant: "success",
      });
    } catch {
      showToast({
        title: copy.exportErrorToast,
        variant: "danger",
      });
    } finally {
      setExporting(false);
    }
  };

  const handleFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setImportError(null);

    if (file.size > MAX_BACKUP_FILE_BYTES) {
      setImportError(copy.importTooLarge);
      return;
    }

    let text: string;
    try {
      text = await readFileAsText(file);
    } catch {
      setImportError(copy.importReadError);
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      setImportError(copy.importInvalidJson);
      return;
    }

    const validation = validateOrbitoBackup(parsed);
    if (!validation.ok) {
      setImportError(
        validation.error.code === "VALIDATION_ERROR" &&
          validation.error.message.includes("newer than supported")
          ? copy.importTooNew
          : copy.importInvalidBackup
      );
      return;
    }

    setPendingBackup(validation.data);
  };

  const handleConfirmImport = async () => {
    if (!pendingBackup || importing) return;
    const backup = pendingBackup;
    setImporting(true);

    const result = await importOrbitoBackup(backup);
    setImporting(false);
    setPendingBackup(null);

    if (!result.ok) {
      const message = getLocalizedStorageError(result.error.code, t.storage);
      setImportError(message);
      showToast({
        title: copy.importErrorToast,
        description: message,
        variant: "danger",
      });
      return;
    }

    const importedPreferences = result.data.preferences;
    const importedDictionary = getDictionary(importedPreferences.locale);
    setTheme(importedPreferences.theme);
    setLocale(importedPreferences.locale);
    onDataReplaced();
    showToast({
      title: importedDictionary.pages.settings.importSuccessToast,
      variant: "success",
    });
  };

  const previewCounts = pendingBackup
    ? [
        {
          key: "tasks",
          label: copy.importCounts.tasks,
          count: pendingBackup.data.tasks.length,
        },
        {
          key: "projects",
          label: copy.importCounts.projects,
          count: pendingBackup.data.projects.length,
        },
        {
          key: "habits",
          label: copy.importCounts.habits,
          count: pendingBackup.data.habits.length,
        },
        {
          key: "checkIns",
          label: copy.importCounts.checkIns,
          count: pendingBackup.data.habitCompletions.length,
        },
        {
          key: "events",
          label: copy.importCounts.events,
          count: pendingBackup.data.calendarEvents.length,
        },
        {
          key: "notes",
          label: copy.importCounts.notes,
          count: pendingBackup.data.notes.length,
        },
        {
          key: "tags",
          label: copy.importCounts.tags,
          count: pendingBackup.data.tags.length,
        },
      ]
    : [];

  return (
    <Card aria-labelledby="settings-backup-heading">
      <CardContent className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-warning-soft text-warning">
              <ArchiveRestore className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="settings-backup-heading"
                className="font-display text-lg font-semibold tracking-tight text-ink"
              >
                {copy.backupSectionTitle}
              </h2>
              <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-secondary">
                {copy.backupSectionDescription}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button
              variant="secondary"
              onClick={() => void handleExport()}
              disabled={exporting}
              aria-busy={exporting || undefined}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{exporting ? copy.exportingLabel : copy.exportAction}</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{copy.importAction}</span>
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              aria-label={copy.importFileLabel}
              tabIndex={-1}
              onChange={(event) => void handleFileSelected(event)}
            />
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl bg-surface-subtle/50 px-3.5 py-3 text-xs leading-relaxed text-ink-secondary">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
          <p>{copy.importHint}</p>
        </div>

        {importError ? (
          <div
            role="alert"
            className="rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-3 text-xs leading-relaxed text-danger"
          >
            {importError}
          </div>
        ) : null}
      </CardContent>

      <Dialog
        open={pendingBackup !== null}
        onOpenChange={(open) => {
          if (!open && !importing) setPendingBackup(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{copy.importConfirmTitle}</DialogTitle>
            <DialogDescription>
              {pendingBackup
                ? formatMessage(copy.importConfirmDescription, {
                    date: formatLocalizedTimestamp(
                      pendingBackup.exportedAt,
                      locale
                    ),
                  })
                : ""}
            </DialogDescription>
          </DialogHeader>

          {pendingBackup ? (
            <div className="space-y-3">
              <div className="rounded-2xl border border-border/70 bg-surface-subtle/50 p-4">
                <p
                  id="import-preview-heading"
                  className="text-xs font-medium text-ink-secondary"
                >
                  {copy.importPreviewLabel}
                </p>
                <dl
                  aria-labelledby="import-preview-heading"
                  className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2"
                >
                  {previewCounts.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2"
                    >
                      <dt className="text-ink-secondary">{item.label}</dt>
                      <dd className="font-medium tabular-nums text-ink">
                        {formatNumber(item.count, locale)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
              <p className="text-xs leading-relaxed text-ink-secondary">
                {copy.importConfirmWarning}
              </p>
            </div>
          ) : null}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setPendingBackup(null)}
              disabled={importing}
            >
              {t.common.cancel}
            </Button>
            <Button
              variant="danger"
              disabled={importing}
              aria-busy={importing || undefined}
              onClick={() => void handleConfirmImport()}
            >
              {copy.importConfirmAction}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
