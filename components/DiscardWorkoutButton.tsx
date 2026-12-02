"use client";

import { discardWorkoutSession } from "@/lib/db/discardWorkoutSession";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { SESSION_MESSAGES } from "@/lib/domain/workoutSession";
import ConfirmedDiscardButton from "./ConfirmedDiscardButton";

export interface DiscardWorkoutButtonProps {
  db: StorvaDatabase;
  sessionId: string;
  /** Called once this tap deleted the session. */
  onDiscarded?: () => void;
}

/**
 * `Discard workout` (Feature Brief scope item 7), on Home and on `/session`:
 * confirmed in a dialog, then a permanent delete. Nothing is kept in history
 * and no exercise changes.
 */
export default function DiscardWorkoutButton({
  db,
  sessionId,
  onDiscarded,
}: DiscardWorkoutButtonProps) {
  return (
    <ConfirmedDiscardButton
      confirmation={SESSION_MESSAGES.discardConfirmation}
      discard={async () =>
        (await discardWorkoutSession(db, sessionId)).status === "discarded"
      }
      onDiscarded={onDiscarded}
    />
  );
}
