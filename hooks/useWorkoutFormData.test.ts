import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { spyOnStore } from "@/testing/rawIndexedDb";
import { seedUnreadablePushDay } from "@/testing/unreadableWorkoutFixtures";
import { useWorkoutFormData } from "./useWorkoutFormData";

const databases = testDatabaseFactory("storva-use-workout-form-data-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

describe("useWorkoutFormData", () => {
  it("stays loading while the database is not open yet", () => {
    const { result } = renderHook(() => useWorkoutFormData(null));

    expect(result.current).toEqual({ status: "loading" });
  });

  it("gives readable exercises, unreadable keys and the workouts", async () => {
    const db = databases.open();
    const { bench, squat, pushDay } = await seedUnreadablePushDay(db);

    const { result } = renderHook(() => useWorkoutFormData(db));

    await waitFor(() =>
      expect(result.current).toEqual({
        status: "ready",
        value: {
          exercises: [squat],
          unreadableIds: new Set([bench.id]),
          existingWorkouts: [pushDay],
        },
      }),
    );
  });

  it("follows a repair", async () => {
    const db = databases.open();
    const { bench } = await seedUnreadablePushDay(db);
    const { result } = renderHook(() => useWorkoutFormData(db));
    const unreadable = () =>
      result.current.status === "ready"
        ? [...result.current.value.unreadableIds]
        : undefined;
    await waitFor(() => expect(unreadable()).toEqual([bench.id]));

    await db.exercises.put(bench);

    await waitFor(() => expect(unreadable()).toEqual([]));
  });

  it("fails when the exercises can't be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = databases.open();
    await seedUnreadablePushDay(db);
    spyOnStore("exercises", "getAll", () => true);
    spyOnStore("exercises", "openCursor", () => true);

    const { result } = renderHook(() => useWorkoutFormData(db));

    await waitFor(() => expect(result.current).toEqual({ status: "failed" }));
  });

  it("stays ready with no workouts when only the workouts can't be read", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const db = databases.open();
    const { squat } = await seedUnreadablePushDay(db);
    const getAll = spyOnStore("workouts", "getAll", () => true);
    const cursor = spyOnStore("workouts", "openCursor", () => true);

    const { result } = renderHook(() => useWorkoutFormData(db));

    await waitFor(() => expect(error).toHaveBeenCalled());
    await waitFor(() =>
      expect(result.current).toMatchObject({
        status: "ready",
        value: { exercises: [squat], existingWorkouts: [] },
      }),
    );
    expect(getAll.failures + cursor.failures).toBeGreaterThan(0);
  });
});
