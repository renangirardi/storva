import Link from "next/link";
import type { UnreadableSessionDetails } from "@/lib/domain/classifyInProgressRecord";
import {
  historyEntryPath,
  HISTORY_MESSAGES,
  unreadableHistoryDetails,
  unreadableHistoryLinkName,
} from "@/lib/domain/formatHistoryEntry";
import { navLinkStyle, wrapTextStyle } from "@/styles/controls";
import { colors } from "@/styles/tokens";

export interface UnreadableHistoryItemProps {
  recordKey: IDBValidKey;
  details: UnreadableSessionDetails;
}

const lineStyle = { margin: 0, ...wrapTextStyle };
const mutedLineStyle = { ...lineStyle, color: colors.textMuted };

/**
 * A finished record that fails the schema, in the `/history` list
 * (workout-history scope item 6): safe details only, and a link to its
 * detail only when its key is a string.
 */
export default function UnreadableHistoryItem({
  recordKey,
  details,
}: UnreadableHistoryItemProps) {
  return (
    <>
      <p style={lineStyle}>
        {typeof recordKey === "string" ? (
          <Link
            href={historyEntryPath(recordKey)}
            aria-label={unreadableHistoryLinkName(details)}
            style={navLinkStyle}
          >
            {HISTORY_MESSAGES.unreadable}
          </Link>
        ) : (
          HISTORY_MESSAGES.unreadable
        )}
      </p>
      {unreadableHistoryDetails(details).map((detail) => (
        <p key={detail} style={mutedLineStyle}>
          {detail}
        </p>
      ))}
      <p style={mutedLineStyle}>{HISTORY_MESSAGES.unreadableExplanation}</p>
    </>
  );
}
