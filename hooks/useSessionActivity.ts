"use client";

import { liveQuery } from "dexie";
import { useCallback, useEffect, useState } from "react";
import { hasInProgressSession } from "@/lib/db/hasInProgressSession";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { SessionActivity } from "@/lib/domain/shouldShowUpdateBanner";
import type { DatabaseGuardState } from "./useDatabaseGuard";

export interface SessionActivityTracker {
  /** Live: follows session changes in this window and in other windows. */
  activity: SessionActivity;
  /** A fresh read, for decisions that must not rely on a stale value. */
  recheck: () => Promise<SessionActivity>;
}

async function readActivity(db: StorvaDatabase): Promise<SessionActivity> {
  try {
    return (await hasInProgressSession(db)) ? "in-progress" : "idle";
  } catch {
    return "unknown";
  }
}

function activityWithoutDatabase(
  status: DatabaseGuardState["status"],
): SessionActivity {
  return status === "opening" ? "unknown" : "unavailable";
}

export function useSessionActivity(
  guard: DatabaseGuardState,
): SessionActivityTracker {
  const db = guard.status === "open" ? guard.db : null;
  const status = guard.status;
  const [live, setLive] = useState<{
    db: StorvaDatabase;
    activity: SessionActivity;
  } | null>(null);

  useEffect(() => {
    if (!db) {
      return;
    }
    const subscription = liveQuery(() => hasInProgressSession(db)).subscribe({
      next: (inProgress) =>
        setLive({ db, activity: inProgress ? "in-progress" : "idle" }),
      error: () => setLive({ db, activity: "unknown" }),
    });
    return () => subscription.unsubscribe();
  }, [db]);

  let activity: SessionActivity;
  if (!db) {
    activity = activityWithoutDatabase(status);
  } else {
    activity = live?.db === db ? live.activity : "unknown";
  }

  const recheck = useCallback(
    async () => (db ? readActivity(db) : activityWithoutDatabase(status)),
    [db, status],
  );

  return { activity, recheck };
}
