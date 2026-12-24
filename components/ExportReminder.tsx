"use client";

import Link from "next/link";
import { useAppShell } from "@/hooks/useAppShell";
import { useExportReminder } from "@/hooks/useExportReminder";
import { useGuardedAction } from "@/hooks/useGuardedAction";
import { useMountedRef } from "@/hooks/useMountedRef";
import { saveExportReminderDismissedAt } from "@/lib/db/saveExportReminderDismissedAt";
import { logEvent } from "@/lib/platform/logEvent";
import {
  actionRowStyle,
  navLinkStyle,
  secondaryButtonStyle,
} from "@/styles/controls";
import { colors, radius, spacing } from "@/styles/tokens";

/**
 * Home's note that finished workouts haven't been backed up for a while (ADR
 * 0007). `Later` puts it off; it can't be turned off.
 */
export default function ExportReminder() {
  const { db, storagePersistence } = useAppShell();
  const shown = useExportReminder(db, storagePersistence);
  const mounted = useMountedRef();
  const { run } = useGuardedAction();

  if (!db || !shown) {
    return null;
  }
  const database = db;

  async function handleLater() {
    try {
      await saveExportReminderDismissedAt(database, new Date().toISOString());
      // The button leaves with the box. Not after Home was left: the heading
      // would then be another screen's.
      if (mounted.current) {
        document.querySelector<HTMLElement>("main h2")?.focus();
      }
    } catch (error) {
      // The box and focus stay; a later tap can try again.
      logEvent("error", "Putting off the export reminder failed", {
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
      <p style={{ margin: 0, marginBottom: spacing.sm }}>
        {"You have workouts that haven't been backed up from this device."}
      </p>
      <div style={{ ...actionRowStyle, alignItems: "center" }}>
        <Link href="/settings#backup" style={navLinkStyle}>
          Go to Backup
        </Link>
        <button
          type="button"
          onClick={() => void run(handleLater)}
          style={secondaryButtonStyle}
        >
          Later
        </button>
      </div>
    </div>
  );
}
