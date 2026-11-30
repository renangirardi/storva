import { z } from "zod";

/**
 * The persistence check result stored in `meta` under `storagePersistence`.
 * `data-export-import` reads this value for its reminder threshold, so its
 * shape is a contract between the two features.
 */
export const storagePersistenceStateSchema = z.object({
  persisted: z.boolean(),
  /** `false` when `navigator.storage.persisted`/`persist` do not exist. */
  supported: z.boolean(),
  /** ISO 8601. */
  checkedAt: z.iso.datetime(),
});

export type StoragePersistenceState = z.infer<
  typeof storagePersistenceStateSchema
>;
