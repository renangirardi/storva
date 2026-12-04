"use client";

import { useCallback } from "react";
import { getHistoryEntry } from "@/lib/db/getHistoryEntry";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { HistoryEntry } from "@/lib/domain/historyEntry";
import { useLiveQuery, type LiveQueryState } from "./useLiveQuery";

/**
 * One history entry, kept live: it turns `undefined` if another window
 * deletes it. A missing `id` reads as `undefined` without a database read.
 */
export function useHistoryEntry(
  db: StorvaDatabase | null,
  id: string | null,
): LiveQueryState<HistoryEntry | undefined> {
  const querier = useCallback(
    () => (db && id ? getHistoryEntry(db, id) : Promise.resolve(undefined)),
    [db, id],
  );
  return useLiveQuery(db ? querier : null);
}
