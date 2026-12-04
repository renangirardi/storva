import { formatHistoryDurationLine } from "@/lib/domain/formatHistoryEntry";
import { formatSessionStarted } from "@/lib/domain/formatSessionDate";
import type { FinishedSession } from "@/lib/domain/workoutSession";
import { wrapTextStyle } from "@/styles/controls";
import HistoryExerciseSection from "./HistoryExerciseSection";

export interface HistorySessionDetailProps {
  session: FinishedSession;
}

const lineStyle = { margin: 0, ...wrapTextStyle };

/** A readable history entry's snapshot (workout-history scope items 4, 4a). */
export default function HistorySessionDetail({
  session,
}: HistorySessionDetailProps) {
  const durationLine = formatHistoryDurationLine(session);
  return (
    <>
      <p style={{ ...lineStyle, fontWeight: 600 }}>{session.workoutName}</p>
      <p style={lineStyle}>{formatSessionStarted(session.startedAt)}</p>
      {durationLine && <p style={lineStyle}>{durationLine}</p>}
      {session.exercises.map((entry) => (
        <HistoryExerciseSection key={entry.exerciseId} entry={entry} />
      ))}
    </>
  );
}
