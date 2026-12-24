import Link from "next/link";
import {
  formatHistoryListSummary,
  historyEntryLinkName,
  historyEntryPath,
} from "@/lib/domain/formatHistoryEntry";
import { formatSessionDateTime } from "@/lib/domain/formatSessionDate";
import type { HistoryEntry } from "@/lib/domain/historyEntry";
import { iconNavLinkStyle, wrapTextStyle } from "@/styles/controls";
import { colors, spacing } from "@/styles/tokens";
import type { HistoryRowActions } from "./HistoryRowDelete";
import Icon from "./Icon";
import UnreadableHistoryItem from "./UnreadableHistoryItem";

export interface HistoryListItemProps {
  entry: HistoryEntry;
  /** See `UnreadableHistoryItem`. */
  deleteLabel: string;
  actions: HistoryRowActions;
}

const lineStyle = { margin: 0, ...wrapTextStyle };
const mutedLineStyle = { ...lineStyle, color: colors.textMuted };

/** One `/history` row (workout-history scope items 3 and 6). */
export default function HistoryListItem({
  entry,
  deleteLabel,
  actions,
}: HistoryListItemProps) {
  if (!entry.readable) {
    return (
      <li style={{ marginBottom: spacing.md }}>
        <UnreadableHistoryItem
          recordKey={entry.key}
          details={entry.details}
          unknownStatus={entry.unknownStatus}
          deleteLabel={deleteLabel}
          actions={actions}
        />
      </li>
    );
  }
  const { session } = entry;
  return (
    <li style={{ marginBottom: spacing.md }}>
      <p style={lineStyle}>
        <Link
          href={historyEntryPath(entry.key)}
          aria-label={historyEntryLinkName(session)}
          style={iconNavLinkStyle}
        >
          <Icon name="history" color={colors.accentHistory} />
          {session.workoutName}
        </Link>
      </p>
      <p style={mutedLineStyle}>
        {formatSessionDateTime(new Date(session.startedAt))}
      </p>
      <p style={mutedLineStyle}>{formatHistoryListSummary(session)}</p>
    </li>
  );
}
