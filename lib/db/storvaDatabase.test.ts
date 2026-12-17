import Dexie from "dexie";
import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_MUSCLE_GROUP_NAMES } from "@/lib/domain/muscleGroup";
import { DATABASE_NAME, StorvaDatabase } from "./storvaDatabase";

const TEST_DATABASE_NAME = "storva-test";
const CREATED_AT = new Date("2026-01-01T10:00:00.000Z");
const UPDATED_AT = new Date("2026-01-02T12:30:00.000Z");

function fixedClock(...instants: Date[]): () => Date {
  let call = 0;
  return () => instants[Math.min(call++, instants.length - 1)];
}

let openDatabase: StorvaDatabase | undefined;

function createTestDatabase(clock = fixedClock(CREATED_AT)): StorvaDatabase {
  openDatabase = new StorvaDatabase({ name: TEST_DATABASE_NAME, clock });
  return openDatabase;
}

afterEach(async () => {
  openDatabase?.close();
  openDatabase = undefined;
  await Dexie.delete(TEST_DATABASE_NAME);
});

describe("StorvaDatabase", () => {
  it("uses the storva database name by default", () => {
    const db = new StorvaDatabase();

    expect(db.name).toBe(DATABASE_NAME);
  });

  it("opens at schema version 2 with the five object stores", async () => {
    const db = createTestDatabase();

    await db.open();

    expect(db.verno).toBe(2);
    expect(db.tables.map((table) => table.name).sort()).toEqual([
      "exercises",
      "meta",
      "muscle_groups",
      "workout_sessions",
      "workouts",
    ]);
  });

  it("indexes workout sessions by startedAt and by each exercise id", async () => {
    const db = createTestDatabase();
    await db.open();

    const indexes = db.workoutSessions.schema.indexes;

    expect(indexes.map((index) => index.name).sort()).toEqual([
      "exerciseIds",
      "startedAt",
    ]);
    expect(indexes.find((index) => index.name === "exerciseIds")?.multi).toBe(
      true,
    );
  });

  it.each(["exercises", "workouts", "workoutSessions"] as const)(
    "sets createdAt and updatedAt from the clock when a %s record is added",
    async (tableName) => {
      const db = createTestDatabase();

      await db[tableName].add({ id: "a" } as never);

      expect(await db[tableName].get("a")).toEqual({
        id: "a",
        createdAt: CREATED_AT.toISOString(),
        updatedAt: CREATED_AT.toISOString(),
      });
    },
  );

  it("refreshes only updatedAt when a record is updated", async () => {
    // The clock hands out one instant per call and opening the database seeds
    // the default muscle groups, one call each: they take the first instants.
    const db = createTestDatabase(
      fixedClock(
        ...DEFAULT_MUSCLE_GROUP_NAMES.map(() => CREATED_AT),
        CREATED_AT,
        UPDATED_AT,
      ),
    );
    await db.exercises.add({ id: "a" } as never);

    await db.exercises.update("a", { name: "Bench press" } as never);

    expect(await db.exercises.get("a")).toEqual({
      id: "a",
      name: "Bench press",
      createdAt: CREATED_AT.toISOString(),
      updatedAt: UPDATED_AT.toISOString(),
    });
  });

  it("overrides a caller-supplied updatedAt on update", async () => {
    const db = createTestDatabase(fixedClock(CREATED_AT, UPDATED_AT));
    await db.workouts.add({ id: "a" } as never);

    await db.workouts.update("a", { updatedAt: "1999-01-01T00:00:00.000Z" });

    expect((await db.workouts.get("a"))?.updatedAt).toBe(
      UPDATED_AT.toISOString(),
    );
  });

  it("keeps existing timestamps on insert so imported records are restored unchanged", async () => {
    const db = createTestDatabase();
    const imported = {
      id: "a",
      createdAt: "2025-05-05T05:05:05.000Z",
      updatedAt: "2025-06-06T06:06:06.000Z",
    };

    await db.workoutSessions.bulkAdd([imported as never]);

    expect(await db.workoutSessions.get("a")).toEqual(imported);
  });

  it("does not add timestamps to meta entries", async () => {
    const db = createTestDatabase();

    await db.meta.put({ key: "lastExportAt", value: null });

    expect(await db.meta.get("lastExportAt")).toEqual({
      key: "lastExportAt",
      value: null,
    });
  });

  it("rejects a record without an id", async () => {
    const db = createTestDatabase();

    await expect(db.exercises.add({} as never)).rejects.toThrow();
  });
});
