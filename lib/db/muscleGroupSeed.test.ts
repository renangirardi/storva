import Dexie from "dexie";
import { StorvaDatabase } from "./storvaDatabase";
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_MUSCLE_GROUP_NAMES,
  muscleGroupSchema,
} from "@/lib/domain/muscleGroup";
import { testDatabaseFactory, UUID_PATTERN } from "@/testing/exerciseFixtures";

const NAME = "storva-muscle-group-seed-test";
const databases = testDatabaseFactory(NAME);
const NOW = new Date("2026-12-17T10:00:00.000Z");

afterEach(() => databases.dispose());

async function createVersionOneDatabase() {
  const v1 = new Dexie(NAME);
  v1.version(1).stores({
    exercises: "id",
    workouts: "id",
    workout_sessions: "id, startedAt, *exerciseIds",
    meta: "key",
  });
  const records = {
    exercise: { id: "e1", name: "Bench", createdAt: "a", updatedAt: "b" },
    workout: {
      id: "w1",
      name: "Push",
      items: [],
      createdAt: "a",
      updatedAt: "b",
    },
    session: {
      id: "s1",
      status: "finished",
      startedAt: "2026-01-01T00:00:00.000Z",
      exerciseIds: ["e1"],
      createdAt: "a",
      updatedAt: "b",
    },
  };
  await v1.table("exercises").add(records.exercise);
  await v1.table("workouts").add(records.workout);
  await v1.table("workout_sessions").add(records.session);
  v1.close();
  return records;
}

/** Closes `db` and opens the same database again, keeping its data. */
function reopen(db: StorvaDatabase): StorvaDatabase {
  db.close();
  return databases.open(() => NOW);
}

async function names(db: ReturnType<typeof databases.open>) {
  return (await db.muscleGroups.toArray()).map((group) => group.name);
}

describe("default muscle groups", () => {
  it("seeds the eleven defaults once in a fresh database", async () => {
    const db = databases.open(() => NOW);

    const groups = await db.muscleGroups.toArray();

    expect(db.verno).toBe(2);
    expect(groups.map((group) => group.name).sort()).toEqual(
      [...DEFAULT_MUSCLE_GROUP_NAMES].sort(),
    );
    expect(new Set(groups.map((group) => group.id)).size).toBe(11);
    for (const group of groups) {
      expect(group.id).toMatch(UUID_PATTERN);
      expect(group.createdAt).toBe(NOW.toISOString());
      expect(group.updatedAt).toBe(NOW.toISOString());
      expect(muscleGroupSchema.parse(group)).toEqual(group);
    }
  });

  it("seeds a version 1 database on upgrade and keeps its records", async () => {
    const records = await createVersionOneDatabase();
    const db = databases.open(() => NOW);

    expect(await names(db)).toHaveLength(11);
    expect(await db.exercises.toArray()).toEqual([records.exercise]);
    expect(await db.workouts.toArray()).toEqual([records.workout]);
    expect(await db.workoutSessions.toArray()).toEqual([records.session]);
    const [group] = await db.muscleGroups.toArray();
    expect(group.createdAt).toBe(NOW.toISOString());
  });

  it.each(["fresh", "upgraded"])(
    "never re-creates a deleted or renamed default (%s)",
    async (origin) => {
      if (origin === "upgraded") {
        await createVersionOneDatabase();
      }
      const db = databases.open(() => NOW);
      const all = await db.muscleGroups.toArray();
      const peito = all.find((group) => group.name === "Peito");
      const costas = all.find((group) => group.name === "Costas");
      await db.muscleGroups.delete(peito!.id);
      await db.muscleGroups.update(costas!.id, { name: "Back" });

      const after = await names(reopen(db));

      expect(after).toHaveLength(10);
      expect(after).toContain("Back");
      expect(after).not.toContain("Peito");
      expect(after).not.toContain("Costas");
    },
  );

  it("stays empty after every default is deleted", async () => {
    const db = databases.open(() => NOW);
    await db.muscleGroups.clear();

    expect(await names(reopen(db))).toEqual([]);
  });

  it("leaves a version 1 database unseeded when the upgrade fails, then retries", async () => {
    const records = await createVersionOneDatabase();
    const failing = databases.open(() => {
      throw new Error("quota");
    });
    await expect(failing.open()).rejects.toThrow();
    failing.close();

    const stuck = new Dexie(NAME);
    await stuck.open();
    expect(stuck.verno).toBe(1);
    expect(stuck.tables.map((table) => table.name)).not.toContain(
      "muscle_groups",
    );
    stuck.close();

    const db = databases.open(() => NOW);
    expect(await names(db)).toHaveLength(11);
    expect(db.verno).toBe(2);
    expect(await db.exercises.toArray()).toEqual([records.exercise]);
  });
});
