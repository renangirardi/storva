import { afterEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { seedPushDaySession } from "@/testing/sessionFixtures";
import { editWorkoutSession } from "./editWorkoutSession";
import { StorvaDatabase } from "./storvaDatabase";

const DATABASE_NAME = "storva-edit-session-test";
const databases = testDatabaseFactory(DATABASE_NAME);
let otherWindow: StorvaDatabase | undefined;

afterEach(async () => {
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

async function seeded() {
  const db = databases.open();
  const { session } = await seedPushDaySession(db);
  const [bench, running] = session.exercises;
  return { db, session, bench, running };
}

describe("editWorkoutSession", () => {
  it("stores a set's new load on that set only (criterion 5)", async () => {
    const { db, session, bench } = await seeded();

    const result = await editWorkoutSession(db, session.id, {
      type: "load",
      exerciseId: bench.exerciseId,
      setId: bench.sets[2].id,
      loadKg: 12.5,
    });

    expect(result).toEqual({ status: "saved" });
    const stored = await db.workoutSessions.get(session.id);
    expect(stored?.exercises[0].sets).toEqual([
      bench.sets[0],
      bench.sets[1],
      { ...bench.sets[2], loadKg: 12.5 },
    ]);
    expect(stored?.exercises[1]).toEqual(session.exercises[1]);
  });

  it("stores an added set with a new UUID", async () => {
    const { db, session, bench } = await seeded();

    await editWorkoutSession(
      db,
      session.id,
      { type: "add-set", exerciseId: bench.exerciseId },
      { generateId: () => "00000000-0000-4000-8000-0000000abcde" },
    );

    expect(
      (await db.workoutSessions.get(session.id))?.exercises[0].sets[3].id,
    ).toBe("00000000-0000-4000-8000-0000000abcde");
  });

  it("keeps both of two edits made to different fields from two windows", async () => {
    const { db, session, bench, running } = await seeded();
    otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

    await Promise.all([
      editWorkoutSession(db, session.id, {
        type: "load",
        exerciseId: bench.exerciseId,
        setId: bench.sets[0].id,
        loadKg: 120,
      }),
      editWorkoutSession(otherWindow, session.id, {
        type: "duration",
        exerciseId: running.exerciseId,
        setId: running.sets[1].id,
        durationSec: 1500,
      }),
    ]);

    const stored = await db.workoutSessions.get(session.id);
    expect(stored?.exercises[0].sets[0]).toMatchObject({ loadKg: 120 });
    const set = stored?.exercises[1].sets[1];
    expect(set?.kind === "duration" && set.durationSec).toBe(1500);
  });

  it("reports unchanged for a set another window removed, writing nothing", async () => {
    const { db, session, bench } = await seeded();
    await editWorkoutSession(db, session.id, {
      type: "remove-last-set",
      exerciseId: bench.exerciseId,
    });
    const before = await db.workoutSessions.get(session.id);

    const result = await editWorkoutSession(db, session.id, {
      type: "reps",
      exerciseId: bench.exerciseId,
      setId: bench.sets[2].id,
      reps: 5,
    });

    expect(result).toEqual({ status: "unchanged" });
    expect(await db.workoutSessions.get(session.id)).toEqual(before);
  });

  it("refuses to edit a finished session", async () => {
    const { db, session, bench } = await seeded();
    await db.workoutSessions.update(session.id, {
      status: "finished",
      finishedAt: "2026-11-30T21:00:00.000Z",
    });
    const before = await db.workoutSessions.get(session.id);

    expect(
      await editWorkoutSession(db, session.id, {
        type: "load",
        exerciseId: bench.exerciseId,
        setId: bench.sets[0].id,
        loadKg: 5,
      }),
    ).toEqual({ status: "not-in-progress" });
    expect(await db.workoutSessions.get(session.id)).toEqual(before);
  });

  it("refuses to edit a session that no longer exists", async () => {
    const { db, session, bench } = await seeded();
    await db.workoutSessions.delete(session.id);

    expect(
      await editWorkoutSession(db, session.id, {
        type: "load",
        exerciseId: bench.exerciseId,
        setId: bench.sets[0].id,
        loadKg: 5,
      }),
    ).toEqual({ status: "not-in-progress" });
    expect(await db.workoutSessions.count()).toBe(0);
  });

  it("throws a ZodError for an out-of-range value and stores nothing", async () => {
    const { db, session, bench } = await seeded();

    await expect(
      editWorkoutSession(db, session.id, {
        type: "load",
        exerciseId: bench.exerciseId,
        setId: bench.sets[0].id,
        loadKg: 501,
      }),
    ).rejects.toBeInstanceOf(ZodError);
    expect(await db.workoutSessions.get(session.id)).toEqual(session);
  });

  it("stores a -0 load as 0 (criterion 21)", async () => {
    const { db, session, bench } = await seeded();

    await editWorkoutSession(db, session.id, {
      type: "load",
      exerciseId: bench.exerciseId,
      setId: bench.sets[0].id,
      loadKg: -0,
    });

    const set = (await db.workoutSessions.get(session.id))?.exercises[0]
      .sets[0];
    const loadKg = set?.kind === "load" ? set.loadKg : undefined;
    expect(Object.is(loadKg, -0)).toBe(false);
    expect(loadKg).toBe(0);
  });
});
