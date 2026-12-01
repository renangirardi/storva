import { describe, expect, it } from "vitest";
import {
  canStepPlannedSets,
  plannedSetsStepBase,
  stepPlannedSets,
} from "./stepPlannedSets";

describe("stepPlannedSets", () => {
  it("adds one with +", () => {
    expect(stepPlannedSets("3", 1)).toBe("4");
  });

  it("removes one with −", () => {
    expect(stepPlannedSets("2", -1)).toBe("1");
  });

  it("never goes below 1", () => {
    expect(stepPlannedSets("1", -1)).toBe("1");
  });

  it("never goes above 20", () => {
    expect(stepPlannedSets("20", 1)).toBe("20");
  });

  it("clamps 25 to 20 before stepping down, giving 19", () => {
    expect(stepPlannedSets("25", -1)).toBe("19");
  });

  it("clamps 0 to 1 before stepping up, giving 2", () => {
    expect(stepPlannedSets("0", 1)).toBe("2");
  });

  it.each(["", "abc", "2.5", "-1", "+3"])(
    "treats %j as 3 before stepping up, giving 4",
    (text) => {
      expect(stepPlannedSets(text, 1)).toBe("4");
    },
  );

  it("accepts surrounding spaces and leading zeros", () => {
    expect(stepPlannedSets(" 04 ", 1)).toBe("5");
  });
});

describe("stepPlannedSets applied twice (a double tap)", () => {
  it("changes the value by 2 within range", () => {
    expect(stepPlannedSets(stepPlannedSets("3", 1), 1)).toBe("5");
  });

  it("stops at 20 when the second step would pass it", () => {
    expect(stepPlannedSets(stepPlannedSets("19", 1), 1)).toBe("20");
  });

  it("stops at 1 when the second step would pass it", () => {
    expect(stepPlannedSets(stepPlannedSets("2", -1), -1)).toBe("1");
  });
});

describe("plannedSetsStepBase", () => {
  it("is 3 for an empty field", () => {
    expect(plannedSetsStepBase("")).toBe(3);
  });

  it("clamps a huge number to 20", () => {
    expect(plannedSetsStepBase("99999999999999999999")).toBe(20);
  });
});

describe("canStepPlannedSets", () => {
  it("disables − at 1", () => {
    expect(canStepPlannedSets("1", -1)).toBe(false);
  });

  it("disables + at 20", () => {
    expect(canStepPlannedSets("20", 1)).toBe(false);
  });

  it("allows both in range", () => {
    expect([canStepPlannedSets("5", -1), canStepPlannedSets("5", 1)]).toEqual([
      true,
      true,
    ]);
  });

  it("allows − for 25, which steps from 20", () => {
    expect(canStepPlannedSets("25", -1)).toBe(true);
  });

  it("allows both for non-numeric text, which steps from 3", () => {
    expect([
      canStepPlannedSets("abc", -1),
      canStepPlannedSets("abc", 1),
    ]).toEqual([true, true]);
  });
});

describe("canStepPlannedSets on text that is not a valid count (fix cycle)", () => {
  it.each(["25", "0", "-1", "", "abc", "2.5"])(
    "keeps both buttons available for %j",
    (text) => {
      expect([
        canStepPlannedSets(text, -1),
        canStepPlannedSets(text, 1),
      ]).toEqual([true, true]);
    },
  );

  it("steps + on 25 to 20", () => {
    expect(stepPlannedSets("25", 1)).toBe("20");
  });

  it("steps − on 0 to 1", () => {
    expect(stepPlannedSets("0", -1)).toBe("1");
  });

  it("treats a padded 1 as exactly 1 for −", () => {
    expect(canStepPlannedSets(" 01 ", -1)).toBe(false);
  });
});
