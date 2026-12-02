"use client";

import { useCallback } from "react";
import { getSessionExpiryNotice } from "@/lib/db/getSessionExpiryNotice";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { SessionExpiryNotice } from "@/lib/domain/sessionExpiryNotice";
import { useLiveQuery, type LiveQueryState } from "./useLiveQuery";

/** The undismissed expiry notice, or `undefined`, kept live. */
export function useSessionExpiryNotice(
  db: StorvaDatabase | null,
): LiveQueryState<SessionExpiryNotice | undefined> {
  const querier = useCallback(
    () => (db ? getSessionExpiryNotice(db) : Promise.resolve(undefined)),
    [db],
  );
  return useLiveQuery(db ? querier : null);
}
