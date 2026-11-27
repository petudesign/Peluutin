// Browser storage can refuse reads (storage disabled) and writes (quota full, private mode).
// Every access goes through here so a refusal never crashes the app, and the UI can tell the user.

type FailureListener = (failing: boolean) => void;

const failingKeys = new Set<string>();
const listeners = new Set<FailureListener>();

const setFailing = (key: string, failed: boolean) => {
  const wasFailing = failingKeys.size > 0;
  if (failed) failingKeys.add(key);
  else failingKeys.delete(key);
  const isFailing = failingKeys.size > 0;
  if (wasFailing !== isFailing) listeners.forEach((listener) => listener(isFailing));
};

/** Calls the listener whenever saving starts or stops failing. Returns an unsubscribe function. */
export function onStorageFailureChange(listener: FailureListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isStorageFailing(): boolean {
  return failingKeys.size > 0;
}

export function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Returns false when the browser refused to save; the caller's in-memory state stays as it is. */
export function writeStorage(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    setFailing(key, false);
    return true;
  } catch (error) {
    console.warn(`Peluutin could not save "${key}" to browser storage.`, error);
    setFailing(key, true);
    return false;
  }
}

export function removeStorage(key: string): void {
  try {
    localStorage.removeItem(key);
    setFailing(key, false);
  } catch {
    // Nothing to do: a key that cannot be removed is also not being written.
  }
}

export const unreadableStorageKey = (key: string) => `${key}-unreadable`;

/**
 * Keeps a copy of stored data that could not be read in full, before the app saves over it.
 * The first copy is kept, because later ones would only hold what the app managed to save.
 */
export function preserveUnreadable(key: string, raw: string): void {
  const copyKey = unreadableStorageKey(key);
  if (readStorage(copyKey) !== null) return;
  console.warn(`Peluutin could not read all of "${key}"; the original is kept in "${copyKey}".`);
  try {
    localStorage.setItem(copyKey, raw);
  } catch (error) {
    console.warn(`Peluutin could not keep a copy of "${key}".`, error);
  }
}
