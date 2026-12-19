export type StorageErrorCode =
  | "IDB_UNAVAILABLE"
  | "QUOTA_EXCEEDED"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "TRANSACTION_FAILED"
  | "UNKNOWN";

export interface StorageError {
  code: StorageErrorCode;
  message: string;
}

export type StorageResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: StorageError };

export function ok<T>(data: T): StorageResult<T> {
  return { ok: true, data };
}

export function err<T = never>(
  code: StorageErrorCode,
  message: string
): StorageResult<T> {
  return { ok: false, error: { code, message } };
}

export function normalizeStorageError(error: unknown): StorageError {
  if (error instanceof DOMException) {
    if (error.name === "QuotaExceededError") {
      return {
        code: "QUOTA_EXCEEDED",
        message: "Browser storage quota has been exceeded.",
      };
    }
    if (
      error.name === "SecurityError" ||
      error.name === "InvalidStateError"
    ) {
      return {
        code: "IDB_UNAVAILABLE",
        message: "IndexedDB is unavailable in this browser context.",
      };
    }
  }

  if (error instanceof Error) {
    if (
      error.name === "DatabaseClosedError" ||
      error.name === "OpenFailedError"
    ) {
      return {
        code: "IDB_UNAVAILABLE",
        message: "Unable to open local IndexedDB database.",
      };
    }
    if (error.name === "QuotaExceededError") {
      return {
        code: "QUOTA_EXCEEDED",
        message: "Browser storage quota has been exceeded.",
      };
    }
    return {
      code: "UNKNOWN",
      message: error.message || "An unexpected storage error occurred.",
    };
  }

  return {
    code: "UNKNOWN",
    message: "An unexpected storage error occurred.",
  };
}

export async function runStorageOp<T>(
  operation: () => Promise<T>
): Promise<StorageResult<T>> {
  try {
    const data = await operation();
    return ok(data);
  } catch (error) {
    return { ok: false, error: normalizeStorageError(error) };
  }
}

/** Aborts a storage transaction with a typed, user-relevant failure. */
export class StorageOpAbort extends Error {
  readonly result: StorageResult<never>;

  constructor(code: StorageErrorCode, message: string) {
    super(message);
    this.name = "StorageOpAbort";
    this.result = err(code, message);
  }
}

/**
 * Runs an operation that performs its own validation and returns typed
 * StorageResults. Throwing a StorageOpAbort inside a Dexie transaction rolls
 * the transaction back while preserving the original error code.
 */
export async function runTypedStorageOp<T>(
  operation: () => Promise<StorageResult<T>>
): Promise<StorageResult<T>> {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof StorageOpAbort) {
      return error.result;
    }
    return { ok: false, error: normalizeStorageError(error) };
  }
}
