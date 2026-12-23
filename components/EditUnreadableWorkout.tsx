"use client";

import { useEffect, useRef } from "react";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  unreadableWorkoutDeleteLabel,
  type UnreadableWorkout,
} from "@/lib/domain/classifyWorkoutRecord";
import UnreadableWorkoutItem from "./UnreadableWorkoutItem";

export interface EditUnreadableWorkoutProps {
  db: StorvaDatabase;
  workout: UnreadableWorkout;
  /** Whether this state took the place of an open form. */
  replacedForm: boolean;
  /** Called once the delete has found or made the record gone. */
  onDeleted: () => void;
}

/** The edit screen of a workout that can't be read: no form, only delete. */
export default function EditUnreadableWorkout({
  db,
  workout,
  replacedForm,
  onDeleted,
}: EditUnreadableWorkoutProps) {
  const labelRef = useRef<HTMLParagraphElement>(null);

  // Focus left on the page body went away with the form; focus anywhere else,
  // such as on `Home`, stays.
  useEffect(() => {
    if (replacedForm && document.activeElement === document.body) {
      labelRef.current?.focus();
    }
  }, [replacedForm]);

  return (
    <UnreadableWorkoutItem
      as="div"
      labelRef={labelRef}
      db={db}
      workout={workout}
      deleteLabel={unreadableWorkoutDeleteLabel(1, 1)}
      onGone={(outcome) => {
        // Readable again: the live read brings the form back. No outcome:
        // another window changed the record, and the screen follows it.
        if (outcome === "deleted" || outcome === "not-found") {
          onDeleted();
        }
      }}
    />
  );
}
