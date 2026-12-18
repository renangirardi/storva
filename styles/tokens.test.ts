import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/testing/colors";
import { colors, sizing, typography } from "./tokens";

describe("tokens (ui-palette-refresh)", () => {
  it("has exactly the fifteen palette colours of the Brief, and no other key (criterion 1)", () => {
    expect(colors).toStrictEqual({
      background: "#1c1917",
      surface: "#292524",
      text: "#f5f5f4",
      textMuted: "#a8a29e",
      border: "#44403c",
      borderStrong: "#78716c",
      primary: "#c2410c",
      danger: "#991b1b",
      success: "#16a34a",
      warning: "#ca8a04",
      accentWorkouts: "#fbbf24",
      accentExercises: "#34d399",
      accentHistory: "#38bdf8",
      accentProgress: "#f472b6",
      accentSettings: "#a78bfa",
    });
  });

  it("sizes an area's accent edge at 4 px (criterion 1)", () => {
    expect(sizing.accentBar).toBe(4);
  });

  it("gives every colour as a six-digit hex value", () => {
    for (const value of Object.values(colors)) {
      expect(value).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe("rest timer typography (rest-timer-countdown, Scope item 7)", () => {
  it("has a system monospace stack and a 40/48 timer size", () => {
    expect(typography.monoFontFamily).toBe(
      'ui-monospace, "Roboto Mono", "Droid Sans Mono", "SF Mono", Menlo, Consolas, monospace',
    );
    expect(typography.scale.timer).toEqual([40, 48]);
  });
});

describe("contrast of the palette (ui-palette-refresh criterion 2)", () => {
  const TEXT = 4.5;
  const NON_TEXT = 3;

  it.each([
    ["text", "background", TEXT],
    ["text", "surface", TEXT],
    ["textMuted", "background", TEXT],
    ["textMuted", "surface", TEXT],
    ["accentWorkouts", "background", TEXT],
    ["accentWorkouts", "surface", TEXT],
    ["accentExercises", "background", TEXT],
    ["accentExercises", "surface", TEXT],
    ["accentHistory", "background", TEXT],
    ["accentHistory", "surface", TEXT],
    ["accentProgress", "background", TEXT],
    ["accentProgress", "surface", TEXT],
    ["accentSettings", "background", TEXT],
    ["accentSettings", "surface", TEXT],
    ["text", "primary", TEXT],
    ["text", "danger", TEXT],
    ["borderStrong", "background", NON_TEXT],
    ["borderStrong", "surface", NON_TEXT],
  ] as const)("%s on %s reaches %s:1", (foreground, behind, floor) => {
    expect(
      contrastRatio(colors[foreground], colors[behind]),
    ).toBeGreaterThanOrEqual(floor);
  });

  // Derived from the token keys, so an accent a later feature adds is checked
  // on both backgrounds without editing the list above.
  const accents = (Object.keys(colors) as (keyof typeof colors)[]).filter(
    (key) => key.startsWith("accent"),
  );

  it.each(
    accents.flatMap((accent) => [
      [accent, "background" as const],
      [accent, "surface" as const],
    ]),
  )("any accent: %s on %s reaches 4.5:1", (accent, behind) => {
    expect(
      contrastRatio(colors[accent], colors[behind]),
    ).toBeGreaterThanOrEqual(TEXT);
  });

  it("keeps border under 3:1 on surface, which is why boundaries use borderStrong", () => {
    expect(contrastRatio(colors.border, colors.surface)).toBeLessThan(NON_TEXT);
  });
});

describe("contrastRatio (test helper)", () => {
  it("measures black on white at 21:1 and a colour on itself at 1:1", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("rgb(255, 255, 255)", "#000000")).toBeCloseTo(21, 5);
    expect(contrastRatio(colors.surface, colors.surface)).toBe(1);
  });
});
