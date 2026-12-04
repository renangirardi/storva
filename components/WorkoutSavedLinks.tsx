import Link from "next/link";
import { historyEntryPath } from "@/lib/domain/formatHistoryEntry";
import { navLinkStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";

export interface WorkoutSavedLinksProps {
  /** The finished session; without it only `Home` is shown. */
  sessionId?: string;
}

/**
 * The links under `Workout saved.`: `View in history`, then `Home`
 * (workout-history scope item 7, workout-session criterion 18).
 */
export default function WorkoutSavedLinks({
  sessionId,
}: WorkoutSavedLinksProps) {
  return (
    <p
      style={{ margin: 0, display: "flex", flexWrap: "wrap", gap: spacing.md }}
    >
      {sessionId !== undefined && (
        <Link href={historyEntryPath(sessionId)} style={navLinkStyle}>
          View in history
        </Link>
      )}
      <Link href="/" style={navLinkStyle}>
        Home
      </Link>
    </p>
  );
}
