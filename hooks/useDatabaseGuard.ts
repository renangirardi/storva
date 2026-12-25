"use client";

import { useCallback, useEffect, useState } from "react";
import {
  openStorvaDatabase,
  type DatabaseOpenResult,
} from "@/lib/db/openStorvaDatabase";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { logEvent } from "@/lib/platform/logEvent";

export type DatabaseGuardState =
  | { status: "opening" }
  | DatabaseOpenResult
  | { status: "updated-elsewhere" }
  | { status: "closed-by-browser" };

export interface DatabaseGuard {
  state: DatabaseGuardState;
  /** Opens the database again (the `Check again` action). */
  retry: () => void;
}

export function useDatabaseGuard(): DatabaseGuard {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<DatabaseGuardState>({
    status: "opening",
  });

  useEffect(() => {
    let active = true;
    const db = new StorvaDatabase();

    void openStorvaDatabase(db, {
      onVersionChange: () => {
        if (active) {
          setState({ status: "updated-elsewhere" });
        }
      },
      onClosedByBrowser: () => {
        if (active) {
          logEvent("error", "Database closed by the browser");
          setState({ status: "closed-by-browser" });
        }
      },
    }).then((result) => {
      if (!active) {
        return;
      }
      if (result.status === "failed") {
        logEvent("error", "Database open failed", {
          errorName: result.errorName,
        });
      }
      setState(result);
    });

    return () => {
      active = false;
      db.close({ disableAutoOpen: true });
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: "opening" });
    setAttempt((current) => current + 1);
  }, []);

  return { state, retry };
}
