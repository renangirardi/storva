"use client";

import { useCallback } from "react";
import { listHistoryEntries } from "@/lib/db/listHistoryEntries";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { HistoryEntry } from "@/lib/domain/historyEntry";
import { useLiveQuery, type LiveQueryState } from "./useLiveQuery";

/** Every history entry in list order, kept live across windows. */
export function useHistoryEntries(
  db: StorvaDatabase | null,
): LiveQueryState<HistoryEntry[]> {
  const querier = useCallback(
    () => (db ? listHistoryEntries(db) : Promise.resolve([])),
    [db],
  );
  return useLiveQuery(db ? querier : null);
}
