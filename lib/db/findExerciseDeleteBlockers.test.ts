import { afterEach, describe, expect, it } from "vitest";
import {
  fixtureId,
  sessionRecord,
  testDatabaseFactory,
  workoutRecord,
} from "@/testing/exerciseFixtures";
import { findExerciseDeleteBlockers } from "./findExerciseDeleteBlockers";

const databases = testDatabaseFactory("storva-delete-blockers-test");
const BENCH_ID = "00000000-0000-4000-8000-0000000000b1";
const SQUAT_ID = "00000000-0000-4000-8000-0000000000b2";

afterEach(() => databases.dispose());

describe("findExerciseDeleteBlockers", () => {
  it("finds nothing when no workout or session exists", async () => {
    expect(
      await findExerciseDeleteBlockers(databases.open(), BENCH_ID),
    ).toEqual({ workoutNames: [], inProgressSession: false });
  });

  it("names every workout that uses the exercise, A-Z (criterion 16)", async () => {
    const db = databases.open();
    await db.workouts.bulkAdd([
      workoutRecord(fixtureId(), "Push day", [BENCH_ID]),
      workoutRecord(fixtureId(), "Legs", [SQUAT_ID]),
      workoutRecord(fixtureId(), "full body", [SQUAT_ID, BENCH_ID]),
    ]);

    expect(await findExerciseDeleteBlockers(db, BENCH_ID)).toEqual({
      workoutNames: ["full body", "Push day"],
      inProgressSession: false,
    });
  });

  it("flags an in-progress session that uses the exercise (criterion 17)", async () => {
    const db = databases.open();
    await db.workoutSessions.add(
      sessionRecord("s1", "in-progress", [SQUAT_ID, BENCH_ID]),
    );

    expect(
      (await findExerciseDeleteBlockers(db, BENCH_ID)).inProgressSession,
    ).toBe(true);
  });

  it("ignores finished sessions that use the exercise (criterion 17)", async () => {
    const db = databases.open();
    await db.workoutSessions.bulkAdd([
      sessionRecord("s1", "finished", [BENCH_ID]),
      sessionRecord("s2", "discarded", [BENCH_ID]),
    ]);

    expect(
      (await findExerciseDeleteBlockers(db, BENCH_ID)).inProgressSession,
    ).toBe(false);
  });

  it("ignores an in-progress session that does not use the exercise", async () => {
    const db = databases.open();
    await db.workoutSessions.add(
      sessionRecord("s1", "in-progress", [SQUAT_ID]),
    );

    expect(
      (await findExerciseDeleteBlockers(db, BENCH_ID)).inProgressSession,
    ).toBe(false);
  });
});
