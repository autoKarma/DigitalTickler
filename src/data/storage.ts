/**
 * Persistent storage (D-177). Without it the browser treats the database as cache it may
 * delete when the device runs low on space ("best effort" storage). With it, only the user
 * can delete it (by clearing the site's data or uninstalling the app).
 */

/** What the app needs of `navigator.storage`; tests pass a fake. */
export interface StorageLike {
  persisted?: () => Promise<boolean>;
  persist?: () => Promise<boolean>;
}

/**
 * - `kept`: the browser has promised to keep the data until the user deletes it.
 * - `notKept`: the browser may still delete it when space runs low.
 * - `unsupported`: the browser can't promise either way.
 */
export type StorageProtection = 'kept' | 'notKept' | 'unsupported';

/** The browser's storage manager, if it has one. */
export function browserStorage(): StorageLike | undefined {
  return typeof navigator === 'undefined' ? undefined : navigator.storage;
}

/** Whether the data is kept for good now, without asking for it. */
export async function storageProtection(
  storage: StorageLike | undefined,
): Promise<StorageProtection> {
  if (typeof storage?.persisted !== 'function') return 'unsupported';
  try {
    return (await storage.persisted()) ? 'kept' : 'notKept';
  } catch {
    return 'notKept';
  }
}

/**
 * Asks the browser to keep the data for good, unless it already does. Safe to call on every
 * open: a browser that has said yes keeps saying yes, and one that said no may say yes later
 * (e.g. once the app is installed, or when asked from a tap).
 */
export async function keepStorage(storage: StorageLike | undefined): Promise<StorageProtection> {
  const now = await storageProtection(storage);
  if (now !== 'notKept' || typeof storage?.persist !== 'function') return now;
  try {
    return (await storage.persist()) ? 'kept' : 'notKept';
  } catch {
    return 'notKept';
  }
}
