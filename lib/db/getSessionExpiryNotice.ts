import {
  sessionExpiryNoticeSchema,
  type SessionExpiryNotice,
} from "@/lib/domain/sessionExpiryNotice";
import type { StorvaDatabase } from "./storvaDatabase";

export const SESSION_EXPIRY_NOTICE_META_KEY = "sessionExpiryNotice";

/** The last expiry notice not yet dismissed. A malformed value reads as none. */
export async function getSessionExpiryNotice(
  db: StorvaDatabase,
): Promise<SessionExpiryNotice | undefined> {
  const entry = await db.meta.get(SESSION_EXPIRY_NOTICE_META_KEY);
  const parsed = sessionExpiryNoticeSchema.safeParse(entry?.value);
  return parsed.success ? parsed.data : undefined;
}
