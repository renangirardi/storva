import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { spyOnStore } from "@/testing/rawIndexedDb";
import { withoutItems } from "@/testing/unreadableWorkoutFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { useUnreadableWorkoutDelete } from "./useUnreadableWorkoutDelete";

const databases = testDatabaseFactory("storva-use-unreadable-workout-test");
const IN_PROGRESS = "This workout is in progress. Finish or discard it first.";
const FAILED = "Couldn't delete the workout. Try again.";

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function setup(record: { id: string } = withoutItems("Push day")) {
  const db = databases.open();
  await db.workouts.add(record as never);
  const onGone = vi.fn();
  const view = renderHook(() =>
    useUnreadableWorkoutDelete(db, record.id, onGone),
  );
  const startSession = () =>
    db.workoutSessions.add({
      id: "s",
      status: "in-progress",
      workoutId: record.id,
    } as never);
  return { db, id: record.id, onGone, startSession, ...view };
}

describe("useUnreadableWorkoutDelete", () => {
  it("asks first, and deletes nothing on cancel", async () => {
    const { db, result, onGone } = await setup();

    await act(() => result.current.request());
    expect(result.current.confirming).toBe(true);
    act(() => result.current.cancel());

    expect(result.current.confirming).toBe(false);
    expect(await db.workouts.count()).toBe(1);
    expect(onGone).not.toHaveBeenCalled();
  });

  it("says so and asks nothing when the workout is in progress", async () => {
    const { result, onGone, startSession } = await setup();
    await startSession();

    await act(() => result.current.request());

    expect(result.current).toMatchObject({
      message: IN_PROGRESS,
      confirming: false,
      busy: false,
    });
    expect(onGone).not.toHaveBeenCalled();
  });

  it("keeps a workout whose session started while asking", async () => {
    const { db, result, onGone, startSession } = await setup();
    await act(() => result.current.request());
    await startSession();

    await act(() => result.current.confirm());

    expect(result.current).toMatchObject({
      message: IN_PROGRESS,
      confirming: false,
    });
    expect(onGone).not.toHaveBeenCalled();
    expect(await db.workouts.count()).toBe(1);
  });

  it("reports a deleted workout as gone and leaves its dialog open", async () => {
    const { db, result, onGone } = await setup();
    await act(() => result.current.request());

    await act(() => result.current.confirm());

    expect(result.current).toMatchObject({ message: null, confirming: true });
    expect(onGone).toHaveBeenCalledTimes(1);
    expect(await db.workouts.count()).toBe(0);
  });

  it("keeps a readable record and reports it as gone", async () => {
    const legs = storedWorkout("Legs", [loadExercise("Squat").id]);
    const { db, result, onGone } = await setup(legs);
    await act(() => result.current.request());

    await act(() => result.current.confirm());

    expect(result.current).toMatchObject({ message: null, confirming: false });
    expect(onGone).toHaveBeenCalledTimes(1);
    expect(await db.workouts.toArray()).toEqual([legs]);
  });

  it("reports a record that is not found as gone", async () => {
    const { db, id, result, onGone } = await setup();
    await act(() => result.current.request());
    await db.workouts.delete(id);

    await act(() => result.current.confirm());

    expect(result.current).toMatchObject({ message: null, confirming: false });
    expect(onGone).toHaveBeenCalledTimes(1);
  });

  it("keeps the record and says so when the delete fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, result, onGone } = await setup();
    await act(() => result.current.request());
    const store = spyOnStore("workouts", "delete", () => true);

    await act(() => result.current.confirm());

    expect(result.current).toMatchObject({
      message: FAILED,
      confirming: false,
      busy: false,
    });
    expect(store.failures).toBe(1);
    expect(onGone).not.toHaveBeenCalled();
    vi.restoreAllMocks();
    expect(await db.workouts.count()).toBe(1);
  });

  it("deletes once when confirmed twice in a row", async () => {
    const { result, onGone } = await setup();
    await act(() => result.current.request());
    const store = spyOnStore("workouts", "delete");

    await act(async () => {
      await Promise.all([result.current.confirm(), result.current.confirm()]);
    });

    expect(store.calls).toBe(1);
    expect(onGone).toHaveBeenCalledTimes(1);
  });

  it("reports an unmount while the dialog is open", async () => {
    const { result, onGone, unmount } = await setup();
    await act(() => result.current.request());

    unmount();

    expect(onGone).toHaveBeenCalledTimes(1);
  });

  it("reports nothing on unmount once the dialog is closed", async () => {
    const { result, onGone, unmount } = await setup();
    await act(() => result.current.request());
    act(() => result.current.cancel());

    unmount();

    expect(onGone).not.toHaveBeenCalled();
  });
});

describe("useUnreadableWorkoutDelete with noSessionLeft", () => {
  async function blocked() {
    const db = databases.open();
    const record = withoutItems("Push day") as { id: string };
    await db.workouts.add(record as never);
    await db.workoutSessions.add({
      id: "s",
      status: "in-progress",
      workoutId: record.id,
    } as never);
    const view = renderHook(
      ({ none }) => useUnreadableWorkoutDelete(db, record.id, () => {}, none),
      { initialProps: { none: false } },
    );
    await act(() => view.result.current.request());
    expect(view.result.current.message).toBe(IN_PROGRESS);
    return { db, ...view };
  }

  it("clears the in-progress message when it turns true, for good", async () => {
    const { result, rerender } = await blocked();

    rerender({ none: true });
    expect(result.current.message).toBeNull();
    rerender({ none: false });

    expect(result.current.message).toBeNull();
  });

  it("keeps the failure message when it turns true", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, result, rerender } = await blocked();
    await db.workoutSessions.clear();
    await act(() => result.current.request());
    spyOnStore("workouts", "delete", () => true);
    await act(() => result.current.confirm());

    rerender({ none: true });

    expect(result.current.message).toBe(FAILED);
  });
});
