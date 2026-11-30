"use client";

import { useAppShell } from "@/hooks/useAppShell";
import { formatAppVersion } from "@/lib/domain/formatAppVersion";
import {
  persistenceStatus,
  type PersistenceStatus,
} from "@/lib/domain/persistenceStatus";
import { colors, spacing, typography } from "@/styles/tokens";
import PersistenceWarning from "./PersistenceWarning";

const PERSISTENCE_LABELS: Record<PersistenceStatus, string> = {
  granted: "Granted",
  "not-granted": "Not granted",
  "not-supported": "Not supported",
};

const [headingFontSize, headingLineHeight] = typography.scale.xl;

// Inlined at build time by next.config.ts.
const APP_VERSION = formatAppVersion(
  process.env.NEXT_PUBLIC_APP_VERSION,
  process.env.NEXT_PUBLIC_COMMIT_SHA,
);

export default function StorageStatusSection() {
  const { offlineReady, storagePersistence } = useAppShell();

  const rows: [label: string, value: string][] = [
    [
      "Offline use",
      offlineReady ? "Ready" : "Not ready yet. Open storva once while online.",
    ],
    [
      "Persistent storage",
      storagePersistence
        ? PERSISTENCE_LABELS[persistenceStatus(storagePersistence)]
        : "Checking",
    ],
    ["App version", APP_VERSION],
  ];

  return (
    <section aria-labelledby="storage-and-offline-heading">
      <h2
        id="storage-and-offline-heading"
        style={{
          margin: 0,
          marginBottom: spacing.sm,
          fontSize: headingFontSize,
          lineHeight: `${headingLineHeight}px`,
        }}
      >
        Storage and offline
      </h2>
      <PersistenceWarning />
      <dl style={{ margin: 0 }}>
        {rows.map(([label, value]) => (
          <div key={label} style={{ marginBottom: spacing.sm }}>
            <dt style={{ color: colors.textMuted }}>{label}</dt>
            <dd style={{ margin: 0 }}>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
