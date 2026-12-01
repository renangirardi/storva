import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { workoutSessionRecord } from "@/testing/workoutFixtures";
import { useWorkoutInProgress } from "./useWorkoutInProgress";

const databases = testDatabaseFactory("storva-use-workout-in-progress-test");

afterEach(() => databases.dispose());

describe("useWorkoutInProgress", () => {
  it("stays loading while the database is not open yet", () => {
    const { result } = renderHook(() => useWorkoutInProgress(null, "w1"));

    expect(result.current).toEqual({ status: "loading" });
  });

  it("is false with no session", async () => {
    const db = databases.open();
    const { result } = renderHook(() => useWorkoutInProgress(db, "w1"));

    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: false }),
    );
  });

  it.each([
    ["an in-progress session of another workout", "in-progress", "w2"],
    ["a finished session of this workout", "finished", "w1"],
  ])("is false with only %s", async (_label, status, workoutId) => {
    const db = databases.open();
    // Seeded before the hook mounts, so its first ready value has read it.
    await db.workoutSessions.add(workoutSessionRecord("s1", status, workoutId));

    const { result } = renderHook(() => useWorkoutInProgress(db, "w1"));

    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: false }),
    );
  });

  it("turns true when a session of this workout starts elsewhere", async () => {
    const db = databases.open();
    const { result } = renderHook(() => useWorkoutInProgress(db, "w1"));
    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: false }),
    );

    await db.workoutSessions.add(
      workoutSessionRecord("s1", "in-progress", "w1"),
    );

    await waitFor(() =>
      expect(result.current).toEqual({ status: "ready", value: true }),
    );
  });
});
