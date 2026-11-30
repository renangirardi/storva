"use client";

import { createContext, useContext } from "react";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { StoragePersistenceState } from "@/lib/domain/storagePersistenceState";

export interface AppShellValue {
  /** Open and safe to use; screens only render once it is. */
  db: StorvaDatabase | null;
  /** `null` until this launch's persistence check finishes. */
  storagePersistence: StoragePersistenceState | null;
  offlineReady: boolean;
}

const OUTSIDE_SHELL: AppShellValue = {
  db: null,
  storagePersistence: null,
  offlineReady: false,
};

export const AppShellContext = createContext<AppShellValue>(OUTSIDE_SHELL);

export function useAppShell(): AppShellValue {
  return useContext(AppShellContext);
}
