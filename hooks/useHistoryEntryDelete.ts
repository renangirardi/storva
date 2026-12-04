"use client";

import { useRef, useState } from "react";
import { deleteHistoryEntry } from "@/lib/db/deleteHistoryEntry";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { logEvent } from "@/lib/platform/logEvent";

export interface HistoryEntryDelete {
  confirming: boolean;
  busy: boolean;
  failed: boolean;
  /** `Delete from history`: clears the last failure and asks to confirm. */
  ask: () => void;
  cancel: () => void;
  /** `Delete`: one attempt, however many taps (workout-history scope 9). */
  confirm: () => Promise<void>;
}

export interface HistoryEntryDeleteCallbacks {
  onDeleted: () => void;
  onNotFound: () => void;
}

export function useHistoryEntryDelete(
  db: StorvaDatabase,
  id: string,
  { onDeleted, onNotFound }: HistoryEntryDeleteCallbacks,
): HistoryEntryDelete {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // State updates are async; the ref stops a second tap in the same frame.
  const busyRef = useRef(false);

  async function confirm() {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      const result = await deleteHistoryEntry(db, id);
      setConfirming(false);
      (result.status === "deleted" ? onDeleted : onNotFound)();
    } catch (error) {
      logEvent("error", "Deleting a history entry failed", {
        errorName: error instanceof Error ? error.name : "Error",
      });
      setConfirming(false);
      setFailed(true);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return {
    confirming,
    busy,
    failed,
    ask: () => {
      setFailed(false);
      setConfirming(true);
    },
    cancel: () => setConfirming(false),
    confirm,
  };
}
