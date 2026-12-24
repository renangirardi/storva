import type { UnreadableSessionDetails } from "@/lib/domain/classifyInProgressRecord";
import {
  HISTORY_MESSAGES,
  unreadableHistoryDetails,
  unreadableHistoryExplanation,
} from "@/lib/domain/formatHistoryEntry";
import { wrapTextStyle } from "@/styles/controls";

export interface UnreadableHistoryDetailProps {
  details: UnreadableSessionDetails;
  unknownStatus?: boolean;
}

const lineStyle = { margin: 0, ...wrapTextStyle };

/** The detail of an unreadable history record (workout-history scope 6). */
export default function UnreadableHistoryDetail({
  details,
  unknownStatus,
}: UnreadableHistoryDetailProps) {
  return (
    <>
      <p style={{ ...lineStyle, fontWeight: 600 }}>
        {HISTORY_MESSAGES.unreadable}
      </p>
      {unreadableHistoryDetails(details).map((detail) => (
        <p key={detail} style={lineStyle}>
          {detail}
        </p>
      ))}
      <p style={lineStyle}>{unreadableHistoryExplanation(unknownStatus)}</p>
    </>
  );
}
