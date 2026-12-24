import { describe, expect, it } from "vitest";
import {
  classifyMuscleGroupRecord,
  sortUnreadableMuscleGroups,
  unreadableMuscleGroupConfirmationMessage,
  unreadableMuscleGroupDeleteLabel,
} from "./classifyMuscleGroupRecord";

const PEITO = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Peito",
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-02T10:00:00.000Z",
};

const without = (field: keyof typeof PEITO) => {
  const record: Record<string, unknown> = { ...PEITO };
  delete record[field];
  return record;
};

describe("criterion 1: the readability rule", () => {
  it.each([
    ["no damage", PEITO],
    ["an extra unknown field", { ...PEITO, color: "red" }],
    ["a name with outer spaces", { ...PEITO, name: "  Peito " }],
    ["a name of exactly 40 characters", { ...PEITO, name: "a".repeat(40) }],
  ])("reads a record with %s, exactly as stored", (_case, record) => {
    const copy = structuredClone(record);

    const result = classifyMuscleGroupRecord(record);

    expect(result).toEqual({ readable: true, muscleGroup: copy });
    expect(result.readable && result.muscleGroup).toBe(record);
  });

  it.each([
    ["name missing", without("name"), "name"],
    ["name null", { ...PEITO, name: null }, "name"],
    ["name 5", { ...PEITO, name: 5 }, "name"],
    ["name {}", { ...PEITO, name: {} }, "name"],
    ["name empty", { ...PEITO, name: "" }, "name"],
    ["name blank", { ...PEITO, name: "   " }, "name"],
    ["name of 41 characters", { ...PEITO, name: "a".repeat(41) }, "name"],
    ["name true", { ...PEITO, name: true }, "name"],
    ["name a date", { ...PEITO, name: new Date(0) }, "name"],
    ["createdAt yesterday", { ...PEITO, createdAt: "yesterday" }, "createdAt"],
    ["updatedAt missing", without("updatedAt"), "updatedAt"],
    ["id 5", { ...PEITO, id: 5 }, "id"],
    ["id chest", { ...PEITO, id: "chest" }, "id"],
  ])("finds %s unreadable on that path only", (_case, record, path) => {
    expect(classifyMuscleGroupRecord(record)).toMatchObject({
      readable: false,
      issuePaths: [path],
    });
  });

  it("keeps the stored key and a usable name, and nothing else", () => {
    const record = { ...PEITO, id: 5, createdAt: "SECRET" };

    expect(classifyMuscleGroupRecord(record)).toEqual({
      readable: false,
      key: 5,
      name: "Peito",
      issuePaths: ["id", "createdAt"],
    });
  });

  it("shows no name that fails the name rule", () => {
    const result = classifyMuscleGroupRecord({
      ...PEITO,
      name: "a".repeat(41),
    });

    expect(result).toMatchObject({ name: undefined });
  });

  it("does not throw on an empty record", () => {
    expect(classifyMuscleGroupRecord({})).toMatchObject({
      readable: false,
      issuePaths: ["id", "name", "createdAt", "updatedAt"],
    });
  });
});

describe("the unreadable groups' order and texts", () => {
  it("sorts named ones A-Z first, then ties and unnamed as given", () => {
    const groups = [
      { key: 1, name: undefined },
      { key: 2, name: "Zeta" },
      { key: 3, name: "Alfa" },
      { key: 4, name: undefined },
      { key: 5, name: "Alfa" },
    ];

    const keys = sortUnreadableMuscleGroups(groups).map(({ key }) => key);

    expect(keys).toEqual([3, 5, 2, 1, 4]);
  });

  it.each([
    [1, 1, "Delete muscle group that can't be read"],
    [2, 3, "Delete muscle group that can't be read, 2 of 3"],
  ])("labels delete button %i of %i", (position, total, label) => {
    expect(unreadableMuscleGroupDeleteLabel(position, total)).toBe(label);
  });

  it.each([
    ["Peito", `Delete "Peito"? This can't be undone.`],
    [
      undefined,
      "Delete the muscle group that can't be read? This can't be undone.",
    ],
  ])("asks before deleting %s", (name, message) => {
    expect(unreadableMuscleGroupConfirmationMessage(name)).toBe(message);
  });
});
