"use client";

import { useId, useMemo } from "react";
import { useFocusAfterRemoval } from "@/hooks/useFocusAfterRemoval";
import type { WorkoutLibrary as Library } from "@/lib/db/listWorkouts";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { noActiveWorkoutsText } from "@/lib/domain/classifyWorkoutRecord";
import { recordKeyId } from "@/lib/domain/recordKeyId";
import type { ExerciseLookup } from "@/lib/domain/resolveWorkoutItems";
import { isWorkoutArchived } from "@/lib/domain/workout";
import ArchivedWorkouts from "./ArchivedWorkouts";
import UnreadableWorkoutsSection from "./UnreadableWorkoutsSection";
import WorkoutRows from "./WorkoutRows";

export interface WorkoutLibraryProps {
  db: StorvaDatabase;
  library: Library;
  lookup: ExerciseLookup;
}

/**
 * The loaded workouts: the unreadable ones first, then the active ones, A-Z,
 * then an `Archived` section.
 */
export default function WorkoutLibrary({
  db,
  library: { readable, unreadable },
  lookup,
}: WorkoutLibraryProps) {
  const id = useId();
  const presentIds = useMemo(
    () => unreadable.map(({ key }) => recordKeyId(key)),
    [unreadable],
  );
  // The order focus falls back in after a delete.
  const targetIds = useMemo(
    () => [`${id}heading`, `${id}first`, `${id}empty`],
    [id],
  );
  const onGone = useFocusAfterRemoval(presentIds, targetIds);
  const [headingId, firstLinkId, emptyId] = targetIds;

  const active = readable.filter((w) => !isWorkoutArchived(w));
  const archived = readable.filter(isWorkoutArchived);

  return (
    <>
      {unreadable.length > 0 && (
        <UnreadableWorkoutsSection
          db={db}
          workouts={unreadable}
          headingId={headingId}
          onGone={onGone}
        />
      )}
      {active.length === 0 ? (
        <p id={emptyId} tabIndex={-1} style={{ margin: 0 }}>
          {noActiveWorkoutsText(readable.length, unreadable.length)}
        </p>
      ) : (
        <WorkoutRows
          workouts={active}
          lookup={lookup}
          firstLinkId={firstLinkId}
        />
      )}
      {archived.length > 0 && (
        <ArchivedWorkouts workouts={archived} lookup={lookup} />
      )}
    </>
  );
}
