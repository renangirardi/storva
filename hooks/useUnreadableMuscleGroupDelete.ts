"use client";

import { useState } from "react";
import { deleteUnreadableMuscleGroup } from "@/lib/db/deleteMuscleGroup";
import { findMuscleGroupExerciseNames } from "@/lib/db/findMuscleGroupExerciseNames";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { UNREADABLE_MUSCLE_GROUP_TEXT } from "@/lib/domain/classifyMuscleGroupRecord";
import {
  MUSCLE_GROUP_MESSAGES,
  muscleGroupInUseMessage,
} from "@/lib/domain/muscleGroup";
import { logEvent } from "@/lib/platform/logEvent";
import { useGuardedAction } from "./useGuardedAction";
import { useReportUnmountWhileOpen } from "./useReportUnmountWhileOpen";

function inUseMessages(exerciseNames: readonly string[]): string[] {
  return [
    muscleGroupInUseMessage(exerciseNames),
    UNREADABLE_MUSCLE_GROUP_TEXT.notShownOnExercises,
  ];
}

/**
 * The delete flow of one unreadable muscle group: linked exercises check,
 * confirmation, delete. `onGone` is called when the record is leaving the
 * unreadable state.
 */
export function useUnreadableMuscleGroupDelete(
  db: StorvaDatabase,
  key: IDBValidKey,
  onGone: () => void,
) {
  const [messages, setMessages] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const { busy, run } = useGuardedAction();
  useReportUnmountWhileOpen(confirming, onGone);

  const fail = (logMessage: string, error: unknown) => {
    logEvent("error", logMessage, {
      errorName: error instanceof Error ? error.name : "Error",
    });
    setConfirming(false);
    setMessages([MUSCLE_GROUP_MESSAGES.deleteFailed]);
  };

  // Only decides whether to ask; the delete checks again in its transaction.
  const request = () =>
    run(async () => {
      setMessages([]);
      try {
        const names = await findMuscleGroupExerciseNames(db, key);
        if (names.length > 0) {
          setMessages(inUseMessages(names));
        } else {
          setConfirming(true);
        }
      } catch (error) {
        fail("Checking a muscle group failed", error);
      }
    });

  const confirm = () =>
    run(async () => {
      try {
        const result = await deleteUnreadableMuscleGroup(db, key);
        // A deleted item keeps its dialog until it leaves the screen.
        if (result.status !== "deleted") {
          setConfirming(false);
        }
        if (result.status === "in-use") {
          setMessages(inUseMessages(result.exerciseNames));
          return;
        }
        // Gone or readable again also means the item is no longer unreadable.
        onGone();
      } catch (error) {
        fail("Deleting a muscle group failed", error);
      }
    });

  const cancel = () => setConfirming(false);
  return { messages, confirming, busy, request, confirm, cancel };
}
