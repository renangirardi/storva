import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  durationExercise,
  loadExercise,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { useExerciseList } from "./useExerciseList";

const databases = testDatabaseFactory("storva-use-exercise-list-test");

afterEach(() => databases.dispose());

function namesOf(state: ReturnType<typeof useExerciseList>): string[] | null {
  return state.status === "ready"
    ? state.value.map((exercise) => exercise.name)
    : null;
}

describe("useExerciseList", () => {
  it("stays loading while the database is not open yet", () => {
    const { result } = renderHook(() => useExerciseList(null));

    expect(result.current).toEqual({ status: "loading" });
  });

  it("returns the exercises sorted A-Z", async () => {
    const db = databases.open();
    await db.exercises.bulkAdd([
      loadExercise("Squat"),
      durationExercise("Running"),
      loadExercise("bench press"),
    ]);

    const { result } = renderHook(() => useExerciseList(db));

    await waitFor(() =>
      expect(namesOf(result.current)).toEqual([
        "bench press",
        "Running",
        "Squat",
      ]),
    );
  });

  it("updates when an exercise is added, then deleted", async () => {
    const db = databases.open();
    const { result } = renderHook(() => useExerciseList(db));
    await waitFor(() => expect(namesOf(result.current)).toEqual([]));

    const squat = loadExercise("Squat");
    await db.exercises.add(squat);
    await waitFor(() => expect(namesOf(result.current)).toEqual(["Squat"]));

    await db.exercises.delete(squat.id);
    await waitFor(() => expect(namesOf(result.current)).toEqual([]));
  });
});
