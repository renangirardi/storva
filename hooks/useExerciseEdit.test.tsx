import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Exercise } from "@/lib/domain/exercise";
import {
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { damageExercise } from "@/testing/unreadableExerciseFixtures";
import { useExerciseEdit } from "./useExerciseEdit";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-use-exercise-edit-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function setup() {
  const db = databases.open();
  const peito = await seededGroupId(db);
  const bench = loadExercise("Bench press", { muscleGroupIds: [peito] });
  const squat = loadExercise("Squat", { muscleGroupIds: [peito] });
  await db.exercises.bulkAdd([bench, squat]);
  const view = renderHook(({ id }) => useExerciseEdit(db, id), {
    initialProps: { id: bench.id },
  });
  await waitFor(() => {
    expect(view.result.current.exercise.status).toBe("ready");
    expect(view.result.current.muscleGroups.status).toBe("ready");
  });
  const input = {
    name: "Bench press",
    measurement: bench.measurement,
    defaultRestSec: 90,
    muscleGroupIds: [peito],
  };
  return { db, bench, squat, input, ...view };
}

describe("useExerciseEdit after a save that found the record unreadable", () => {
  it("says so until the next live read", async () => {
    const { db, bench, input, result } = await setup();
    await damageExercise(db, bench.id, { measurement: null });

    await act(async () => {
      expect(await result.current.save(db, bench.id, input)).toBe("not-found");
    });

    expect(result.current.unreadable).toEqual({
      key: bench.id,
      name: "Bench press",
    });
    expect(result.current.missingOnSave).toBe(false);

    await act(() => db.exercises.put(bench));

    await waitFor(() => expect(result.current.unreadable).toBeUndefined());
  });

  it("does not carry it over to another id", async () => {
    const { db, bench, squat, input, result, rerender } = await setup();
    await damageExercise(db, bench.id, { measurement: null });
    await act(() => result.current.save(db, bench.id, input));

    rerender({ id: squat.id });

    expect(result.current.unreadable).toBeUndefined();
    expect(result.current.replacedForm).toBe(false);
  });
});

describe("useExerciseEdit after a save that found the kind changed", () => {
  it("still says it is missing once its own live read shows the new kind", async () => {
    const { db, bench, input, result } = await setup();
    // A raw write sends no notification, so the save runs before the hook knows.
    const changed = (await damageExercise(db, bench.id, {
      measurement: { kind: "duration", defaultDurationSec: 60 },
    })) as Exercise;
    await act(async () => {
      expect(await result.current.save(db, bench.id, input)).toBe("not-found");
    });
    expect(result.current.missingOnSave).toBe(true);

    await act(() => db.exercises.put(changed));
    await waitFor(() =>
      expect(result.current.exercise).toMatchObject({
        value: { exercise: { measurement: { kind: "duration" } } },
      }),
    );

    expect(result.current.missingOnSave).toBe(true);
  });
});
