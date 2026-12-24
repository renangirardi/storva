"use client";

import Link from "next/link";
import { useRef, type RefObject } from "react";
import { useAppShell } from "@/hooks/useAppShell";
import { useExportReminder } from "@/hooks/useExportReminder";
import { useGuardedAction } from "@/hooks/useGuardedAction";
import { useMountedRef } from "@/hooks/useMountedRef";
import { saveExportReminderDismissedAt } from "@/lib/db/saveExportReminderDismissedAt";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { logEvent } from "@/lib/platform/logEvent";
import {
  actionRowStyle,
  navLinkStyle,
  secondaryButtonStyle,
} from "@/styles/controls";
import { colors, radius, spacing } from "@/styles/tokens";

/**
 * `Later`. The button leaves with the box, which may or may not be gone once
 * the save ends, so focus goes to the first heading, unless the user moved it
 * during the save or left Home (the heading would be another screen's).
 */
async function putOff(
  db: StorvaDatabase,
  mounted: RefObject<boolean>,
  box: RefObject<HTMLDivElement | null>,
): Promise<void> {
  try {
    await saveExportReminderDismissedAt(db, new Date().toISOString());
    const focused = document.activeElement;
    const movedAway =
      focused !== document.body && !box.current?.contains(focused);
    if (mounted.current && !movedAway) {
      document.querySelector<HTMLElement>("main h2")?.focus();
    }
  } catch (error) {
    // The box and focus stay; a later tap can try again.
    logEvent("error", "Putting off the export reminder failed", {
      errorName: error instanceof Error ? error.name : "Error",
    });
  }
}

/**
 * Home's note that finished workouts haven't been backed up for a while (ADR
 * 0007). `Later` puts it off; it can't be turned off.
 */
export default function ExportReminder() {
  const { db, storagePersistence } = useAppShell();
  const shown = useExportReminder(db, storagePersistence);
  const mounted = useMountedRef();
  const { run } = useGuardedAction();
  const boxRef = useRef<HTMLDivElement>(null);

  if (!db || !shown) {
    return null;
  }
  return (
    <div
      ref={boxRef}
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
          onClick={() => void run(() => putOff(db, mounted, boxRef))}
          style={secondaryButtonStyle}
        >
          Later
        </button>
      </div>
    </div>
  );
}
