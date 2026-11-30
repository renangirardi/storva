"use client";

import { liveQuery } from "dexie";
import { useEffect, useState } from "react";
import { logEvent } from "@/lib/platform/logEvent";

export type LiveQueryState<T> =
  { status: "loading" } | { status: "ready"; value: T } | { status: "failed" };

interface Snapshot<T> {
  querier: () => Promise<T>;
  state: LiveQueryState<T>;
}

/**
 * Subscribes to a Dexie live query, so the result follows every change to the
 * tables it reads, including writes from another storva window. `querier`
 * must be stable (wrap it in `useCallback`): a new function restarts the
 * query. `null` means "nothing to query yet".
 */
export function useLiveQuery<T>(
  querier: (() => Promise<T>) | null,
): LiveQueryState<T> {
  const [snapshot, setSnapshot] = useState<Snapshot<T> | null>(null);

  useEffect(() => {
    if (!querier) {
      return;
    }
    const subscription = liveQuery(querier).subscribe({
      next: (value) =>
        setSnapshot({ querier, state: { status: "ready", value } }),
      error: (error: unknown) => {
        logEvent("error", "Live query failed", {
          errorName: error instanceof Error ? error.name : "Error",
        });
        setSnapshot({ querier, state: { status: "failed" } });
      },
    });
    return () => subscription.unsubscribe();
  }, [querier]);

  // A result produced by an earlier querier must not show for the new one.
  if (!querier || snapshot?.querier !== querier) {
    return { status: "loading" };
  }
  return snapshot.state;
}
