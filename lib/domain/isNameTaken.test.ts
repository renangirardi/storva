import { describe, expect, it } from "vitest";
import { isNameTaken } from "./isNameTaken";

const RECORDS = [
  { id: "a", name: "Push day" },
  { id: "b", name: "Legs" },
];

describe("isNameTaken", () => {
  it("finds a clash ignoring case and extra whitespace", () => {
    expect(isNameTaken(RECORDS, "  PUSH   DAY ")).toBe(true);
  });

  it("is false for a new name", () => {
    expect(isNameTaken(RECORDS, "Full body")).toBe(false);
  });

  it("ignores the record being edited", () => {
    expect(isNameTaken(RECORDS, "Push Day", "a")).toBe(false);
  });

  it("still finds another record's clash while editing", () => {
    expect(isNameTaken(RECORDS, "legs", "a")).toBe(true);
  });

  it("is false with no records", () => {
    expect(isNameTaken([], "Legs")).toBe(false);
  });
});
