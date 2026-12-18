import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { seededGroupId, testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  finishedSession,
  PROGRESS_NOW,
  seedWorkedExample,
} from "@/testing/progressFixtures";
import { useTrainingFrequency } from "./useTrainingFrequency";

const databases = testDatabaseFactory("storva-use-frequency-test");
const now = () => PROGRESS_NOW;

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

function readyValue(result: {
  current: ReturnType<typeof useTrainingFrequency>;
}) {
  if (result.current.status !== "ready") {
    throw new Error("not ready");
  }
  return result.current.value;
}

describe("useTrainingFrequency (progress-dashboard criterion 2)", () => {
  it("follows new sessions, renames and regrouping without a remount", async () => {
    const db = databases.open();
    const example = await seedWorkedExample(db);
    const { result } = renderHook(() => useTrainingFrequency(db, now));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(readyValue(result).overall).toBe(5);

    await act(() =>
      db.workoutSessions.add(
        finishedSession({
          startedAt: "2026-12-18T09:30:00.000Z",
          entries: [[example.pushUp, 1]],
        }),
      ),
    );
    await waitFor(() => expect(readyValue(result).overall).toBe(6));
    expect(readyValue(result).rows[0]).toMatchObject({
      group: { name: "Peito" },
      count: 4,
    });

    const peito = await seededGroupId(db, "Peito");
    await act(() => db.muscleGroups.update(peito, { name: "Chest" }));
    await waitFor(() =>
      expect(readyValue(result).rows[0].group.name).toBe("Chest"),
    );
    expect(readyValue(result).rows[0].count).toBe(4);

    const core = await seededGroupId(db, "Abdômen (Core)");
    await act(() =>
      db.exercises.update(example.plank.id, { muscleGroupIds: [core] }),
    );
    await waitFor(() => expect(readyValue(result).notCounted).toBe(1));
    expect(readyValue(result).rows.at(-1)).toMatchObject({
      group: { name: "Abdômen (Core)" },
      count: 1,
    });
  });

  it("is failed when the read fails", async () => {
    const db = databases.open();
    await db.open();
    vi.spyOn(db.exercises, "toArray").mockRejectedValue(new Error("boom"));
    const { result } = renderHook(() => useTrainingFrequency(db, now));
    await waitFor(() => expect(result.current.status).toBe("failed"));
  });
});
