import type { UnreadableSession } from "@/lib/db/getInProgressSessions";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { recordKeyId } from "@/lib/domain/recordKeyId";
import UnreadableSessionSection from "./UnreadableSessionSection";

export interface UnreadableSessionSectionsProps {
  db: StorvaDatabase;
  sessions: readonly UnreadableSession[];
  onDiscarded?: (key: string) => void;
}

/** One section per unreadable record, shared by Home and `/session`. */
export default function UnreadableSessionSections({
  db,
  sessions,
  onDiscarded,
}: UnreadableSessionSectionsProps) {
  return sessions.map((session, index) => (
    <UnreadableSessionSection
      key={recordKeyId(session.key as IDBValidKey)}
      db={db}
      session={session}
      position={index + 1}
      count={sessions.length}
      onDiscarded={() => onDiscarded?.(recordKeyId(session.key as IDBValidKey))}
    />
  ));
}
