import type { CSSProperties } from "react";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/testing/colors";
import {
  currentSessionSectionStyle,
  dimmedSessionSectionStyle,
} from "./controls";
import { colors } from "./tokens";

// session-current-exercise-focus: the two session-section styles. Pairs are
// read from the styles themselves, so swapping a token is re-checked here.
const TEXT = 4.5;
const NON_TEXT = 3;
const COLOUR_KEYS = ["backgroundColor", "borderColor", "color"];

describe("session section styles (session-current-exercise-focus)", () => {
  it("criterion 7: the two styles differ only in colour, so nothing shifts when the current exercise changes", () => {
    const layout = (style: CSSProperties) =>
      Object.fromEntries(
        Object.entries(style).filter(([key]) => !COLOUR_KEYS.includes(key)),
      );

    expect(Object.keys(dimmedSessionSectionStyle).sort()).toEqual(
      Object.keys(currentSessionSectionStyle).sort(),
    );
    expect(layout(dimmedSessionSectionStyle)).toEqual(
      layout(currentSessionSectionStyle),
    );
  });

  it("criterion 8: neither style uses opacity, a filter or the border shorthand", () => {
    for (const style of [
      currentSessionSectionStyle,
      dimmedSessionSectionStyle,
    ]) {
      expect(style).not.toHaveProperty("opacity");
      expect(style).not.toHaveProperty("filter");
      // Mixing the shorthand with borderLeftWidth makes React drop widths on update.
      expect(style).not.toHaveProperty("border");
    }
  });

  it("criterion 11: the current section's text reaches 4.5:1 on its surface", () => {
    const { color, backgroundColor } = currentSessionSectionStyle;

    expect(
      contrastRatio(String(color), String(backgroundColor)),
    ).toBeGreaterThanOrEqual(TEXT);
  });

  it("criterion 11: dimmed text reaches 4.5:1 on the page background it shows through to", () => {
    expect(dimmedSessionSectionStyle.backgroundColor).toBe("transparent");

    expect(
      contrastRatio(String(dimmedSessionSectionStyle.color), colors.background),
    ).toBeGreaterThanOrEqual(TEXT);
  });

  it.each([
    ["background", colors.background],
    ["surface", colors.surface],
  ])(
    "criterion 11: the current border reaches 3:1 on %s as a non-text indicator",
    (_, behind) => {
      expect(
        contrastRatio(String(currentSessionSectionStyle.borderColor), behind),
      ).toBeGreaterThanOrEqual(NON_TEXT);
    },
  );
});
