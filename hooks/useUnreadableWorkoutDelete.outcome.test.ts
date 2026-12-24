import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { withoutItems } from "@/testing/unreadableWorkoutFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { useUnreadableWorkoutDelete } from "./useUnreadableWorkoutDelete";

// Feature: unreadable-workout-editing: what `onGone` is told.
const databases = testDatabaseFactory("storva-unreadable-workout-outcome-test");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function ask() {
  const db = databases.open();
  const { id } = storedWorkout("Push day", []);
  await db.workouts.add(withoutItems("Push day", id));
  const onGone = vi.fn();
  const view = renderHook(() => useUnreadableWorkoutDelete(db, id, onGone));
  await act(() => view.result.current.request());
  return { db, id, onGone, ...view };
}

describe("the outcome told to onGone", () => {
  it.each([
    ["deleted", async () => {}],
    [
      "not-found",
      (db: ReturnType<typeof databases.open>, id: string) =>
        db.workouts.delete(id),
    ],
    [
      "readable",
      (db: ReturnType<typeof databases.open>, id: string) =>
        db.workouts.put(
          storedWorkout("Push day", [id], { id }),
        ) as Promise<unknown>,
    ],
  ])("is %s", async (outcome, meanwhile) => {
    const { db, id, result, onGone } = await ask();
    await meanwhile(db, id);

    await act(() => result.current.confirm());

    expect(onGone.mock.calls).toEqual([[outcome]]);
  });

  it("is nothing when the item leaves with its dialog open", async () => {
    const { onGone, unmount } = await ask();

    unmount();

    expect(onGone.mock.calls).toEqual([[]]);
  });
});
