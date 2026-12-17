import { afterEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { seedPushDay } from "@/testing/sessionFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { createWorkout } from "./createWorkout";
import { deleteExercise } from "./deleteExercise";
import { deleteWorkout } from "./deleteWorkout";
import { finishWorkoutSession } from "./finishWorkoutSession";
import { getInProgressSessions } from "./getInProgressSessions";
import { listHistoryEntries } from "./listHistoryEntries";
import { listWorkouts } from "./listWorkouts";
import { setWorkoutArchived } from "./setWorkoutArchived";
import { startWorkoutSession } from "./startWorkoutSession";
import { updateWorkout } from "./updateWorkout";
import { isWorkoutArchived } from "@/lib/domain/workout";

// Feature Brief docs/features/workout-archive.md, criterion 5 (in-progress
// session) and criterion 6 (unchanged rules), against a real database.

const databases = testDatabaseFactory("storva-workout-archive-integration");
const START = new Date("2026-12-16T09:00:00.000Z");
const ARCHIVE_AT = new Date("2026-12-16T09:10:00.000Z");
const FINISH = new Date("2026-12-16T09:30:00.000Z");

afterEach(() => databases.dispose());

async function seeded() {
  const db = databases.open();
  const { bench, running, workout } = await seedPushDay(db);
  const legDay = storedWorkout("Leg day", [running.id]);
  await db.workouts.add(legDay);
  return { db, bench, running, pushDay: workout, legDay };
}

describe("archiving a workout whose session is in progress (workout-archive criterion 5)", () => {
  it("keeps the session readable and unchanged, finishes into history under the old name, and leaves only Leg day startable", async () => {
    const { db, pushDay } = await seeded();
    const started = await startWorkoutSession(db, pushDay.id, START);
    if (started.status !== "started") throw new Error("expected started");

    expect(await setWorkoutArchived(db, pushDay.id, true, ARCHIVE_AT)).toEqual({
      status: "archived",
    });

    const { readable } = await getInProgressSessions(db);
    expect(readable).toEqual(started.session);
    expect(readable?.workoutName).toBe("Push day");

    const finished = await finishWorkoutSession(db, started.session.id, FINISH);
    expect(finished.status).toBe("finished");
    const history = await listHistoryEntries(db);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ readable: true });
    expect(JSON.stringify(history[0])).toContain("Push day");

    const startable = (await listWorkouts(db)).filter(
      (workout) => !isWorkoutArchived(workout),
    );
    expect(startable.map((workout) => workout.name)).toEqual(["Leg day"]);
  });

  it("allows starting an archived workout by id (Start is not refused in the other-window case)", async () => {
    const { db, pushDay } = await seeded();
    await setWorkoutArchived(db, pushDay.id, true, ARCHIVE_AT);

    const started = await startWorkoutSession(db, pushDay.id, START);

    expect(started.status).toBe("started");
  });
});

describe("rules that do not change for an archived workout (workout-archive criterion 6)", () => {
  it("refuses creating a workout whose name matches an archived one, ignoring case", async () => {
    const { db, bench, pushDay } = await seeded();
    await setWorkoutArchived(db, pushDay.id, true, ARCHIVE_AT);

    const result = await createWorkout(db, {
      name: "push day",
      items: [
        { id: crypto.randomUUID(), exerciseId: bench.id, plannedSets: 3 },
      ],
    });

    expect(result).toEqual({ status: "duplicate-name" });
    expect(await db.workouts.count()).toBe(2);
  });

  it("blocks deleting an exercise used by an archived workout and names that workout", async () => {
    const { db, bench, pushDay } = await seeded();
    await setWorkoutArchived(db, pushDay.id, true, ARCHIVE_AT);

    expect(await deleteExercise(db, bench.id)).toEqual({
      status: "blocked",
      blockers: { workoutNames: ["Push day"], inProgressSession: false },
    });
    expect(await db.exercises.get(bench.id)).toEqual(bench);
  });

  it("deletes an archived workout", async () => {
    const { db, pushDay } = await seeded();
    await setWorkoutArchived(db, pushDay.id, true, ARCHIVE_AT);

    expect(await deleteWorkout(db, pushDay.id)).toEqual({ status: "deleted" });
    expect(await db.workouts.get(pushDay.id)).toBeUndefined();
  });

  it("keeps archivedAt when an archived workout is updated through updateWorkout", async () => {
    const { db, bench, pushDay } = await seeded();
    await setWorkoutArchived(db, pushDay.id, true, ARCHIVE_AT);

    const result = await updateWorkout(db, pushDay.id, {
      name: "Push day v2",
      items: [
        { id: crypto.randomUUID(), exerciseId: bench.id, plannedSets: 2 },
      ],
    });

    expect(result.status).toBe("updated");
    expect((await db.workouts.get(pushDay.id))?.archivedAt).toBe(
      ARCHIVE_AT.toISOString(),
    );
  });

  it("still rejects an invalid workout input, archived neighbours or not", async () => {
    const { db, pushDay } = await seeded();
    await setWorkoutArchived(db, pushDay.id, true, ARCHIVE_AT);

    await expect(
      createWorkout(db, { name: "", items: [] }),
    ).rejects.toBeInstanceOf(ZodError);
  });

  it("lists archived and active workouts together from listWorkouts, A-Z", async () => {
    const { db, pushDay } = await seeded();
    await setWorkoutArchived(db, pushDay.id, true, ARCHIVE_AT);

    expect((await listWorkouts(db)).map((workout) => workout.name)).toEqual([
      "Leg day",
      "Push day",
    ]);
  });
});
