"use client";

import { useCallback } from "react";
import {
  getInProgressSessions,
  type InProgressSessions,
} from "@/lib/db/getInProgressSessions";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { useLiveQuery, type LiveQueryState } from "./useLiveQuery";

const NONE: InProgressSessions = { readable: undefined, unreadable: [] };

/**
 * The readable session in progress and any unreadable records, read together
 * so a screen never mixes two moments. Kept live across windows.
 */
export function useInProgressSession(
  db: StorvaDatabase | null,
): LiveQueryState<InProgressSessions> {
  const querier = useCallback(
    () => (db ? getInProgressSessions(db) : Promise.resolve(NONE)),
    [db],
  );
  return useLiveQuery(db ? querier : null);
}
