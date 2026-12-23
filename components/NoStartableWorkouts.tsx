import Link from "next/link";
import type { WorkoutLibrary } from "@/lib/db/listWorkouts";
import { noActiveWorkoutsText } from "@/lib/domain/classifyWorkoutRecord";
import { primaryLinkButtonStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import Icon from "./Icon";

/**
 * Home's `Start a workout` when no workout can be started: with none readable,
 * offer `New workout`; with all of them archived, point to `Workouts`, where
 * they can be unarchived (workout-archive scope item 4). The text also says
 * when some are unreadable (unreadable-workout-start scope item 2).
 */
export default function NoStartableWorkouts({
  library: { readable, unreadable },
}: {
  library: WorkoutLibrary;
}) {
  const allArchived = readable.length > 0;
  return (
    <>
      <p style={{ margin: 0, marginBottom: spacing.sm }}>
        {noActiveWorkoutsText(readable.length, unreadable.length)}
      </p>
      <Link
        href={allArchived ? "/workouts" : "/workouts/new"}
        style={primaryLinkButtonStyle}
      >
        {allArchived ? (
          "Workouts"
        ) : (
          <>
            <Icon name="add" />
            New workout
          </>
        )}
      </Link>
    </>
  );
}
