// @vitest-environment node
import { splitIntoGroups } from "./runTool.mts";

describe("splitIntoGroups", () => {
  it("returns no group for no path, so no tool runs", () => {
    expect(splitIntoGroups([])).toEqual([]);
  });

  // Each path costs its length plus 3 (a space and two quotes).
  it("keeps paths that reach the limit exactly in one group", () => {
    expect(splitIntoGroups(["ab", "cd"], 10)).toEqual([["ab", "cd"]]);
  });

  it("starts a new group past the limit, keeping order", () => {
    expect(splitIntoGroups(["ab", "cd", "ef"], 9)).toEqual([
      ["ab"],
      ["cd"],
      ["ef"],
    ]);
  });

  it("gives a path longer than the limit a group of its own", () => {
    const long = "x".repeat(20);
    expect(splitIntoGroups([long, "a"], 10)).toEqual([[long], ["a"]]);
  });

  it("stays below Windows' command length limit by default", () => {
    const paths = Array.from({ length: 2000 }, (_, i) => `components/${i}.ts`);
    const groups = splitIntoGroups(paths);
    expect(groups.flat()).toEqual(paths);
    for (const group of groups) {
      expect(group.join(" ").length).toBeLessThan(32767);
    }
  });
});
