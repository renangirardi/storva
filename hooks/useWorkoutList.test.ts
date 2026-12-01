import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { useWorkoutList } from "./useWorkoutList";

const databases = testDatabaseFactory("storva-use-workout-list-test");
const EXERCISE_ID = "00000000-0000-4000-8000-00000000000a";

afterEach(() => databases.dispose());

describe("useWorkoutList", () => {
  it("stays loading while the database is not open yet", () => {
    const { result } = renderHook(() => useWorkoutList(null));

    expect(result.current).toEqual({ status: "loading" });
  });

  it("lists the workouts A-Z", async () => {
    const db = databases.open();
    const legs = storedWorkout("Legs", [EXERCISE_ID]);
    const full = storedWorkout("Full body", [EXERCISE_ID]);
    await db.workouts.bulkAdd([legs, full]);

    const { result } = renderHook(() => useWorkoutList(db));

    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: [full, legs] }),
    );
  });

  it("follows a workout added later", async () => {
    const db = databases.open();
    const { result } = renderHook(() => useWorkoutList(db));
    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: [] }),
    );
    const legs = storedWorkout("Legs", [EXERCISE_ID]);

    await db.workouts.add(legs);

    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: [legs] }),
    );
  });
});
