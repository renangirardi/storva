import Link from "next/link";
import { primaryLinkButtonStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import Icon from "./Icon";

/**
 * Home's `Start a workout` when no workout can be started: none exist (offer
 * `New workout`) or all are archived (point to `Workouts`, where they can be
 * unarchived), per the workout-archive Feature Brief, scope item 4.
 */
export default function NoStartableWorkouts({
  hasWorkouts,
}: {
  hasWorkouts: boolean;
}) {
  return (
    <>
      <p style={{ margin: 0, marginBottom: spacing.sm }}>
        {hasWorkouts ? "All your workouts are archived." : "No workouts yet."}
      </p>
      <Link
        href={hasWorkouts ? "/workouts" : "/workouts/new"}
        style={primaryLinkButtonStyle}
      >
        {hasWorkouts ? (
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
