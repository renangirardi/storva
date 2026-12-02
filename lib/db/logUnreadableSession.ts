import { recordKeyId } from "@/lib/domain/recordKeyId";
import { logEvent } from "@/lib/platform/logEvent";

// Module state on purpose: it lives exactly as long as one page load, and
// every reader (Home, /session, Start, the expiry check) shares it.
const loggedKeys = new Set<string>();

/** One `warn` per record per app run, with schema paths only (scope item 9a). */
export function logUnreadableSession(
  key: IDBValidKey,
  issuePaths: readonly string[],
): void {
  const keyId = recordKeyId(key);
  if (loggedKeys.has(keyId)) {
    return;
  }
  loggedKeys.add(keyId);
  logEvent("warn", "Workout in progress can't be read", { issuePaths });
}
