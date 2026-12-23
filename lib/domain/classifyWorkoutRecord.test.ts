import { describe, expect, it } from "vitest";
import {
  classifyWorkoutRecord,
  noActiveWorkoutsText,
  sortUnreadableWorkouts,
} from "./classifyWorkoutRecord";

const SQUAT = "00000000-0000-4000-8000-000000000002";
const item = (n: number, exerciseId: string) => ({
  id: `00000000-0000-4000-8000-00000000001${n}`,
  exerciseId,
  plannedSets: 3,
});
const bench = item(1, "00000000-0000-4000-8000-000000000001");
const squat = item(2, SQUAT);
const valid = {
  id: "00000000-0000-4000-8000-000000000009",
  name: "Push day",
  items: [bench, squat],
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-01T10:00:00.000Z",
};

describe("classifyWorkoutRecord (criterion 1)", () => {
  it.each([
    ["no damage", {}],
    ["an unknown field", { extra: 1 }],
    [
      "an exerciseId with no record",
      { items: [item(3, "00000000-0000-4000-8000-0000000000ff")] },
    ],
    ["a damaged archivedAt", { archivedAt: "garbage" }],
    ["a null archivedAt", { archivedAt: null }],
    ["a repeated item id", { items: [bench, { ...squat, id: bench.id }] }],
  ])("reads a record with %s, exactly as stored", (_label, damage) => {
    const record = { ...valid, ...damage };

    expect(classifyWorkoutRecord(record)).toEqual({
      readable: true,
      workout: record,
    });
  });

  it.each([
    ["items", { items: undefined }],
    ["items", { items: "x" }],
    ["items", { items: [] }],
    ["items", { items: [squat, squat] }],
    ["items.0", { items: [null, squat] }],
    ["items.0.plannedSets", { items: [{ ...bench, plannedSets: 0 }, squat] }],
    ["items.0.plannedSets", { items: [{ ...bench, plannedSets: 21 }, squat] }],
    ["items.0.plannedSets", { items: [{ ...bench, plannedSets: "3" }] }],
    ["name", { name: undefined }],
    ["name", { name: {} }],
    ["name", { name: "   " }],
    ["name", { name: "a".repeat(61) }],
    ["createdAt", { createdAt: "yesterday" }],
    ["id", { id: 5 }],
    ["name", { name: "", archivedAt: "garbage" }],
  ])("reports %s for %o", (path, damage) => {
    expect(classifyWorkoutRecord({ ...valid, ...damage })).toMatchObject({
      readable: false,
      issuePaths: [path],
    });
  });
});

describe("what classifyWorkoutRecord gives of a damaged record", () => {
  it.each([
    ["keeps a usable name", { name: "Pull day", items: [] }, "Pull day"],
    ["drops a name that is not text", { name: { a: 1 } }, undefined],
    ["drops a blank name", { name: "   " }, undefined],
    ["drops a name over 60 characters", { name: "a".repeat(61) }, undefined],
  ])("%s", (_label, damage, name) => {
    expect(classifyWorkoutRecord({ ...valid, ...damage })).toMatchObject({
      readable: false,
      key: valid.id,
      name,
    });
  });
});

describe("unreadable workout order and texts", () => {
  it("puts named ones first, A-Z, keeping the order of the rest", () => {
    const sorted = sortUnreadableWorkouts([
      { key: 1, name: undefined },
      { key: 2, name: "pull" },
      { key: 3, name: "Legs" },
      { key: 4, name: undefined },
    ]);

    expect(sorted.map(({ key }) => key)).toEqual([3, 2, 1, 4]);
  });

  it.each([
    [0, 0, "No workouts yet."],
    [1, 0, "All your workouts are archived."],
    [0, 1, "No other workouts."],
    [1, 1, "All your other workouts are archived."],
  ])("describes %i readable and %i unreadable", (ok, bad, text) => {
    expect(noActiveWorkoutsText(ok, bad)).toBe(text);
  });
});
