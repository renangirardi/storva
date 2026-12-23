"use client";

import { useEffect, useRef } from "react";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  unreadableDeleteLabel,
  type UnreadableExercise,
} from "@/lib/domain/classifyExerciseRecord";
import UnreadableExerciseItem from "./UnreadableExerciseItem";

export interface EditUnreadableExerciseProps {
  db: StorvaDatabase;
  exercise: UnreadableExercise;
  /** Whether this state took the place of an open form. */
  replacedForm: boolean;
  /** Called once the record is gone from the database. */
  onDeleted: () => void;
}

/** The edit screen of an exercise that can't be read: no form, only delete. */
export default function EditUnreadableExercise({
  db,
  exercise,
  replacedForm,
  onDeleted,
}: EditUnreadableExerciseProps) {
  const labelRef = useRef<HTMLParagraphElement>(null);

  // Focus left on the page body went away with the form; focus anywhere else,
  // such as on `Home`, stays.
  useEffect(() => {
    if (replacedForm && document.activeElement === document.body) {
      labelRef.current?.focus();
    }
  }, [replacedForm]);

  return (
    <UnreadableExerciseItem
      as="div"
      labelRef={labelRef}
      db={db}
      exercise={exercise}
      deleteLabel={unreadableDeleteLabel(1, 1)}
      onGone={(outcome) => {
        // Readable again: stay, and let the live read bring the form back.
        if (outcome !== "readable") {
          onDeleted();
        }
      }}
    />
  );
}
