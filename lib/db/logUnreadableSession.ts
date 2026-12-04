import { recordKeyId } from "@/lib/domain/recordKeyId";
import { logEvent } from "@/lib/platform/logEvent";

// Module state on purpose: it lives exactly as long as one page load, and
// every reader (Home, /session, Start, the expiry check, history) shares it.
const loggedKeys = new Set<string>();

const MESSAGES = {
  "in-progress": "Workout in progress can't be read",
  finished: "Finished workout can't be read",
} as const;

/**
 * One `warn` per record per app run, with schema paths only (workout-session
 * scope item 9a; workout-history scope item 6 for finished records).
 */
export function logUnreadableSession(
  key: IDBValidKey,
  issuePaths: readonly string[],
  status: keyof typeof MESSAGES = "in-progress",
): void {
  const keyId = `${status}:${recordKeyId(key)}`;
  if (loggedKeys.has(keyId)) {
    return;
  }
  loggedKeys.add(keyId);
  logEvent("warn", MESSAGES[status], { issuePaths });
}
