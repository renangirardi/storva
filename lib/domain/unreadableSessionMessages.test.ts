import { describe, expect, it } from "vitest";
import {
  unreadableDiscardName,
  unreadableSectionName,
} from "./unreadableSessionMessages";

describe("accessible names (criterion 24h)", () => {
  it("has no position with a single record", () => {
    expect(unreadableDiscardName(1, 1)).toBe(
      "Discard workout that can't be read",
    );
    expect(unreadableSectionName(1, 1)).toBe(
      "Workout in progress that can't be read",
    );
  });

  it("gives each record its position when there are several", () => {
    expect(unreadableDiscardName(2, 3)).toBe(
      "Discard workout that can't be read, 2 of 3",
    );
    expect(unreadableSectionName(2, 3)).toBe(
      "Workout in progress that can't be read, 2 of 3",
    );
  });
});
