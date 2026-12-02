import { describe, expect, it } from "vitest";
import { fixtureId } from "@/testing/exerciseFixtures";
import {
  pushDay,
  STARTED_AT,
  withoutIds,
  withoutSets,
} from "@/testing/sessionFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { buildWorkoutSession } from "./buildWorkoutSession";
import { indexExercisesById } from "./resolveWorkoutItems";

function sequence(...ids: string[]): () => string {
  let call = 0;
  return () => ids[call++] ?? fixtureId();
}

describe("buildWorkoutSession (criterion 2)", () => {
  it("snapshots each exercise and pre-fills exactly plannedSets sets from its defaults", () => {
    const { bench, running, workout } = pushDay();

    const result = buildWorkoutSession(
      workout,
      indexExercisesById([running, bench]),
      { now: STARTED_AT, generateId: fixtureId },
    );

    if (!result.ok) {
      throw new Error("Expected a session");
    }
    const { session } = result;
    expect(session).toMatchObject({
      status: "in-progress",
      workoutId: workout.id,
      workoutName: "Push day",
      startedAt: STARTED_AT.toISOString(),
      exerciseIds: [bench.id, running.id],
    });
    expect("finishedAt" in session).toBe(false);
    expect(session.exercises.map(withoutSets)).toEqual([
      {
        exerciseId: bench.id,
        exerciseName: "Bench press",
        measurementKind: "load",
        plannedSets: 3,
        restSec: 90,
        done: false,
      },
      {
        exerciseId: running.id,
        exerciseName: "Running",
        measurementKind: "duration",
        plannedSets: 2,
        restSec: 60,
        done: false,
      },
    ]);
    expect(withoutIds(session.exercises[0].sets)).toEqual(
      Array(3).fill({ kind: "load", loadKg: 10, reps: 10, done: false }),
    );
    expect(withoutIds(session.exercises[1].sets)).toEqual(
      Array(2).fill({ kind: "duration", durationSec: 1800, done: false }),
    );
  });

  it("gives the session and every set its own id from generateId", () => {
    const { bench, running, workout } = pushDay();
    const ids = Array.from({ length: 6 }, () => fixtureId());

    const result = buildWorkoutSession(
      workout,
      indexExercisesById([bench, running]),
      { now: STARTED_AT, generateId: sequence(...ids) },
    );

    if (!result.ok) {
      throw new Error("Expected a session");
    }
    const setIds = result.session.exercises.flatMap((e) =>
      e.sets.map((s) => s.id),
    );
    expect(new Set([...setIds, result.session.id]).size).toBe(6);
  });

  it("refuses a workout with an item whose exercise is missing (criterion 4)", () => {
    const { bench, workout } = pushDay();

    expect(
      buildWorkoutSession(workout, indexExercisesById([bench]), {
        now: STARTED_AT,
        generateId: fixtureId,
      }),
    ).toEqual({ ok: false, reason: "missing-exercise" });
  });

  it("uses the exercise's current name, not anything stored on the workout", () => {
    const { bench, running } = pushDay();
    const renamed = { ...bench, name: "Bench press (flat)" };
    const workout = storedWorkout("Legs", [renamed.id, running.id]);

    const result = buildWorkoutSession(
      workout,
      indexExercisesById([renamed, running]),
      { now: STARTED_AT, generateId: fixtureId },
    );

    expect(result.ok && result.session.exercises[0].exerciseName).toBe(
      "Bench press (flat)",
    );
  });
});
