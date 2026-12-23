import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { useExercise } from "./useExercise";

const databases = testDatabaseFactory("storva-use-exercise-test");

afterEach(() => databases.dispose());

describe("useExercise", () => {
  it("stays loading while the database is not open yet", () => {
    const { result } = renderHook(() => useExercise(null, "any"));

    expect(result.current).toEqual({ status: "loading" });
  });

  it("returns the exercise for a known id", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await db.exercises.add(bench);

    const { result } = renderHook(() => useExercise(db, bench.id));

    await waitFor(() =>
      expect(result.current).toEqual({
        status: "ready",
        value: { readable: true, exercise: bench },
      }),
    );
  });

  it("is ready with undefined when there is no id", async () => {
    const db = databases.open();

    const { result } = renderHook(() => useExercise(db, null));

    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: undefined }),
    );
  });

  it("is ready with undefined for an unknown id", async () => {
    const db = databases.open();

    const { result } = renderHook(() => useExercise(db, "no-such-id"));

    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: undefined }),
    );
  });

  it("turns undefined when the exercise is deleted elsewhere", async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await db.exercises.add(bench);
    const { result } = renderHook(() => useExercise(db, bench.id));
    await waitFor(() =>
      expect(result.current).toEqual({
        status: "ready",
        value: { readable: true, exercise: bench },
      }),
    );

    await db.exercises.delete(bench.id);

    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: undefined }),
    );
  });
});
