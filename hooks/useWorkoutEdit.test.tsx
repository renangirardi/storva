import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { useWorkoutEdit } from "./useWorkoutEdit";
import {
  noItems,
  seedPlan,
  writeElsewhere,
  writeUnseen,
} from "@/testing/unreadableWorkoutFixtures";

const databases = testDatabaseFactory("storva-use-workout-edit-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function setup() {
  const db = databases.open();
  const plan = await seedPlan(db);
  const view = renderHook((id: string) => useWorkoutEdit(db, id), {
    initialProps: plan.pushDay.id,
  });
  await waitFor(() => {
    expect(view.result.current.workout.status).toBe("ready");
    expect(view.result.current.form.status).toBe("ready");
  });
  const input = { name: "Pull day", items: plan.pushDay.items };
  const save = () =>
    act(() => view.result.current.save(db, plan.pushDay.id, input));
  return { db, ...plan, save, ...view };
}

describe("useWorkoutEdit", () => {
  it("saves a readable workout", async () => {
    const { save, result } = await setup();

    expect(await save()).toEqual({ status: "saved" });
    expect(result.current.unreadable).toBeUndefined();
  });

  it("holds a refused record until the next live read of it", async () => {
    const { db, pushDay, save, result } = await setup();
    await writeUnseen(db, noItems(pushDay));

    expect(await save()).toEqual({ status: "not-found" });
    expect(result.current.unreadable).toEqual({
      key: pushDay.id,
      name: "Push day",
    });
    expect(result.current.replacedForm).toBe(true);

    await act(() => writeElsewhere(db, pushDay));

    await waitFor(() => expect(result.current.unreadable).toBeUndefined());
  });

  it("drops a refused record when the id changes", async () => {
    const { db, pushDay, legs, save, result, rerender } = await setup();
    await writeUnseen(db, noItems(pushDay));
    await save();

    rerender(legs.id);

    expect(result.current.unreadable).toBeUndefined();
    expect(result.current.replacedForm).toBe(false);
  });

  it("marks a record that is gone as missing, for that id only", async () => {
    const { db, pushDay, legs, save, result, rerender } = await setup();
    await db.workouts.delete(pushDay.id);

    expect(await save()).toEqual({ status: "not-found" });
    expect(result.current.missingOnWrite).toBe(true);

    rerender(legs.id);

    expect(result.current.missingOnWrite).toBe(false);
  });
});
