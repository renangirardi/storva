import Link from "next/link";
import type { UnreadableSessionDetails } from "@/lib/domain/classifyInProgressRecord";
import {
  historyEntryPath,
  HISTORY_MESSAGES,
  isAddressableKey,
  unreadableHistoryDetails,
  unreadableHistoryExplanation,
  unreadableHistoryLinkName,
} from "@/lib/domain/formatHistoryEntry";
import { navLinkStyle, wrapTextStyle } from "@/styles/controls";
import { colors } from "@/styles/tokens";
import HistoryRowDelete, { type HistoryRowActions } from "./HistoryRowDelete";

export interface UnreadableHistoryItemProps {
  recordKey: IDBValidKey;
  details: UnreadableSessionDetails;
  unknownStatus?: boolean;
  /** The row delete's accessible name, used when no address can carry the key. */
  deleteLabel: string;
  actions: HistoryRowActions;
}

const lineStyle = { margin: 0, ...wrapTextStyle };
const mutedLineStyle = { ...lineStyle, color: colors.textMuted };

/**
 * A history record that fails the schema, in the `/history` list
 * (workout-history scope item 6): safe details only, and either a link to its
 * detail or, when no address can carry its key, its own delete.
 */
export default function UnreadableHistoryItem({
  recordKey,
  details,
  unknownStatus,
  deleteLabel,
  actions,
}: UnreadableHistoryItemProps) {
  return (
    <>
      <p style={lineStyle}>
        {isAddressableKey(recordKey) ? (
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
      <p style={mutedLineStyle}>
        {unreadableHistoryExplanation(unknownStatus)}
      </p>
      {!isAddressableKey(recordKey) && (
        <HistoryRowDelete
          {...actions}
          recordKey={recordKey}
          details={details}
          label={deleteLabel}
        />
      )}
    </>
  );
}
