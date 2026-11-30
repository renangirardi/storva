import type { StoragePersistenceState } from "@/lib/domain/storagePersistenceState";

export type StoragePersistenceApi = Partial<
  Pick<StorageManager, "persisted" | "persist">
>;

/**
 * Asks for persistent storage only when it is not already granted. Chrome
 * grants or denies silently from engagement heuristics, so asking on every
 * launch is free and picks up a later grant. A missing API or a call that
 * throws counts as not persisted.
 */
export async function checkStoragePersistence(
  storage: StoragePersistenceApi | undefined,
  now: Date,
): Promise<StoragePersistenceState> {
  const checkedAt = now.toISOString();

  if (
    typeof storage?.persisted !== "function" ||
    typeof storage.persist !== "function"
  ) {
    return { persisted: false, supported: false, checkedAt };
  }

  try {
    const persisted = (await storage.persisted()) || (await storage.persist());
    return { persisted, supported: true, checkedAt };
  } catch {
    return { persisted: false, supported: true, checkedAt };
  }
}
