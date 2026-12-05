import { describe, expect, it } from "vitest";
import {
  alertBoxStyle,
  areaNavLinkStyle,
  areaTitleStyle,
  dangerButtonStyle,
  iconNameLineStyle,
  iconNavLinkStyle,
  inputStyle,
  navLinkStyle,
  pageTitleStyle,
  primaryButtonStyle,
  primaryLinkButtonStyle,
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

describe("controls (ui-icons-actions-lists)", () => {
  it.each([
    ["primaryButtonStyle", primaryButtonStyle],
    ["primaryLinkButtonStyle", primaryLinkButtonStyle],
    ["secondaryButtonStyle", secondaryButtonStyle],
    ["dangerButtonStyle", dangerButtonStyle],
  ])(
    "spaces a leading icon from the label by spacing.sm in %s, centred and at least a touch target tall (criterion 2)",
    (_, style) => {
      expect(style).toMatchObject({
        display: "inline-flex",
        alignItems: "center",
        gap: spacing.sm,
        minHeight: sizing.touchTarget,
      });
    },
  );

  it("lays a list row's name line out as a centred flex row with spacing.sm after the icon (criterion 4)", () => {
    expect(iconNameLineStyle).toMatchObject({
      display: "flex",
      alignItems: "center",
      gap: spacing.sm,
    });
  });

  it("keeps the name line's existing bold weight (criterion 4: name style unchanged)", () => {
    expect(iconNameLineStyle.fontWeight).toBe(600);
  });

  it("lets a wrapping name stay beside the icon rather than under it (edge case: narrow screens)", () => {
    expect(iconNameLineStyle.flexWrap ?? "nowrap").toBe("nowrap");
    expect(iconNameLineStyle.display).not.toBe("block");
  });
});
