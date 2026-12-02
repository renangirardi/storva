import type { InProgressSession } from "@/lib/domain/workoutSession";
import { getInProgressSessions } from "./getInProgressSessions";
import type { StorvaDatabase } from "./storvaDatabase";

/** The readable session in progress, if any; unreadable records are skipped. */
export async function getInProgressSession(
  db: StorvaDatabase,
): Promise<InProgressSession | undefined> {
  return (await getInProgressSessions(db)).readable;
}
