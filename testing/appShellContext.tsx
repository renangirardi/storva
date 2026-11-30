import type { ReactNode } from "react";
import { AppShellContext, type AppShellValue } from "@/hooks/useAppShell";
import type { StoragePersistenceState } from "@/lib/domain/storagePersistenceState";
import {
  checkStoragePersistence,
  type StoragePersistenceApi,
} from "@/lib/platform/checkStoragePersistence";

/** Renders `ui` inside the app shell's context with the given values. */
export function withAppShell(
  ui: ReactNode,
  value: Partial<AppShellValue> = {},
): ReactNode {
  return (
    <AppShellContext
      value={{
        db: null,
        storagePersistence: null,
        offlineReady: false,
        ...value,
      }}
    >
      {ui}
    </AppShellContext>
  );
}

const CHECKED_AT = new Date("2026-11-30T10:00:00.000Z");

/**
 * The four `navigator.storage` situations criterion 17 names. Each is run
 * through the real check, so the UI sees exactly what a launch would record.
 */
export const STORAGE_SITUATIONS: Record<
  "denied" | "missing" | "throwing" | "granted",
  StoragePersistenceApi | undefined
> = {
  denied: { persisted: async () => false, persist: async () => false },
  missing: undefined,
  throwing: {
    persisted: () => Promise.reject(new Error("SecurityError")),
    persist: async () => true,
  },
  granted: { persisted: async () => false, persist: async () => true },
};

export function persistenceStateFor(
  situation: keyof typeof STORAGE_SITUATIONS,
): Promise<StoragePersistenceState> {
  return checkStoragePersistence(STORAGE_SITUATIONS[situation], CHECKED_AT);
}

export const PERSISTENCE_WARNING_TEXT =
  "Storage is not persistent — the browser may clear your data. Export a backup regularly.";
