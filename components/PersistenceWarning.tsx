"use client";

import Link from "next/link";
import { useAppShell } from "@/hooks/useAppShell";
import { shouldShowPersistenceWarning } from "@/lib/domain/shouldShowPersistenceWarning";
import { colors, radius, sizing, spacing } from "@/styles/tokens";

export interface PersistenceWarningProps {
  /** Home links to Settings; Settings itself shows the text alone. */
  linkToSettings?: boolean;
}

/** Deliberately has no dismiss control (architecture section 4.4). */
export default function PersistenceWarning({
  linkToSettings = false,
}: PersistenceWarningProps) {
  const { storagePersistence } = useAppShell();

  if (!shouldShowPersistenceWarning(storagePersistence)) {
    return null;
  }

  return (
    <div
      role="status"
      style={{
        marginBlock: spacing.md,
        padding: spacing.md,
        backgroundColor: colors.warning,
        color: colors.background,
        borderRadius: radius.surface,
      }}
    >
      <p style={{ margin: 0 }}>
        {
          "Storage is not persistent — the browser may clear your data. Export a backup regularly."
        }
      </p>
      {linkToSettings && (
        <Link
          href="/settings"
          style={{
            display: "inline-flex",
            alignItems: "center",
            minHeight: sizing.touchTarget,
            color: colors.background,
            fontWeight: 600,
          }}
        >
          Open Settings
        </Link>
      )}
    </div>
  );
}
