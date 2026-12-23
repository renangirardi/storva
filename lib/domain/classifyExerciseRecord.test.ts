import { describe, expect, it } from "vitest";
import { loadExercise } from "@/testing/exerciseFixtures";
import {
  classifyExerciseRecord,
  sortUnreadableExercises,
  unreadableDeleteLabel,
} from "./classifyExerciseRecord";

const BENCH = loadExercise("Bench press");

/** The valid `Bench press` with fields replaced; `undefined` removes one. */
function damaged(damage: Record<string, unknown>): object {
  const record: Record<string, unknown> = { ...BENCH, ...damage };
  for (const [key, value] of Object.entries(damage)) {
    if (value === undefined) {
      delete record[key];
    }
  }
  return record;
}

describe("classifyExerciseRecord: the readability rule (criterion 1)", () => {
  it.each([
    ["no damage", {}],
    ["no muscleGroupIds", { muscleGroupIds: undefined }],
    ["an extra unknown field", { legacy: "x" }],
    ['muscleGroupIds "Peito"', { muscleGroupIds: "Peito" }],
    ["muscleGroupIds 5", { muscleGroupIds: 5 }],
    ["muscleGroupIds [1, null]", { muscleGroupIds: [1, null] }],
  ])("is readable with %s, returned exactly as stored", (_damage, change) => {
    const record = damaged(change);

    const result = classifyExerciseRecord(record);

    expect(result).toEqual({ readable: true, exercise: record });
    expect(result.readable && result.exercise).toBe(record);
  });

  it.each([
    ["measurement null", { measurement: null }, "measurement"],
    ["name missing", { name: undefined }, "name"],
    ['name ""', { name: "" }, "name"],
    ["a 61-character name", { name: "x".repeat(61) }, "name"],
    ["defaultRestSec -5", { defaultRestSec: -5 }, "defaultRestSec"],
    ['createdAt "yesterday"', { createdAt: "yesterday" }, "createdAt"],
    ['updatedAt "yesterday"', { updatedAt: "yesterday" }, "updatedAt"],
    ["id 5", { id: 5 }, "id"],
    [
      'name "" and muscleGroupIds "Peito"',
      { name: "", muscleGroupIds: "Peito" },
      "name",
    ],
  ])("is unreadable with %s, at that path only", (_damage, change, path) => {
    const result = classifyExerciseRecord(damaged(change));

    expect(result).toMatchObject({ readable: false, issuePaths: [path] });
  });

  it("names a nested path for a load out of range", () => {
    const result = classifyExerciseRecord(
      damaged({
        measurement: { kind: "load", defaultLoadKg: 600, defaultReps: 10 },
      }),
    );

    expect(result).toMatchObject({
      issuePaths: ["measurement.defaultLoadKg"],
    });
  });

  it("does not throw for an empty record, and offers no name", () => {
    const result = classifyExerciseRecord({});

    expect(result).toMatchObject({ readable: false, name: undefined });
  });

  it.each([
    ["an object", {}],
    ["a number", 7],
    ["only spaces", "   "],
    ["61 characters", "x".repeat(61)],
  ])("offers no name when the stored one is %s", (_label, name) => {
    const result = classifyExerciseRecord(damaged({ name }));

    expect(result).toMatchObject({ readable: false, name: undefined });
  });

  it("offers a usable stored name and the key unchanged", () => {
    const key = ["a", 1];

    const result = classifyExerciseRecord(damaged({ id: key }));

    expect(result).toMatchObject({ readable: false, name: "Bench press" });
    expect(!result.readable && result.key).toBe(key);
  });
});

describe("sortUnreadableExercises", () => {
  it("puts named ones A-Z first, then unnamed ones in the order given", () => {
    const sorted = sortUnreadableExercises([
      { key: 1, name: undefined },
      { key: 2, name: "squat" },
      { key: 3, name: "Bench press" },
      { key: 4, name: undefined },
    ]);

    expect(sorted.map(({ key }) => key)).toEqual([3, 2, 1, 4]);
  });

  it("keeps the order given for equal names, without changing the input", () => {
    const input = [
      { key: "b", name: "Squat" },
      { key: "a", name: "Squat" },
    ];

    const sorted = sortUnreadableExercises(input);

    expect(sorted.map(({ key }) => key)).toEqual(["b", "a"]);
    expect(sorted).not.toBe(input);
  });
});

describe("unreadableDeleteLabel", () => {
  it("has no position when there is only one", () => {
    expect(unreadableDeleteLabel(1, 1)).toBe(
      "Delete exercise that can't be read",
    );
  });

  it("tells the position when there are several", () => {
    expect(unreadableDeleteLabel(2, 3)).toBe(
      "Delete exercise that can't be read, 2 of 3",
    );
  });
});
