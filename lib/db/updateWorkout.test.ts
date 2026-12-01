import { afterEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  fixtureId,
  loadExercise,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { updateWorkout } from "./updateWorkout";

const databases = testDatabaseFactory("storva-update-workout-test");
const LATER = new Date("2026-04-01T09:30:00.000Z");

afterEach(() => databases.dispose());

async function seeded() {
  const db = databases.open(() => LATER);
  const a = loadExercise("A");
  const b = loadExercise("B");
  const c = loadExercise("C");
  await db.exercises.bulkAdd([a, b, c]);
  const pushDay = storedWorkout("Push day", [a.id, b.id, c.id], {
    plannedSets: [3, 4, 5],
  });
  await db.workouts.add(pushDay);
  return { db, a, b, c, pushDay };
}

describe("updateWorkout", () => {
  it("renames, keeping id and createdAt and moving updatedAt (criterion 9)", async () => {
    const { db, pushDay } = await seeded();

    const result = await updateWorkout(db, pushDay.id, {
      name: "Push day (heavy)",
      items: pushDay.items,
    });

    expect(result).toEqual({
      status: "updated",
      workout: {
        ...pushDay,
        name: "Push day (heavy)",
        updatedAt: LATER.toISOString(),
      },
    });
  });

  it("stores a new order with each item's id and plannedSets kept (criterion 7)", async () => {
    const { db, pushDay } = await seeded();
    const [a, b, c] = pushDay.items;

    await updateWorkout(db, pushDay.id, { name: "Push day", items: [a, c, b] });

    expect((await db.workouts.get(pushDay.id))?.items).toEqual([a, c, b]);
  });

  it("stores a removal with the other ids kept and the exercise untouched (criterion 8)", async () => {
    const { db, pushDay, b } = await seeded();
    const [itemA, , itemC] = pushDay.items;

    await updateWorkout(db, pushDay.id, {
      name: "Push day",
      items: [itemA, itemC],
    });

    expect((await db.workouts.get(pushDay.id))?.items).toEqual([itemA, itemC]);
    expect(await db.exercises.get(b.id)).toEqual(b);
  });

  it("stores a changed plannedSets for that item only (criterion 10)", async () => {
    const { db, pushDay } = await seeded();
    const items = pushDay.items.map((item, index) =>
      index === 0 ? { ...item, plannedSets: 12 } : item,
    );

    await updateWorkout(db, pushDay.id, { name: "Push day", items });

    expect(
      (await db.workouts.get(pushDay.id))?.items.map((i) => i.plannedSets),
    ).toEqual([12, 4, 5]);
  });

  it("writes nothing when nothing changed, so updatedAt stays", async () => {
    const { db, pushDay } = await seeded();

    await updateWorkout(db, pushDay.id, {
      name: pushDay.name,
      items: pushDay.items,
    });

    expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
  });

  it("accepts a case-only rename of itself (criterion 13)", async () => {
    const { db, pushDay } = await seeded();

    const result = await updateWorkout(db, pushDay.id, {
      name: "Push Day",
      items: pushDay.items,
    });

    expect(result.status).toBe("updated");
  });

  it("refuses another workout's name and writes nothing", async () => {
    const { db, pushDay, a } = await seeded();
    await db.workouts.add(storedWorkout("Legs", [a.id]));

    const result = await updateWorkout(db, pushDay.id, {
      name: " legs ",
      items: pushDay.items,
    });

    expect(result).toEqual({ status: "duplicate-name" });
    expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
  });

  it("reports not-found for a workout deleted in another window", async () => {
    const { db, pushDay } = await seeded();
    await db.workouts.delete(pushDay.id);

    const result = await updateWorkout(db, pushDay.id, {
      name: "Push day",
      items: pushDay.items,
    });

    expect(result).toEqual({ status: "not-found" });
    expect(await db.workouts.count()).toBe(0);
  });

  it("refuses items whose exercise is gone and writes nothing", async () => {
    const { db, pushDay } = await seeded();
    const gone = fixtureId();
    const items = [
      ...pushDay.items,
      { id: crypto.randomUUID(), exerciseId: gone, plannedSets: 3 },
    ];

    const result = await updateWorkout(db, pushDay.id, {
      name: "Push day",
      items,
    });

    expect(result).toEqual({
      status: "missing-exercises",
      exerciseIds: [gone],
    });
    expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
  });

  it("throws a ZodError for invalid input and writes nothing", async () => {
    const { db, pushDay } = await seeded();

    await expect(
      updateWorkout(db, pushDay.id, { name: "", items: pushDay.items }),
    ).rejects.toBeInstanceOf(ZodError);
    expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
  });

  it("lets one of two imported same-name workouts be renamed away, ignoring itself", async () => {
    const { db, pushDay, a } = await seeded();
    // An import may bring a second workout with the same name (Edge cases).
    const copy = storedWorkout("Push day", [a.id]);
    await db.workouts.add(copy);

    const result = await updateWorkout(db, copy.id, {
      name: "Push day (copy)",
      items: copy.items,
    });

    expect(result.status).toBe("updated");
    expect((await db.workouts.get(copy.id))?.name).toBe("Push day (copy)");
    expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
  });

  it("never writes workout_sessions", async () => {
    const { db, pushDay } = await seeded();
    await db.workoutSessions.add({
      id: "s1",
      status: "in-progress",
      workoutId: pushDay.id,
    } as never);
    const sessionsBefore = await db.workoutSessions.toArray();

    await updateWorkout(db, pushDay.id, {
      name: "Renamed",
      items: pushDay.items.slice(1),
    });

    expect(await db.workoutSessions.toArray()).toEqual(sessionsBefore);
  });
});

describe("updateWorkout with an imported duplicate name (fix cycle)", () => {
  it("saves changed items when the name is unchanged", async () => {
    const { db, pushDay, a } = await seeded();
    await db.workouts.add(storedWorkout("Push day", [a.id]));
    const items = pushDay.items.map((item) => ({ ...item, plannedSets: 6 }));

    const result = await updateWorkout(db, pushDay.id, {
      name: "  Push   day ",
      items,
    });

    expect(result.status).toBe("updated");
    expect((await db.workouts.get(pushDay.id))?.items).toEqual(items);
  });

  it("refuses a case-only change that clashes with the other workout", async () => {
    const { db, pushDay, a } = await seeded();
    await db.workouts.add(storedWorkout("Push day", [a.id]));

    const result = await updateWorkout(db, pushDay.id, {
      name: "PUSH DAY",
      items: pushDay.items,
    });

    expect(result).toEqual({ status: "duplicate-name" });
    expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
  });
});
