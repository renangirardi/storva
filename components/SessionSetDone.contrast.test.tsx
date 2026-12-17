import { describe, expect, it } from "vitest";
import { iconToggleColor, iconToggleStyle } from "@/styles/controls";
import { colors } from "@/styles/tokens";
import { contrastRatio } from "@/testing/colors";

// session-set-row-icons criterion 4 (contrast). jsdom can't compute
// contrast, so the ratios are checked on the tokens the styles use.

const SURFACES = [
  ["surface", colors.surface],
  ["background", colors.background],
] as const;

describe("icon toggle contrast (criterion 4)", () => {
  it.each(SURFACES)(
    "keeps the borderStrong outline at least 3:1 on %s",
    (_n, surface) => {
      expect(
        contrastRatio(colors.borderStrong, surface),
      ).toBeGreaterThanOrEqual(3);
    },
  );

  it.each(SURFACES)("keeps the text icon at least 3:1 on %s", (_n, surface) => {
    expect(contrastRatio(colors.text, surface)).toBeGreaterThanOrEqual(3);
  });

  it.each(SURFACES)(
    "keeps the text fill and the success fill at least 3:1 on %s",
    (_n, surface) => {
      expect(contrastRatio(colors.text, surface)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(colors.success, surface)).toBeGreaterThanOrEqual(3);
    },
  );

  it.each([
    ["the text fill", colors.text],
    ["the success fill", colors.success],
  ])("keeps the on-state icon at least 3:1 on %s", (_n, fill) => {
    const style = iconToggleStyle(true, fill);
    expect(style.backgroundColor).toBe(fill);
    expect(iconToggleColor(true)).toBe(colors.background);
    expect(contrastRatio(iconToggleColor(true), fill)).toBeGreaterThanOrEqual(
      3,
    );
  });

  it("uses the colours the brief verified, to one decimal", () => {
    expect(contrastRatio(colors.borderStrong, colors.background)).toBeCloseTo(
      3.65,
      1,
    );
    expect(contrastRatio(colors.borderStrong, colors.surface)).toBeCloseTo(
      3.16,
      1,
    );
    expect(contrastRatio(colors.success, colors.background)).toBeCloseTo(
      5.31,
      1,
    );
  });
});
