import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { createWorkout } from "./createWorkout";
import { setWorkoutArchived } from "./setWorkoutArchived";
import { updateWorkout } from "./updateWorkout";
import {
  noItems,
  seedPlan,
  writeElsewhere,
} from "@/testing/unreadableWorkoutFixtures";

// Feature: unreadable-workout-editing, scope items 5 to 7: the writes check the
// stored record, and only readable workouts reserve a name.
const databases = testDatabaseFactory("storva-workout-writes-damaged-test");
const NOW = new Date("2026-12-24T10:00:00.000Z");
const ARCHIVED_AT = "2026-02-01T00:00:00.000Z";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function seed(change: object = {}, damaged = true) {
  const db = databases.open();
  const plan = await seedPlan(db);
  const record = {
    ...(damaged ? noItems(plan.pushDay) : plan.pushDay),
    ...change,
  };
  await writeElsewhere(db, record);
  const stored = () => db.workouts.get(plan.pushDay.id);
  return { db, record, stored, ...plan };
}

describe("updateWorkout on a damaged record", () => {
  it.each([
    ["its own name", "Push day"],
    ["another workout's name", "Legs"],
  ])(
    "reports it unreadable and writes nothing, with %s",
    async (_case, name) => {
      const { db, pushDay, record, stored } = await seed();

      const result = await updateWorkout(db, pushDay.id, {
        name,
        items: pushDay.items,
      });

      expect(result).toEqual({
        status: "unreadable",
        workout: { key: pushDay.id, name: "Push day" },
      });
      expect(await stored()).toEqual(record);
    },
  );
});

describe("setWorkoutArchived on a damaged record", () => {
  it.each([
    ["archiving an active one", {}, true],
    ["unarchiving an active one, already as asked", {}, false],
    [
      "archiving an archived one, already as asked",
      { archivedAt: ARCHIVED_AT },
      true,
    ],
    ["unarchiving an archived one", { archivedAt: ARCHIVED_AT }, false],
  ])("reports it unreadable when %s", async (_case, change, archived) => {
    const { db, pushDay, record, stored } = await seed(change);

    const result = await setWorkoutArchived(db, pushDay.id, archived, NOW);

    expect(result).toEqual({
      status: "unreadable",
      workout: { key: pushDay.id, name: "Push day" },
    });
    expect(await stored()).toEqual(record);
  });

  it("gives no name when the stored one is not text", async () => {
    const { db, pushDay } = await seed({ name: {} });

    const result = await setWorkoutArchived(db, pushDay.id, true, NOW);

    expect(result).toEqual({
      status: "unreadable",
      workout: { key: pushDay.id, name: undefined },
    });
  });

  it("still unarchives a record damaged only in archivedAt", async () => {
    const { db, pushDay, stored } = await seed(
      { archivedAt: "garbage" },
      false,
    );

    const result = await setWorkoutArchived(db, pushDay.id, false, NOW);

    expect(result).toEqual({ status: "unarchived" });
    expect(await stored()).not.toHaveProperty("archivedAt");
  });
});

describe("createWorkout beside a damaged record", () => {
  it.each([
    ["the name is an object", { name: {} }, "Pull day"],
    ["the name is a number", { name: 5 }, "Pull day"],
    ["the name is missing", { name: undefined }, "Pull day"],
    ["it holds the same name", {}, "Push day"],
  ])("creates when %s", async (_case, change, name) => {
    const { db, squat, pushDay, record, stored } = await seed(change);

    const result = await createWorkout(db, {
      name,
      items: [{ ...pushDay.items[1], exerciseId: squat.id }],
    });

    expect(result.status).toBe("created");
    expect(await stored()).toEqual(record);
  });
});
