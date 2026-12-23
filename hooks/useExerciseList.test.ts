import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  durationExercise,
  loadExercise,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import { useExerciseLibrary, useExerciseList } from "./useExerciseList";

const databases = testDatabaseFactory("storva-use-exercise-list-test");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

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

describe("useExerciseLibrary and unreadable records", () => {
  async function seeded() {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = databases.open();
    const squat = loadExercise("Squat");
    const bench = loadExercise("Bench press");
    await addRawExercises(db, squat, withNullMeasurement(bench));
    return { db, squat, bench };
  }

  it("stays loading while the database is not open yet", () => {
    const { result } = renderHook(() => useExerciseLibrary(null));

    expect(result.current).toEqual({ status: "loading" });
  });

  it("returns the readable and the unreadable ones together", async () => {
    const { db, squat, bench } = await seeded();

    const { result } = renderHook(() => useExerciseLibrary(db));

    await waitFor(() =>
      expect(result.current).toEqual({
        status: "ready",
        value: {
          readable: [squat],
          unreadable: [{ key: bench.id, name: "Bench press" }],
        },
      }),
    );
  });

  it("gives useExerciseList the readable ones only", async () => {
    const { db } = await seeded();

    const { result } = renderHook(() => useExerciseList(db));

    await waitFor(() => expect(namesOf(result.current)).toEqual(["Squat"]));
  });

  it("fails as a whole on a database error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db } = await seeded();
    vi.spyOn(db.exercises, "toArray").mockRejectedValue(
      new Error("Read failed"),
    );

    const { result } = renderHook(() => useExerciseLibrary(db));

    await waitFor(() => expect(result.current).toEqual({ status: "failed" }));
  });
});
