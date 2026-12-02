"use client";

import { useAppShell } from "@/hooks/useAppShell";
import { useSessionExpiryNotice } from "@/hooks/useSessionExpiryNotice";
import { dismissSessionExpiryNotice } from "@/lib/db/dismissSessionExpiryNotice";
import { sessionExpiryNoticeText } from "@/lib/domain/sessionExpiryNotice";
import { logEvent } from "@/lib/platform/logEvent";
import { secondaryButtonStyle } from "@/styles/controls";
import { colors, radius, spacing } from "@/styles/tokens";

/**
 * Home's note after a session expired at a day change (Feature Brief scope
 * item 9). It stays, across reloads, until `OK`.
 */
export default function SessionExpiryNoticeMessage() {
  const { db } = useAppShell();
  const notice = useSessionExpiryNotice(db);

  if (!db || notice.status !== "ready" || !notice.value) {
    return null;
  }
  const database = db;

  async function handleOk() {
    try {
      await dismissSessionExpiryNotice(database);
    } catch (error) {
      // The notice stays; a later tap can try again.
      logEvent("error", "Dismissing the session expiry notice failed", {
        errorName: error instanceof Error ? error.name : "Error",
      });
    }
  }

  return (
    <div
      role="status"
      style={{
        marginTop: spacing.md,
        padding: spacing.md,
        borderRadius: radius.surface,
        backgroundColor: colors.surface,
      }}
    >
      <p
        style={{
          margin: 0,
          marginBottom: spacing.sm,
          overflowWrap: "anywhere",
        }}
      >
        {sessionExpiryNoticeText(notice.value)}
      </p>
      <button
        type="button"
        onClick={() => void handleOk()}
        style={secondaryButtonStyle}
      >
        OK
      </button>
    </div>
  );
}
