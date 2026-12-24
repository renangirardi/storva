// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { addRawExercises } from "@/testing/unreadableExerciseFixtures";
import {
  deleteMuscleGroup,
  deleteUnreadableMuscleGroup,
} from "./deleteMuscleGroup";
import { findMuscleGroupExerciseNames } from "./findMuscleGroupExerciseNames";
import { readMuscleGroupLibrary } from "./listMuscleGroups";
import { StorvaDatabase } from "./storvaDatabase";

// unreadable-muscle-group-records criteria 3 and 4, on the database. Node
// environment: binary keys do not survive jsdom's separate realm.
const databases = testDatabaseFactory("storva-delete-unreadable-group-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

/** A database holding only these records. */
async function only(...records: object[]) {
  const db = databases.open();
  await db.open();
  await db.muscleGroups.clear();
  await db.table(db.muscleGroups.name).bulkAdd(records);
  return db;
}

const group = (id: unknown, name: unknown = null) => ({
  id,
  name,
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-01T10:00:00.000Z",
});

const KEYS: [string, IDBValidKey][] = [
  ["the number 5", 5],
  ["the text 5", "5"],
  ["a date", new Date("2026-01-01T00:00:00.000Z")],
  ["an array", ["a", 1]],
  ["a binary key", new Uint8Array([1, 2, 3]).buffer],
  ["the empty text", ""],
];

describe("deleting an unreadable group by its stored key", () => {
  it.each(KEYS)("deletes only the record under %s", async (_case, key) => {
    const other = group("other");
    const db = await only(group(key), other);
    const { unreadable } = await readMuscleGroupLibrary(db);
    const listed = unreadable.find((g) => String(g.key) !== "other")!;

    const result = await deleteUnreadableMuscleGroup(db, listed.key);

    expect(result).toEqual({ status: "deleted" });
    expect(await db.muscleGroups.toArray()).toEqual([other]);
  });

  it('leaves the record under "5" when the one under 5 goes', async () => {
    const db = await only(group(5, "A"), group("5", "A"));

    await deleteUnreadableMuscleGroup(db, 5);

    expect(await db.muscleGroups.toArray()).toEqual([group("5", "A")]);
  });

  it.each(KEYS)(
    "is blocked by an exercise linked to %s, which is not written",
    async (_case, key) => {
      const db = await only(group(key));
      const fly = { ...loadExercise("Fly"), muscleGroupIds: [key] };
      await addRawExercises(db, fly);
      const stored = await db.exercises.toArray();

      const result = await deleteUnreadableMuscleGroup(db, key);

      expect(result).toMatchObject({ status: "in-use" });
      expect(await db.muscleGroups.count()).toBe(1);
      expect(await db.exercises.toArray()).toEqual(stored);
    },
  );

  it.each([
    ["the same text under another type", 5, ["5"]],
    ["another date", new Date(0), [new Date(1)]],
    ["a value that is not a list", "chest", "chest"],
  ])("is not blocked by %s", async (_case, key, muscleGroupIds) => {
    const db = await only(group(key));
    await addRawExercises(db, { ...loadExercise("Fly"), muscleGroupIds });

    expect(await findMuscleGroupExerciseNames(db, key)).toEqual([]);
    expect(await deleteUnreadableMuscleGroup(db, key)).toEqual({
      status: "deleted",
    });
  });

  it("keeps a record that can be read by now", async () => {
    const db = databases.open();
    const peito = await seededGroupId(db);

    const result = await deleteUnreadableMuscleGroup(db, peito);

    expect(result).toEqual({ status: "readable" });
    expect(await db.muscleGroups.get(peito)).toBeDefined();
  });

  it("says a record that is gone was not found", async () => {
    const db = await only();

    expect(await deleteUnreadableMuscleGroup(db, "gone")).toEqual({
      status: "not-found",
    });
  });

  it("still lets the row's Delete remove a damaged record unseen", async () => {
    const db = await only(group("g"));

    expect(await deleteMuscleGroup(db, "g")).toEqual({ status: "deleted" });
  });

  it("re-creates no group when the database is opened again", async () => {
    const db = await only(group(5));
    await deleteUnreadableMuscleGroup(db, 5);
    db.close();

    const reopened = new StorvaDatabase({ name: db.name });
    const count = await reopened.muscleGroups.count();
    reopened.close();

    expect(count).toBe(0);
  });
});
