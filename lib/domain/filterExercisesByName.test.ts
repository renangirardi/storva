import { describe, expect, it } from "vitest";
import { filterExercisesByName } from "./filterExercisesByName";

const LIBRARY = [
  { name: "bench press" },
  { name: "Running" },
  { name: "Squat" },
  { name: "Café walk" },
  { name: "Cafe sprint" },
];

function namesMatching(query: string): string[] {
  return filterExercisesByName(LIBRARY, query).map((exercise) => exercise.name);
}

describe("filterExercisesByName", () => {
  it("matches ignoring case (criterion 4)", () => {
    expect(namesMatching("PRESS")).toEqual(["bench press"]);
  });

  it("matches ignoring accents in the name (criterion 4)", () => {
    expect(namesMatching("cafe")).toEqual(["Café walk", "Cafe sprint"]);
  });

  it("matches ignoring accents in the query", () => {
    expect(namesMatching("CAFÉ")).toEqual(["Café walk", "Cafe sprint"]);
  });

  it("ignores leading and trailing spaces in the query", () => {
    expect(namesMatching("  squat  ")).toEqual(["Squat"]);
  });

  it("matches a substring in the middle of a name", () => {
    expect(namesMatching("unn")).toEqual(["Running"]);
  });

  it("returns nothing when no name matches (criterion 4)", () => {
    expect(namesMatching("xyz")).toEqual([]);
  });

  it.each(["", "   "])("keeps every exercise for the blank query %j", (q) => {
    expect(namesMatching(q)).toHaveLength(LIBRARY.length);
  });

  it("returns a new array even for a blank query", () => {
    expect(filterExercisesByName(LIBRARY, "")).not.toBe(LIBRARY);
  });
});
