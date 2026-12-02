import { SESSION_EXPIRY_NOTICE_META_KEY } from "./getSessionExpiryNotice";
import type { StorvaDatabase } from "./storvaDatabase";

/** The notice's `OK`: removes it from `meta`. */
export async function dismissSessionExpiryNotice(
  db: StorvaDatabase,
): Promise<void> {
  await db.meta.delete(SESSION_EXPIRY_NOTICE_META_KEY);
}
