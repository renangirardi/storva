import type { CSSProperties } from "react";
import { formatSessionRest } from "@/lib/domain/formatRestSeconds";
import type { SessionExercise } from "@/lib/domain/workoutSession";
import { colors, radius, spacing } from "@/styles/tokens";

export interface SessionExerciseProgressProps {
  entry: SessionExercise;
  /** Whether this is the session's current exercise (`findCurrentExerciseIndex`). */
  current: boolean;
}

/** A small outlined marker after the progress text: `Done` or `Current`. */
function pillStyle(borderColor: string): CSSProperties {
  return {
    paddingInline: spacing.sm,
    border: `1px solid ${borderColor}`,
    borderRadius: radius.pill,
    fontWeight: 600,
  };
}

/**
 * The line under an exercise's heading: how many sets are done, its rest
 * (read-only; Edit exercise changes it), then the `Current` and `Done`
 * markers (docs/features/session-rest-read-only.md).
 */
export default function SessionExerciseProgress({
  entry,
  current,
}: SessionExerciseProgressProps) {
  const doneCount = entry.sets.filter((set) => set.done).length;
  return (
    <p
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: spacing.sm,
        margin: 0,
        marginBottom: spacing.sm,
      }}
    >
      <span>
        {doneCount} of {entry.sets.length} sets done
      </span>
      <span style={{ fontStyle: "italic", color: colors.textMuted }}>
        {formatSessionRest(entry.restSec)}
      </span>
      {current && (
        <span
          style={{ ...pillStyle(colors.accentWorkouts), color: colors.text }}
        >
          Current
        </span>
      )}
      {entry.done && <span style={pillStyle(colors.text)}>Done</span>}
    </p>
  );
}
