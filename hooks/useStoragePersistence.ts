"use client";

import { useEffect, useState } from "react";
import { saveStoragePersistence } from "@/lib/db/saveStoragePersistence";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { StoragePersistenceState } from "@/lib/domain/storagePersistenceState";
import { checkStoragePersistence } from "@/lib/platform/checkStoragePersistence";
import { logEvent } from "@/lib/platform/logEvent";

/**
 * Runs the persistence check once the database is open, so the result can be
 * recorded in `meta`. Returns `null` until this launch's check finishes.
 */
export function useStoragePersistence(
  db: StorvaDatabase | null,
): StoragePersistenceState | null {
  const [state, setState] = useState<StoragePersistenceState | null>(null);

  useEffect(() => {
    if (!db) {
      return;
    }
    let active = true;

    void (async () => {
      const result = await checkStoragePersistence(
        navigator.storage,
        new Date(),
      );
      try {
        await saveStoragePersistence(db, result);
      } catch (error) {
        logEvent("error", "Could not record the storage persistence check", {
          errorName: error instanceof Error ? error.name : "Error",
        });
      }
      if (active) {
        setState(result);
      }
    })();

    return () => {
      active = false;
    };
  }, [db]);

  return state;
}
