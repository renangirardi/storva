import { describe, expect, it } from "vitest";
import {
  alertBoxStyle,
  areaNavLinkStyle,
  areaTitleStyle,
  iconNavLinkStyle,
  inputStyle,
  navLinkStyle,
  pageTitleStyle,
  secondaryButtonStyle,
  unavailableButtonStyle,
} from "./controls";
import { colors, radius, sizing, spacing } from "./tokens";

describe("controls (ui-palette-refresh)", () => {
  it("bounds secondary buttons and inputs with borderStrong (criterion 3)", () => {
    expect(secondaryButtonStyle.border).toBe(
      `1px solid ${colors.borderStrong}`,
    );
    expect(inputStyle.border).toBe(`1px solid ${colors.borderStrong}`);
  });

  it("keeps an inactive button on border and textMuted, not borderStrong (edge case)", () => {
    expect(unavailableButtonStyle.borderColor).toBe(colors.border);
    expect(unavailableButtonStyle.color).toBe(colors.textMuted);
  });

  it("keeps error text in text on a danger fill (edge case)", () => {
    expect(alertBoxStyle.color).toBe(colors.text);
    expect(alertBoxStyle.backgroundColor).toBe(colors.danger);
  });

  it("draws an area nav row on surface with an accent edge (criterion 4)", () => {
    expect(areaNavLinkStyle(colors.accentHistory)).toMatchObject({
      backgroundColor: colors.surface,
      borderRadius: radius.surface,
      borderLeft: `${sizing.accentBar}px solid ${colors.accentHistory}`,
      color: colors.text,
      minHeight: sizing.touchTarget,
    });
  });

  it("changes only the colour of a page title (criterion 5)", () => {
    expect(areaTitleStyle(colors.accentExercises)).toStrictEqual({
      ...pageTitleStyle,
      color: colors.accentExercises,
    });
  });
});

describe("controls (ui-icons-navigation)", () => {
  it("makes a screen-nav link a navLinkStyle link with spacing.sm before its label (criterion 4)", () => {
    expect(iconNavLinkStyle).toStrictEqual({
      ...navLinkStyle,
      gap: spacing.sm,
    });
  });

  it("spaces a Home nav row's icon from its label by spacing.sm (criterion 3)", () => {
    expect(areaNavLinkStyle(colors.accentWorkouts).gap).toBe(spacing.sm);
  });
});
