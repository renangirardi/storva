"use client";

import { useCallback, useId, useMemo, useRef } from "react";
import { useFocusAfterRemoval } from "@/hooks/useFocusAfterRemoval";
import { useWorkoutLibrary } from "@/hooks/useWorkoutList";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { UnreadableWorkout } from "@/lib/domain/classifyWorkoutRecord";
import { recordKeyId } from "@/lib/domain/recordKeyId";
import { spacing } from "@/styles/tokens";
import UnreadableWorkoutsSection from "./UnreadableWorkoutsSection";

export interface HomeUnreadableWorkoutsProps {
  db: StorvaDatabase;
  /** No session in progress at all, readable or not. */
  noSessionLeft: boolean;
}

const NONE: UnreadableWorkout[] = [];

/**
 * `Unreadable workouts` on Home, placed between the session in progress and
 * `Start a workout`. It stays mounted while empty, so an open dialog survives a
 * session starting or ending, and focus can move on after the last delete: to
 * the heading of the section after it (`Start a workout`), else of the one
 * before it (`Workout in progress`).
 */
export default function HomeUnreadableWorkouts({
  db,
  noSessionLeft,
}: HomeUnreadableWorkoutsProps) {
  const headingId = useId();
  const areaRef = useRef<HTMLDivElement>(null);
  const library = useWorkoutLibrary(db);
  const workouts = library.status === "ready" ? library.value.unreadable : NONE;
  const presentIds = useMemo(
    () => workouts.map(({ key }) => recordKeyId(key)),
    [workouts],
  );
  const targetIds = useMemo(() => [headingId], [headingId]);
  const neighbourHeading = useCallback(
    () =>
      areaRef.current?.nextElementSibling?.querySelector("h2") ??
      areaRef.current?.previousElementSibling?.querySelector("h2"),
    [],
  );
  const onGone = useFocusAfterRemoval(presentIds, targetIds, neighbourHeading);

  return (
    <div ref={areaRef} data-unreadable-workouts>
      {workouts.length > 0 && (
        <div style={{ marginTop: spacing.lg }}>
          <UnreadableWorkoutsSection
            db={db}
            workouts={workouts}
            headingId={headingId}
            onGone={onGone}
            noSessionLeft={noSessionLeft}
          />
        </div>
      )}
    </div>
  );
}
