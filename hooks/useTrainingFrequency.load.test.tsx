import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { seededGroupId, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { loadSession, seedLoadExample } from "@/testing/loadIncreaseFixtures";
import { PROGRESS_NOW } from "@/testing/progressFixtures";
import { useTrainingFrequency } from "./useTrainingFrequency";

const databases = testDatabaseFactory("storva-use-load-test");
const now = () => PROGRESS_NOW;

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

function rowsOf(result: { current: ReturnType<typeof useTrainingFrequency> }) {
  if (result.current.status !== "ready") {
    return [];
  }
  return result.current.value.load.rows.map((row) => [
    row.group.name,
    row.percent,
  ]);
}

describe("useTrainingFrequency load (progress-load-increase criterion 3)", () => {
  it("returns the load rows and follows changes without a remount", async () => {
    const db = databases.open();
    const example = await seedLoadExample(db);
    const { result } = renderHook(() => useTrainingFrequency(db, now));
    await waitFor(() => expect(rowsOf(result)).toHaveLength(5));
    expect(rowsOf(result)).toEqual([
      ["Ombros", 20],
      ["Peito", 4],
      ["Tríceps", 4],
      ["Glúteos", -4],
      ["Quadríceps", -4],
    ]);
    expect(result.current.status).toBe("ready");
    if (result.current.status === "ready") {
      expect(result.current.value.overall).toBe(1);
      expect(
        result.current.value.rows.map((row) => [row.group.name, row.count]),
      ).toEqual([
        ["Abdômen (Core)", 1],
        ["Bíceps", 1],
        ["Glúteos", 1],
        ["Peito", 1],
        ["Quadríceps", 1],
        ["Tríceps", 1],
      ]);
      expect(result.current.value.notCounted).toBe(1);
    }
    expect(db.verno).toBe(2);

    await act(() =>
      db.workoutSessions.add(
        loadSession("2026-12-18T09:30:00.000Z", [[example.bench, [[48, 10]]]]),
      ),
    );
    await waitFor(() => expect(rowsOf(result)[1]).toEqual(["Tríceps", 20]));
    expect(rowsOf(result)).toEqual([
      ["Ombros", 20],
      ["Tríceps", 20],
      ["Peito", 13],
      ["Glúteos", -4],
      ["Quadríceps", -4],
    ]);

    const peito = await seededGroupId(db, "Peito");
    await act(() => db.muscleGroups.update(peito, { name: "Chest" }));
    await waitFor(() =>
      expect(rowsOf(result).map(([name]) => name)).toContain("Chest"),
    );
    expect(rowsOf(result)[2]).toEqual(["Chest", 13]);
  });
});
