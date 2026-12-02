"use client";

import { useEffect, useState } from "react";
import { expireWorkoutSession } from "@/lib/db/expireWorkoutSession";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { logEvent } from "@/lib/platform/logEvent";

async function checkSessionExpiry(db: StorvaDatabase): Promise<void> {
  try {
    await expireWorkoutSession(db, new Date());
  } catch (error) {
    // The session stays in progress and the next check retries it.
    logEvent("error", "Expiring a workout session failed", {
      errorName: error instanceof Error ? error.name : "Error",
    });
  }
}

export interface SessionExpiryCheckOptions {
  /** Check again each time the app becomes visible (the app shell). */
  recheckOnVisible?: boolean;
}

/**
 * Expires a session left from an earlier day (Feature Brief scope item 9).
 * Runs once the database is open, not on a timer. Returns `true` once this
 * mount's first check has finished, successfully or not, so a screen can wait
 * for it instead of briefly offering an expired session.
 */
export function useSessionExpiryCheck(
  db: StorvaDatabase | null,
  { recheckOnVisible = false }: SessionExpiryCheckOptions = {},
): boolean {
  const [checkedDb, setCheckedDb] = useState<StorvaDatabase | null>(null);

  useEffect(() => {
    if (!db) {
      return;
    }
    let active = true;
    void checkSessionExpiry(db).then(() => {
      if (active) {
        setCheckedDb(db);
      }
    });
    if (!recheckOnVisible) {
      return () => {
        active = false;
      };
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void checkSessionExpiry(db);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [db, recheckOnVisible]);

  return db !== null && checkedDb === db;
}
