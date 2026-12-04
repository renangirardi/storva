"use client";

import { useEffect, useState } from "react";

// Module state on purpose (workout-history scope item 9): the notice lives
// only in this page load, is never stored, and survives one client-side
// navigation from the detail page to `/history`.
let pendingNotice = false;

/** Called by the detail page right before it navigates to `/history`. */
export function markHistoryEntryDeleted(): void {
  pendingNotice = true;
}

/**
 * Whether `/history` shows `Deleted from history.`: true when this visit
 * followed a delete. It stays until the user leaves `/history`.
 */
export function useHistoryDeletedNotice(): boolean {
  const [shown] = useState(() => pendingNotice);
  useEffect(() => {
    pendingNotice = false;
  }, []);
  return shown;
}
