import type { StoragePersistenceState } from "@/lib/domain/storagePersistenceState";
import type { StorvaDatabase } from "./storvaDatabase";

export const STORAGE_PERSISTENCE_META_KEY = "storagePersistence";

export async function saveStoragePersistence(
  db: StorvaDatabase,
  state: StoragePersistenceState,
): Promise<void> {
  await db.meta.put({ key: STORAGE_PERSISTENCE_META_KEY, value: state });
}
