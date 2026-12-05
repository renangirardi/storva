import { describe, expect, it } from "vitest";
import { colors } from "@/styles/tokens";
import manifest from "./manifest";

describe("manifest (ui-palette-refresh criterion 6)", () => {
  it("takes its theme and background colours from colors.background, now #1c1917", () => {
    const { theme_color, background_color } = manifest();

    expect(theme_color).toBe(colors.background);
    expect(background_color).toBe(colors.background);
    expect(theme_color).toBe("#1c1917");
  });
});
