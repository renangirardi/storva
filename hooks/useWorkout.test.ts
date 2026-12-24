import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { useWorkout } from "./useWorkout";

const databases = testDatabaseFactory("storva-use-workout-test");
const EXERCISE_ID = "00000000-0000-4000-8000-00000000000a";

afterEach(() => databases.dispose());

describe("useWorkout", () => {
  it("stays loading while the database is not open yet", () => {
    const { result } = renderHook(() => useWorkout(null, "any"));

    expect(result.current).toEqual({ status: "loading" });
  });

  it("is ready with undefined when there is no id", async () => {
    const db = databases.open();
    const { result } = renderHook(() => useWorkout(db, null));

    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: undefined }),
    );
  });

  it("turns undefined when the workout is deleted elsewhere", async () => {
    const db = databases.open();
    const legs = storedWorkout("Legs", [EXERCISE_ID]);
    await db.workouts.add(legs);
    const { result } = renderHook(() => useWorkout(db, legs.id));
    await waitFor(() =>
      expect(result.current).toEqual({
        status: "ready",
        value: { readable: true, workout: legs },
      }),
    );

    await db.workouts.delete(legs.id);

    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: undefined }),
    );
  });
});
