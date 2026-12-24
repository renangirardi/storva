"use client";

import { useEffect, useRef, useState } from "react";
import { deleteUnreadableWorkout } from "@/lib/db/deleteWorkout";
import { isWorkoutInProgress } from "@/lib/db/isWorkoutInProgress";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  WORKOUT_DELETE_FAILED_MESSAGE,
  WORKOUT_IN_PROGRESS_DELETE_MESSAGE,
} from "@/lib/domain/workoutDeleteBlockers";
import { logEvent } from "@/lib/platform/logEvent";

/** How the record left the unreadable state, as far as the delete saw. */
export type UnreadableWorkoutDeleteOutcome =
  "deleted" | "not-found" | "readable";

/**
 * Reports an item that leaves the screen with its dialog still open (another
 * window removed or repaired the record): the dialog goes with it, so it can't
 * hand focus back itself.
 */
function useReportUnmountWhileOpen(open: boolean, report: () => void) {
  const latestRef = useRef({ open, report });
  useEffect(() => {
    latestRef.current = { open, report };
  });
  useEffect(
    () => () => {
      if (latestRef.current.open) {
        latestRef.current.report();
      }
    },
    [],
  );
}

/**
 * The item's alert. Where `noSessionLeft` turns true (Home, after a discard),
 * the in-progress block no longer applies and is cleared, so it can't come back
 * with a later session.
 */
function useDeleteMessage(noSessionLeft: boolean) {
  const [message, setMessage] = useState<string | null>(null);
  const [previous, setPrevious] = useState(noSessionLeft);
  if (previous !== noSessionLeft) {
    setPrevious(noSessionLeft);
    if (noSessionLeft && message === WORKOUT_IN_PROGRESS_DELETE_MESSAGE) {
      setMessage(null);
    }
  }
  return [message, setMessage] as const;
}

/**
 * One action at a time: `onFailure` shows what went wrong after it is logged.
 */
function useGuardedRun(onFailure: () => void) {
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
      logEvent("error", "Deleting a workout failed", {
        errorName: error instanceof Error ? error.name : "Error",
      });
      onFailure();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return { busy, run };
}

/**
 * The delete flow of one unreadable workout: in-progress check, confirmation,
 * delete. `onGone` is called when the record is leaving the unreadable state,
 * with no outcome when the item just left the screen with its dialog open;
 * `noSessionLeft` says there is known to be no session in progress at all.
 */
export function useUnreadableWorkoutDelete(
  db: StorvaDatabase,
  key: IDBValidKey,
  onGone: (outcome?: UnreadableWorkoutDeleteOutcome) => void,
  noSessionLeft = false,
) {
  const [message, setMessage] = useDeleteMessage(noSessionLeft);
  const [confirming, setConfirming] = useState(false);
  useReportUnmountWhileOpen(confirming, onGone);
  const { busy, run } = useGuardedRun(() => {
    setConfirming(false);
    setMessage(WORKOUT_DELETE_FAILED_MESSAGE);
  });

  // Only decides whether to ask; the delete checks again in its transaction.
  const request = () =>
    run(async () => {
      const blocked = await isWorkoutInProgress(db, key);
      setMessage(blocked ? WORKOUT_IN_PROGRESS_DELETE_MESSAGE : null);
      setConfirming(!blocked);
    });

  const confirm = () =>
    run(async () => {
      const result = await deleteUnreadableWorkout(db, key);
      // A deleted item keeps its dialog until it leaves the screen.
      if (result.status !== "deleted") {
        setConfirming(false);
      }
      if (result.status === "in-progress") {
        setMessage(WORKOUT_IN_PROGRESS_DELETE_MESSAGE);
        return;
      }
      // Gone or readable again also means the item is no longer unreadable.
      onGone(result.status);
    });

  const cancel = () => setConfirming(false);
  return { message, confirming, busy, request, confirm, cancel };
}
