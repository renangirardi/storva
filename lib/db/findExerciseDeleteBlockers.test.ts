import { afterEach, describe, expect, it } from "vitest";
import {
  sessionRecord,
  testDatabaseFactory,
  workoutRecord,
} from "@/testing/exerciseFixtures";
import { findExerciseDeleteBlockers } from "./findExerciseDeleteBlockers";

const databases = testDatabaseFactory("storva-delete-blockers-test");
const BENCH_ID = "bench";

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
      workoutRecord("w1", "Push day", [BENCH_ID]),
      workoutRecord("w2", "Legs", ["squat"]),
      workoutRecord("w3", "full body", ["squat", BENCH_ID]),
    ]);

    expect(await findExerciseDeleteBlockers(db, BENCH_ID)).toEqual({
      workoutNames: ["full body", "Push day"],
      inProgressSession: false,
    });
  });

  it("flags an in-progress session that uses the exercise (criterion 17)", async () => {
    const db = databases.open();
    await db.workoutSessions.add(
      sessionRecord("s1", "in-progress", ["squat", BENCH_ID]),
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
    await db.workoutSessions.add(sessionRecord("s1", "in-progress", ["squat"]));

    expect(
      (await findExerciseDeleteBlockers(db, BENCH_ID)).inProgressSession,
    ).toBe(false);
  });
});
