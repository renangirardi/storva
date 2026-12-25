"use client";

import { useRef, useState } from "react";
import {
  deleteHistoryEntry,
  deleteUnreadableHistoryEntry,
} from "@/lib/db/deleteHistoryEntry";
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

/**
 * The open dialog, remembering whether the entry was unreadable when it opened.
 * It closes when a repair of such an entry arrives, so that the user sees the
 * sets before deleting them (unreadable-session-records scope item 6).
 */
function useDeleteDialog(readable: boolean, busy: boolean) {
  const [asked, setAsked] = useState<{ unreadable: boolean } | null>(null);
  if (asked?.unreadable && readable && !busy) {
    setAsked(null);
  }
  return {
    confirming: asked !== null,
    askedUnreadable: asked?.unreadable ?? false,
    open: () => setAsked({ unreadable: !readable }),
    close: () => setAsked(null),
  };
}

function logDeleteFailure(error: unknown) {
  logEvent("error", "Deleting a history entry failed", {
    errorName: error instanceof Error ? error.name : "Error",
  });
}

export function useHistoryEntryDelete(
  db: StorvaDatabase,
  key: IDBValidKey,
  readable: boolean,
  { onDeleted, onNotFound }: HistoryEntryDeleteCallbacks,
): HistoryEntryDelete {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const dialog = useDeleteDialog(readable, busy);
  // State updates are async; the ref stops a second tap in the same frame.
  const busyRef = useRef(false);

  async function confirm() {
    // A repair closes the dialog a moment before its buttons leave the screen.
    if (busyRef.current || !dialog.confirming) {
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      const remove = dialog.askedUnreadable
        ? deleteUnreadableHistoryEntry
        : deleteHistoryEntry;
      const { status } = await remove(db, key);
      dialog.close();
      if (status === "deleted") {
        onDeleted();
      } else if (status === "not-found") {
        onNotFound();
      }
    } catch (error) {
      logDeleteFailure(error);
      dialog.close();
      setFailed(true);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return {
    confirming: dialog.confirming,
    busy,
    failed,
    ask: () => {
      if (busy) return;
      setFailed(false);
      dialog.open();
    },
    cancel: dialog.close,
    confirm,
  };
}
