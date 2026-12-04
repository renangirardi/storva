import {
  formatHistoryExerciseSummary,
  formatHistorySetLines,
  HISTORY_MESSAGES,
} from "@/lib/domain/formatHistoryEntry";
import type { SessionExercise } from "@/lib/domain/workoutSession";
import { sectionTitleStyle, wrapTextStyle } from "@/styles/controls";
import { colors, spacing } from "@/styles/tokens";

export interface HistoryExerciseSectionProps {
  entry: SessionExercise;
}

const lineStyle = { margin: 0, ...wrapTextStyle };

/** One exercise of a past workout: its done sets only (scope item 4). */
export default function HistoryExerciseSection({
  entry,
}: HistoryExerciseSectionProps) {
  const sets = formatHistorySetLines(entry.sets);
  return (
    <section aria-label={entry.exerciseName} style={{ marginTop: spacing.lg }}>
      <h2 style={{ ...sectionTitleStyle, ...wrapTextStyle }}>
        {entry.exerciseName}
      </h2>
      <p style={{ ...lineStyle, color: colors.textMuted }}>
        {formatHistoryExerciseSummary(entry)}
      </p>
      {sets.length === 0 ? (
        <p style={lineStyle}>{HISTORY_MESSAGES.noSetsDone}</p>
      ) : (
        <ol style={{ margin: 0, paddingLeft: spacing.lg }}>
          {sets.map((set) => (
            <li key={set.id}>{set.text}</li>
          ))}
        </ol>
      )}
    </section>
  );
}
