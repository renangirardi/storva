import Dexie from "dexie";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  databaseExists,
  deleteRawDatabase,
  NEWER_NATIVE_VERSION,
  NEWER_SCHEMA_STORES,
  readRawDatabase,
  upgradeRawDatabase,
} from "@/testing/rawIndexedDb";
import { openStorvaDatabase } from "./openStorvaDatabase";
import { StorvaDatabase } from "./storvaDatabase";

const TEST_DATABASE_NAME = "storva-open-test";

/** A factory without `databases()`, as in browsers that lack it. */
const NO_DATABASES_API = {} as Pick<IDBFactory, "databases">;

let database: StorvaDatabase | undefined;

function createDatabase(): StorvaDatabase {
  database = new StorvaDatabase({ name: TEST_DATABASE_NAME });
  return database;
}

afterEach(async () => {
  database?.close({ disableAutoOpen: true });
  database = undefined;
  vi.restoreAllMocks();
  await deleteRawDatabase(TEST_DATABASE_NAME);
});

describe("openStorvaDatabase", () => {
  it("opens a database that does not exist yet", async () => {
    const db = createDatabase();

    const result = await openStorvaDatabase(db);

    expect(result).toEqual({ status: "open", db });
    expect(db.isOpen()).toBe(true);
  });

  it("opens a database already at the declared version", async () => {
    const first = createDatabase();
    await openStorvaDatabase(first);
    first.close();

    const db = createDatabase();
    const result = await openStorvaDatabase(db);

    expect(result.status).toBe("open");
  });

  describe("with a database written by a newer schema version", () => {
    it("reports newer-version before opening a connection", async () => {
      await upgradeRawDatabase(
        TEST_DATABASE_NAME,
        NEWER_NATIVE_VERSION,
        NEWER_SCHEMA_STORES,
      );
      const db = createDatabase();

      const result = await openStorvaDatabase(db);

      expect(result).toEqual({ status: "newer-version" });
      expect(db.isOpen()).toBe(false);
    });

    it("leaves the version, stores, indexes and records unchanged", async () => {
      await upgradeRawDatabase(
        TEST_DATABASE_NAME,
        NEWER_NATIVE_VERSION,
        NEWER_SCHEMA_STORES,
      );
      const before = await readRawDatabase(TEST_DATABASE_NAME);

      await openStorvaDatabase(createDatabase());

      expect(await readRawDatabase(TEST_DATABASE_NAME)).toEqual(before);
      expect(before.version).toBe(NEWER_NATIVE_VERSION);
    });

    it("does not hand the database back to the caller", async () => {
      await upgradeRawDatabase(
        TEST_DATABASE_NAME,
        NEWER_NATIVE_VERSION,
        NEWER_SCHEMA_STORES,
      );

      const result = await openStorvaDatabase(createDatabase());

      expect(result).not.toHaveProperty("db");
    });

    it("does not let a later query reopen the database or write into it", async () => {
      await upgradeRawDatabase(
        TEST_DATABASE_NAME,
        NEWER_NATIVE_VERSION,
        NEWER_SCHEMA_STORES,
      );
      const before = await readRawDatabase(TEST_DATABASE_NAME);
      const db = createDatabase();
      await openStorvaDatabase(db);

      await expect(
        db.meta.put({ key: "storagePersistence", value: {} }),
      ).rejects.toThrow();
      expect(db.isOpen()).toBe(false);
      expect(await readRawDatabase(TEST_DATABASE_NAME)).toEqual(before);
    });

    it("accepts a schema-patch write when databases() is unavailable and the newer schema lacks a declared index (ADR 0004 known limitation)", async () => {
      const storesWithoutV1Indexes = NEWER_SCHEMA_STORES.map((store) => ({
        ...store,
        indexes: [],
      }));
      await upgradeRawDatabase(
        TEST_DATABASE_NAME,
        NEWER_NATIVE_VERSION,
        storesWithoutV1Indexes,
      );
      const before = await readRawDatabase(TEST_DATABASE_NAME);
      const db = createDatabase();

      const result = await openStorvaDatabase(db, {
        indexedDB: NO_DATABASES_API,
      });

      const after = await readRawDatabase(TEST_DATABASE_NAME);
      // Still blocked and closed for good...
      expect(result).toEqual({ status: "newer-version" });
      expect(db.isOpen()).toBe(false);
      // ...but Dexie already bumped the version to patch the schema in.
      expect(after.version).toBeGreaterThan(before.version);
      // Records survive the patch.
      expect(after.stores).toEqual(before.stores);
    });

    it("still reports newer-version when indexedDB.databases() is unavailable", async () => {
      await upgradeRawDatabase(
        TEST_DATABASE_NAME,
        NEWER_NATIVE_VERSION,
        NEWER_SCHEMA_STORES,
      );
      const before = await readRawDatabase(TEST_DATABASE_NAME);
      const db = createDatabase();

      const result = await openStorvaDatabase(db, {
        indexedDB: NO_DATABASES_API,
      });

      expect(result).toEqual({ status: "newer-version" });
      expect(db.isOpen()).toBe(false);
      expect(await readRawDatabase(TEST_DATABASE_NAME)).toEqual(before);
    });

    it("still reports newer-version when indexedDB.databases() throws", async () => {
      await upgradeRawDatabase(
        TEST_DATABASE_NAME,
        NEWER_NATIVE_VERSION,
        NEWER_SCHEMA_STORES,
      );
      const failingFactory = {
        databases: () => Promise.reject(new Error("databases() failed")),
      };

      const result = await openStorvaDatabase(createDatabase(), {
        indexedDB: failingFactory,
      });

      expect(result).toEqual({ status: "newer-version" });
    });
  });

  describe("when opening fails for another reason", () => {
    it("reports the error name and writes nothing", async () => {
      const db = createDatabase();
      vi.spyOn(db, "open").mockRejectedValue(
        new Dexie.OpenFailedError(
          new DOMException("Disk full", "QuotaExceededError"),
        ),
      );

      const result = await openStorvaDatabase(db);

      expect(result).toEqual({
        status: "failed",
        errorName: "QuotaExceededError",
      });
      expect(await databaseExists(TEST_DATABASE_NAME)).toBe(false);
    });

    it("closes the connection for good so later queries cannot reopen it", async () => {
      const db = createDatabase();
      vi.spyOn(db, "open").mockRejectedValue(
        new DOMException("Broken", "UnknownError"),
      );

      await openStorvaDatabase(db);

      await expect(db.meta.get("storagePersistence")).rejects.toThrow();
      expect(await databaseExists(TEST_DATABASE_NAME)).toBe(false);
    });

    it("reports a VersionError raised by the open itself as newer-version", async () => {
      const db = createDatabase();
      vi.spyOn(db, "open").mockRejectedValue(
        new DOMException("Too new", "VersionError"),
      );

      expect(await openStorvaDatabase(db)).toEqual({
        status: "newer-version",
      });
    });
  });

  describe("when another window upgrades the database", () => {
    it("closes this connection and notifies the caller", async () => {
      const onVersionChange = vi.fn();
      const db = createDatabase();
      await openStorvaDatabase(db, { onVersionChange });

      await upgradeRawDatabase(TEST_DATABASE_NAME, NEWER_NATIVE_VERSION);

      expect(onVersionChange).toHaveBeenCalledTimes(1);
      expect(db.isOpen()).toBe(false);
    });

    it("does not let a later query reopen the connection", async () => {
      const db = createDatabase();
      await openStorvaDatabase(db, { onVersionChange: () => {} });
      await upgradeRawDatabase(TEST_DATABASE_NAME, NEWER_NATIVE_VERSION);

      await expect(db.meta.get("storagePersistence")).rejects.toThrow();
      expect((await readRawDatabase(TEST_DATABASE_NAME)).version).toBe(
        NEWER_NATIVE_VERSION,
      );
    });

    it("notifies the caller when another window deletes the database", async () => {
      const onVersionChange = vi.fn();
      const db = createDatabase();
      await openStorvaDatabase(db, { onVersionChange });

      await deleteRawDatabase(TEST_DATABASE_NAME);

      expect(onVersionChange).toHaveBeenCalledTimes(1);
    });

    it("closes the connection even without a versionchange callback", async () => {
      const db = createDatabase();
      await openStorvaDatabase(db);

      await upgradeRawDatabase(TEST_DATABASE_NAME, NEWER_NATIVE_VERSION);

      expect(db.isOpen()).toBe(false);
    });
  });
});
