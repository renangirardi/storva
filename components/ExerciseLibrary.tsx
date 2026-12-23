"use client";

import { useId, useMemo } from "react";
import { useFocusAfterRemoval } from "@/hooks/useFocusAfterRemoval";
import type { ExerciseLibrary as Library } from "@/lib/db/listExercises";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { UNREADABLE_EXERCISE_TEXT } from "@/lib/domain/classifyExerciseRecord";
import type { MuscleGroup } from "@/lib/domain/muscleGroup";
import { recordKeyId } from "@/lib/domain/recordKeyId";
import FilteredExerciseList from "./FilteredExerciseList";
import UnreadableExercisesSection from "./UnreadableExercisesSection";

export interface ExerciseLibraryProps {
  db: StorvaDatabase;
  library: Library;
  muscleGroups: readonly MuscleGroup[] | undefined;
}

/** The loaded library: the unreadable exercises first, then the rest. */
export default function ExerciseLibrary({
  db,
  library: { readable, unreadable },
  muscleGroups,
}: ExerciseLibraryProps) {
  const id = useId();
  const presentIds = useMemo(
    () => unreadable.map(({ key }) => recordKeyId(key)),
    [unreadable],
  );
  // The order focus falls back in after a delete.
  const targetIds = useMemo(
    () => [`${id}heading`, `${id}filter`, `${id}empty`],
    [id],
  );
  const onGone = useFocusAfterRemoval(presentIds, targetIds);
  const [headingId, filterId, emptyId] = targetIds;

  if (readable.length === 0 && unreadable.length === 0) {
    return (
      <p id={emptyId} tabIndex={-1} style={{ margin: 0 }}>
        No exercises yet.
      </p>
    );
  }

  return (
    <>
      {unreadable.length > 0 && (
        <UnreadableExercisesSection
          db={db}
          exercises={unreadable}
          headingId={headingId}
          onGone={onGone}
        />
      )}
      {readable.length === 0 ? (
        <p style={{ margin: 0 }}>{UNREADABLE_EXERCISE_TEXT.noOthers}</p>
      ) : (
        <FilteredExerciseList
          exercises={readable}
          muscleGroups={muscleGroups}
          filterId={filterId}
        />
      )}
    </>
  );
}
