import {
  classifyDatabaseOpenError,
  type DatabaseOpenFailure,
} from "./classifyDatabaseOpenError";
import type { StorvaDatabase } from "./storvaDatabase";
import { watchForBrowserClose } from "./watchForBrowserClose";

export type DatabaseOpenResult =
  { status: "open"; db: StorvaDatabase } | DatabaseOpenFailure;

export interface OpenStorvaDatabaseOptions {
  /** Defaults to the global `indexedDB`. */
  indexedDB?: Pick<IDBFactory, "databases">;
  /**
   * Called when another window upgrades or deletes the database. By then
   * this connection is already closed and will not reopen on its own.
   */
  onVersionChange?: () => void;
  /**
   * Called when the browser closes the open connection. By then it is closed
   * and will not reopen on its own.
   */
  onClosedByBrowser?: () => void;
}

// Dexie stores `version(n)` as native IndexedDB version n * 10.
function nativeVersionOf(db: StorvaDatabase): number {
  return Math.round(db.verno * 10);
}

async function readInstalledVersion(
  factory: Pick<IDBFactory, "databases"> | undefined,
  name: string,
): Promise<number | undefined> {
  if (typeof factory?.databases !== "function") {
    return undefined;
  }
  try {
    const databases = await factory.databases();
    return databases.find((info) => info.name === name)?.version;
  } catch {
    // The post-open check below still catches a newer database.
    return undefined;
  }
}

function closeForGood(db: StorvaDatabase): void {
  db.close({ disableAutoOpen: true });
}

/**
 * Opens the database, refusing one written by a newer schema version.
 *
 * Dexie 4 does not surface IndexedDB's `VersionError`: it reopens a newer
 * database at its installed version, and if the installed schema lacks
 * something this code declares, it bumps the native version to patch the
 * schema in. Both would mean older code reading, and possibly altering, data
 * it does not understand. So the installed version is checked before Dexie
 * opens anything, and again after opening in case another window upgraded
 * in between. Where `indexedDB.databases()` is missing, only the post-open
 * check runs, and Dexie's schema patch may already have happened by then
 * (see ADR 0004).
 */
export async function openStorvaDatabase(
  db: StorvaDatabase,
  {
    indexedDB = globalThis.indexedDB,
    onVersionChange,
    onClosedByBrowser,
  }: OpenStorvaDatabaseOptions = {},
): Promise<DatabaseOpenResult> {
  const declaredVersion = nativeVersionOf(db);

  try {
    const installedVersion = await readInstalledVersion(indexedDB, db.name);
    if (installedVersion !== undefined && installedVersion > declaredVersion) {
      // Without this, the caller's next query would auto-open this same
      // instance and Dexie would write into the newer database.
      closeForGood(db);
      return { status: "newer-version" };
    }

    db.on("versionchange", () => {
      closeForGood(db);
      onVersionChange?.();
      // Skips Dexie's default handler, which would let the connection reopen.
      return false;
    });

    const listenForClose = watchForBrowserClose(db, () =>
      onClosedByBrowser?.(),
    );
    await db.open();

    if (db.backendDB().version > declaredVersion) {
      closeForGood(db);
      return { status: "newer-version" };
    }
    listenForClose();
    return { status: "open", db };
  } catch (error) {
    closeForGood(db);
    return classifyDatabaseOpenError(error);
  }
}
