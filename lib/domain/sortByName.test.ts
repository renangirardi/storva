import { describe, expect, it } from "vitest";
import { sortByName } from "./sortByName";

describe("sortByName", () => {
  it("sorts A-Z ignoring case (criterion 3)", () => {
    const sorted = sortByName([
      { name: "push day" },
      { name: "Legs" },
      { name: "Full body" },
    ]);

    expect(sorted.map((record) => record.name)).toEqual([
      "Full body",
      "Legs",
      "push day",
    ]);
  });

  it("does not change the input array", () => {
    const records = [{ name: "B" }, { name: "A" }];

    sortByName(records);

    expect(records.map((record) => record.name)).toEqual(["B", "A"]);
  });

  it("returns an empty array for no records", () => {
    expect(sortByName([])).toEqual([]);
  });

  it("keeps two identical imported names in their stored order", () => {
    const first = { id: "a", name: "Legs" };
    const second = { id: "b", name: "Legs" };

    expect(sortByName([first, second]).map((record) => record.id)).toEqual([
      "a",
      "b",
    ]);
  });
});
