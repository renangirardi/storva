import type { StoragePersistenceState } from "./storagePersistenceState";

/**
 * `null` means this launch's check has not finished yet: the warning stays
 * hidden rather than flashing before the result is known.
 */
export function shouldShowPersistenceWarning(
  state: StoragePersistenceState | null,
): boolean {
  return state !== null && !state.persisted;
}
