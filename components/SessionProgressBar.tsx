import type { SessionExercise } from "@/lib/domain/workoutSession";
import { sessionSetProgress } from "@/lib/domain/sessionSetProgress";
import { colors, radius, spacing } from "@/styles/tokens";

/**
 * The workout's progress, a thin bar in a sticky band at the top of the
 * session view. The band is `spacing.lg` tall: `spacing.sm` padding around a
 * `spacing.sm` track.
 */
export default function SessionProgressBar({
  exercises,
}: {
  exercises: readonly SessionExercise[];
}) {
  const { done, total } = sessionSetProgress(exercises);
  const percent = total === 0 ? 0 : (done / total) * 100;
  return (
    <div
      style={{
        position: "sticky",
        top: 0,
        zIndex: 1,
        background: colors.background,
        padding: `${spacing.sm}px 0`,
        marginBottom: spacing.sm,
      }}
    >
      <div
        role="progressbar"
        aria-label="Workout progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={`${done} of ${total} sets done`}
        style={{
          height: spacing.sm,
          boxSizing: "border-box",
          background: colors.surface,
          border: `1px solid ${colors.borderStrong}`,
          borderRadius: radius.pill,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${percent}%`,
            background: colors.accentWorkouts,
            borderRadius: radius.pill,
          }}
        />
      </div>
    </div>
  );
}
