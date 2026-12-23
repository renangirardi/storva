"use client";

import { useRef, useState } from "react";
import {
  deleteUnreadableExercise,
  type DeleteUnreadableExerciseResult,
} from "@/lib/db/deleteExercise";
import { findExerciseDeleteBlockers } from "@/lib/db/findExerciseDeleteBlockers";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  DELETE_FAILED_MESSAGE,
  describeUnreadableDeleteBlockers,
  isDeleteBlocked,
} from "@/lib/domain/exerciseDeleteBlockers";
import { logEvent } from "@/lib/platform/logEvent";

/** How a confirmed delete ended when the record is no longer unreadable. */
export type UnreadableDeleteOutcome = Exclude<
  DeleteUnreadableExerciseResult["status"],
  "blocked"
>;

/**
 * The delete flow of one unreadable exercise: blocker check, confirmation,
 * delete. `onGone` is called when the record is leaving the unreadable state.
 */
export function useUnreadableExerciseDelete(
  db: StorvaDatabase,
  key: IDBValidKey,
  onGone: (outcome: UnreadableDeleteOutcome) => void,
) {
  const [messages, setMessages] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  // State updates are not synchronous, so a fast double tap could pass a
  // `busy` check twice; the ref closes that gap.
  const busyRef = useRef(false);

  async function run(action: () => Promise<void>) {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      await action();
    } catch (error) {
      logEvent("error", "Deleting an exercise failed", {
        errorName: error instanceof Error ? error.name : "Error",
      });
      setConfirming(false);
      setMessages([DELETE_FAILED_MESSAGE]);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  // Only decides whether to ask; the delete checks again in its transaction.
  const request = () =>
    run(async () => {
      const blockers = await findExerciseDeleteBlockers(db, key);
      const blocked = isDeleteBlocked(blockers);
      setMessages(blocked ? describeUnreadableDeleteBlockers(blockers) : []);
      setConfirming(!blocked);
    });

  const confirm = () =>
    run(async () => {
      const result = await deleteUnreadableExercise(db, key);
      // A deleted item keeps its dialog until it leaves the screen.
      if (result.status !== "deleted") {
        setConfirming(false);
      }
      if (result.status === "blocked") {
        setMessages(describeUnreadableDeleteBlockers(result.blockers));
        return;
      }
      // Gone or readable again also means the item is no longer unreadable.
      onGone(result.status);
    });

  const cancel = () => setConfirming(false);
  return { messages, confirming, busy, request, confirm, cancel };
}
