import type { TranslationDictionary } from "@/lib/i18n/types";
import type { StorageErrorCode } from "@/lib/storage/errors";

/** Maps storage failure codes to localized, user-facing messages. */
export function getLocalizedStorageError(
  code: StorageErrorCode,
  storageCopy: TranslationDictionary["storage"]
): string {
  switch (code) {
    case "QUOTA_EXCEEDED":
      return storageCopy.errorQuota;
    case "IDB_UNAVAILABLE":
      return storageCopy.errorUnavailable;
    default:
      return storageCopy.errorGeneric;
  }
}
