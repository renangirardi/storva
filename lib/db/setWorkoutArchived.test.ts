import { afterEach, describe, expect, it } from "vitest";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { putRawRecord } from "@/testing/rawIndexedDb";
import { storedWorkout, workoutSessionRecord } from "@/testing/workoutFixtures";
import { setWorkoutArchived } from "./setWorkoutArchived";

const DATABASE_NAME = "storva-set-workout-archived-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const NOW = new Date("2026-12-16T10:00:00.000Z");
const HOOK_CLOCK = new Date("2026-12-16T10:00:05.000Z");
const LATER = new Date("2026-12-17T08:00:00.000Z");

afterEach(() => databases.dispose());

async function seeded() {
  const db = databases.open(() => HOOK_CLOCK);
  const bench = loadExercise("Bench press");
  await db.exercises.add(bench);
  const pushDay = storedWorkout("Push day", [bench.id], {
    plannedSets: [4],
  });
  await db.workouts.add(pushDay);
  return { db, bench, pushDay };
}

describe("setWorkoutArchived (workout-archive criterion 1)", () => {
  it("archives: stores archivedAt, moves updatedAt, keeps id, name, items and createdAt", async () => {
    const { db, pushDay } = await seeded();

    expect(await setWorkoutArchived(db, pushDay.id, true, NOW)).toEqual({
      status: "archived",
    });

    expect(await db.workouts.get(pushDay.id)).toEqual({
      ...pushDay,
      archivedAt: "2026-12-16T10:00:00.000Z",
      updatedAt: HOOK_CLOCK.toISOString(),
    });
  });

  it("returns unchanged and leaves updatedAt when it is already archived", async () => {
    const { db, pushDay } = await seeded();
    await setWorkoutArchived(db, pushDay.id, true, NOW);
    const before = await db.workouts.get(pushDay.id);

    expect(await setWorkoutArchived(db, pushDay.id, true, LATER)).toEqual({
      status: "unchanged",
    });

    expect(await db.workouts.get(pushDay.id)).toEqual(before);
  });

  it("unarchives: the stored record has no archivedAt key", async () => {
    const { db, pushDay } = await seeded();
    await setWorkoutArchived(db, pushDay.id, true, NOW);

    expect(await setWorkoutArchived(db, pushDay.id, false, LATER)).toEqual({
      status: "unarchived",
    });

    const stored = await db.workouts.get(pushDay.id);
    expect(stored).toBeDefined();
    expect("archivedAt" in (stored as object)).toBe(false);
    expect(stored).toEqual({ ...pushDay, updatedAt: HOOK_CLOCK.toISOString() });
  });

  it("returns unchanged when unarchiving an active workout, writing nothing", async () => {
    const { db, pushDay } = await seeded();

    expect(await setWorkoutArchived(db, pushDay.id, false, NOW)).toEqual({
      status: "unchanged",
    });

    expect(await db.workouts.get(pushDay.id)).toEqual(pushDay);
  });

  it("returns not-found for an unknown id and writes nothing", async () => {
    const { db, pushDay } = await seeded();

    expect(await setWorkoutArchived(db, "missing", true, NOW)).toEqual({
      status: "not-found",
    });

    expect(await db.workouts.toArray()).toEqual([pushDay]);
  });

  it("archives and unarchives while the workout's session is in progress, leaving the session alone", async () => {
    const { db, pushDay } = await seeded();
    const session = workoutSessionRecord("s1", "in-progress", pushDay.id);
    await db.workoutSessions.add(session);

    expect(await setWorkoutArchived(db, pushDay.id, true, NOW)).toEqual({
      status: "archived",
    });
    expect(await setWorkoutArchived(db, pushDay.id, false, LATER)).toEqual({
      status: "unarchived",
    });

    expect(await db.workoutSessions.toArray()).toEqual([session]);
  });

  it("does not touch other workouts", async () => {
    const { db, bench, pushDay } = await seeded();
    const legDay = storedWorkout("Leg day", [bench.id]);
    await db.workouts.add(legDay);

    await setWorkoutArchived(db, pushDay.id, true, NOW);

    expect(await db.workouts.get(legDay.id)).toEqual(legDay);
  });

  it("treats a malformed stored archivedAt as archived: archive is unchanged, unarchive removes it", async () => {
    const { db, pushDay } = await seeded();
    await putRawRecord(DATABASE_NAME, "workouts", {
      ...pushDay,
      archivedAt: "not a date",
    });

    expect(await setWorkoutArchived(db, pushDay.id, true, NOW)).toEqual({
      status: "unchanged",
    });
    expect(await setWorkoutArchived(db, pushDay.id, false, LATER)).toEqual({
      status: "unarchived",
    });

    const stored = await db.workouts.get(pushDay.id);
    expect("archivedAt" in (stored as object)).toBe(false);
  });

  it("archives once when two windows archive at the same time", async () => {
    const { db, pushDay } = await seeded();

    const results = await Promise.all([
      setWorkoutArchived(db, pushDay.id, true, NOW),
      setWorkoutArchived(db, pushDay.id, true, LATER),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([
      "archived",
      "unchanged",
    ]);
    expect((await db.workouts.get(pushDay.id))?.archivedAt).toBe(
      NOW.toISOString(),
    );
  });
});
