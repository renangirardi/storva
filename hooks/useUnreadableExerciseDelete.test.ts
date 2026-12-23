import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { spyOnStore } from "@/testing/rawIndexedDb";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import { useUnreadableExerciseDelete } from "./useUnreadableExerciseDelete";

const databases = testDatabaseFactory("storva-use-unreadable-delete-test");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function setup() {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  await addRawExercises(db, withNullMeasurement(bench));
  const onGone = vi.fn();
  const view = renderHook(() =>
    useUnreadableExerciseDelete(db, bench.id, onGone),
  );
  return { db, bench, onGone, ...view };
}

describe("useUnreadableExerciseDelete", () => {
  it("asks first, and deletes nothing on cancel", async () => {
    const { db, result, onGone } = await setup();

    await act(() => result.current.request());
    expect(result.current.confirming).toBe(true);
    act(() => result.current.cancel());

    expect(result.current.confirming).toBe(false);
    expect(await db.exercises.count()).toBe(1);
    expect(onGone).not.toHaveBeenCalled();
  });

  it("deletes once when confirmed twice in a row", async () => {
    const { db, result, onGone } = await setup();
    await act(() => result.current.request());

    await act(async () => {
      await Promise.all([result.current.confirm(), result.current.confirm()]);
    });

    expect(onGone).toHaveBeenCalledTimes(1);
    expect(await db.exercises.count()).toBe(0);
  });

  it("keeps the record, says so and logs no stored value when the delete fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, result, onGone } = await setup();
    await act(() => result.current.request());
    const store = spyOnStore("exercises", "delete", () => true);

    await act(() => result.current.confirm());

    expect(result.current).toMatchObject({
      messages: ["Couldn't delete the exercise. Try again."],
      confirming: false,
      busy: false,
    });
    expect(String(error.mock.calls[0][0])).not.toContain("Bench");
    expect(onGone).not.toHaveBeenCalled();
    expect(store.failures).toBe(1);
    vi.restoreAllMocks();
    expect(await db.exercises.count()).toBe(1);
  });
});
