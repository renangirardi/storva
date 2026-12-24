import { describe, expect, it } from "vitest";
import { backupData } from "@/testing/backupFixtures";
import {
  prepareBackupData,
  type StoredBackupRecords,
} from "./prepareBackupData";

const EMPTY: StoredBackupRecords = {
  exercises: [],
  workouts: [],
  workoutSessions: [],
  muscleGroups: [],
};

function only(store: keyof StoredBackupRecords, ...records: object[]) {
  return prepareBackupData({ ...EMPTY, [store]: records });
}

const valid = backupData();
const bench = valid.exercises[0];
const pushDay = valid.workouts[0];
const [finished, started] = valid.workoutSessions;
const group = valid.muscleGroups[0];

describe("prepareBackupData", () => {
  it("keeps every record that passes its schema, in-progress session included", () => {
    const prepared = prepareBackupData(backupData() as never);

    expect(prepared.data.workoutSessions.map((s) => s.status)).toEqual([
      "finished",
      "in-progress",
    ]);
    expect(prepared.data.exercises).toHaveLength(2);
    expect(prepared.data.workouts).toHaveLength(2);
    expect(prepared.data.muscleGroups).toHaveLength(1);
    expect(prepared.leftOut).toEqual([]);
    expect(prepared.withoutMuscleGroups).toEqual([]);
    expect(prepared.withoutArchivedAt).toEqual([]);
  });

  it("keeps a workout's link to an exercise that is left out", () => {
    const broken = { ...bench, measurement: null };

    const prepared = prepareBackupData({
      ...EMPTY,
      exercises: [broken],
      workouts: [pushDay],
    });

    expect(prepared.leftOut).toHaveLength(1);
    expect(prepared.data.workouts).toEqual([pushDay]);
    expect(pushDay.items.map((item) => item.exerciseId)).toContain(bench.id);
  });

  it("drops fields the schema does not know, also nested ones JSON cannot hold", () => {
    const record = {
      ...pushDay,
      later: BigInt(1),
      items: [{ ...pushDay.items[0], later: new Map() }],
    };

    const prepared = only("workouts", record);

    expect(prepared.data.workouts).toEqual([
      { ...pushDay, items: [pushDay.items[0]] },
    ]);
    expect(prepared.leftOut).toEqual([]);
  });

  it("exports an exercise with only a bad muscleGroupIds without that field", () => {
    const record = { ...bench, muscleGroupIds: "x" };

    const prepared = only("exercises", record);

    expect(prepared.data.exercises).toHaveLength(1);
    expect(prepared.data.exercises[0]).not.toHaveProperty("muscleGroupIds");
    expect(prepared.withoutMuscleGroups).toEqual([bench.name]);
    expect(prepared.leftOut).toEqual([]);
    expect(record.muscleGroupIds).toBe("x");
  });

  it("exports a workout with only a bad archivedAt without that field", () => {
    const record = { ...pushDay, archivedAt: "x" };

    const prepared = only("workouts", record);

    expect(prepared.data.workouts).toEqual([pushDay]);
    expect(prepared.withoutArchivedAt).toEqual(["Push day"]);
    expect(record.archivedAt).toBe("x");
  });

  it.each<[keyof StoredBackupRecords, object]>([
    ["exercises", { ...bench, muscleGroupIds: "x", measurement: null }],
    ["workouts", { ...pushDay, archivedAt: "x", items: [] }],
  ])("leaves out once a record of %s with a second fault", (store, record) => {
    const prepared = only(store, record);

    expect(prepared.data[store]).toEqual([]);
    expect(prepared.leftOut).toHaveLength(1);
    expect(prepared.withoutMuscleGroups).toEqual([]);
    expect(prepared.withoutArchivedAt).toEqual([]);
  });

  it.each<[keyof StoredBackupRecords, string, object, string]>([
    ["exercises", "a bad id", { ...bench, id: 7 }, "exercise"],
    ["workouts", "a bad timestamp", { ...pushDay, updatedAt: "x" }, "workout"],
    ["muscleGroups", "a bad id", { ...group, id: "x" }, "muscle-group"],
    [
      "workoutSessions",
      "an unknown status",
      { ...finished, status: "paused" },
      "unknown-status",
    ],
    [
      "workoutSessions",
      "a fault in a finished one",
      { ...finished, exercises: [] },
      "finished",
    ],
    [
      "workoutSessions",
      "a fault in one in progress",
      { ...started, exercises: [] },
      "in-progress",
    ],
  ])("leaves out of %s %s", (store, _, record, logType) => {
    const prepared = only(store, record);

    expect(prepared.data[store]).toEqual([]);
    expect(prepared.leftOut).toMatchObject([
      { store, key: (record as { id: unknown }).id, logType },
    ]);
    expect(prepared.leftOut[0].issuePaths.length).toBeGreaterThan(0);
  });

  it.each([
    ["not a string", 12],
    ["blank", "   "],
    ["too long", "a".repeat(61)],
    ["missing", undefined],
  ])("gives no name to show when the stored one is %s", (_, name) => {
    const prepared = only("exercises", { ...bench, name, measurement: null });

    expect(prepared.leftOut[0].name).toBeUndefined();
  });

  it("gives a left out session its name and start only when readable", () => {
    const prepared = only(
      "workoutSessions",
      { ...finished, status: "paused" },
      { id: 2, workoutName: {}, startedAt: "yesterday" },
    );

    expect(prepared.leftOut.map((r) => [r.name, r.startedAt])).toEqual([
      ["Push day", finished.startedAt],
      [undefined, undefined],
    ]);
  });
});
