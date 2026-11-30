import type { StoragePersistenceState } from "./storagePersistenceState";

export type PersistenceStatus = "granted" | "not-granted" | "not-supported";

export function persistenceStatus(
  state: StoragePersistenceState,
): PersistenceStatus {
  if (state.persisted) {
    return "granted";
  }
  return state.supported ? "not-granted" : "not-supported";
}
