import { act } from "@testing-library/react";
import { forceCloseDatabase } from "fake-indexeddb";
import { useEffect } from "react";
import { useAppShell } from "@/hooks/useAppShell";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";

// Shared by the database-close-handling tests
// (docs/features/database-close-handling.md).

export const CLOSED_TEXT =
  "The browser closed storva's storage, so your last change may not be saved. " +
  "Reload to continue. If your data is missing after that, import a backup " +
  "in Settings.";
export const CLOSED_LOG = "Database closed by the browser";

let shellDb: StorvaDatabase | null = null;

/** Put inside `AppShell` to reach the connection it opened. */
export function DatabaseProbe() {
  const { db } = useAppShell();
  useEffect(() => {
    if (db) {
      shellDb = db;
    }
  }, [db]);
  return null;
}

export function probedDatabase(): StorvaDatabase {
  if (!shellDb?.isOpen()) {
    throw new Error("The shell has no open database yet.");
  }
  return shellDb;
}

/** The browser closes `db`'s connection, as clearing the site data does. */
export async function closeByBrowser(
  db: StorvaDatabase = probedDatabase(),
): Promise<void> {
  const connection = db.backendDB();
  await act(async () => {
    forceCloseDatabase(connection as never);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

interface LogLine {
  level: string;
  message: string;
  context: Record<string, unknown>;
}

/** The app's own log lines among a console spy's calls. */
export function appLog(spy: { mock: { calls: unknown[][] } }): LogLine[] {
  return spy.mock.calls
    .map(([line]) => String(line))
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line) as LogLine);
}
