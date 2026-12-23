import { describe, expect, it } from "vitest";
import {
  actionRowStyle,
  alertBoxStyle,
  archiveButtonStyle,
  areaNavLinkStyle,
  areaTitleStyle,
  badgeStyle,
  dangerButtonStyle,
  iconNameLineStyle,
  iconNavLinkStyle,
  inputStyle,
  missingBadgeStyle,
  navLinkStyle,
  pageTitleStyle,
  primaryButtonStyle,
  primaryLinkButtonStyle,
  secondaryButtonStyle,
  unavailableButtonStyle,
} from "./controls";
import { contrastRatio } from "@/testing/colors";
import { colors, radius, sizing, spacing } from "./tokens";

describe("controls (ui-palette-refresh)", () => {
  it("bounds secondary buttons and inputs with borderStrong (criterion 3)", () => {
    expect(secondaryButtonStyle.borderWidth).toBe(1);
    expect(secondaryButtonStyle.borderStyle).toBe("solid");
    expect(secondaryButtonStyle.borderColor).toBe(colors.borderStrong);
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

describe("controls (workouts-exercise-badges)", () => {
  it("draws a badge as a 1px solid borderStrong pill in text colour (criterion 2)", () => {
    expect(badgeStyle).toMatchObject({
      borderWidth: 1,
      borderStyle: "solid",
      borderColor: colors.borderStrong,
      borderRadius: radius.pill,
      color: colors.text,
    });
  });

  it("keeps a badge within the row and wraps a long word inside it (criterion 2, edge case)", () => {
    expect(badgeStyle).toMatchObject({
      maxWidth: "100%",
      boxSizing: "border-box",
      overflowWrap: "anywhere",
    });
  });

  it("makes badgeStyle a constant style object, not a function of a colour (criterion 2)", () => {
    expect(typeof badgeStyle).toBe("object");
    expect(badgeStyle.border).toBeUndefined();
  });

  it("differs a missing badge only by a dashed border and textMuted text (criterion 3)", () => {
    expect(missingBadgeStyle).toStrictEqual({
      ...badgeStyle,
      borderStyle: "dashed",
      color: colors.textMuted,
    });
    expect(missingBadgeStyle.borderColor).toBe(badgeStyle.borderColor);
  });

  it.each([
    ["text", colors.text],
    ["textMuted", colors.textMuted],
  ])(
    "keeps %s badge text at least 4.5:1 on surface (criterion 2)",
    (_, color) => {
      expect(contrastRatio(color, colors.surface)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("keeps the borderStrong outline at least 3:1 on surface (criterion 2)", () => {
    expect(
      contrastRatio(colors.borderStrong, colors.surface),
    ).toBeGreaterThanOrEqual(3);
  });

  it("would not meet 3:1 with the plain border token, which is why badges use borderStrong (edge case)", () => {
    expect(contrastRatio(colors.border, colors.surface)).toBeLessThan(3);
  });
});

describe("archive controls (workout-archive criteria 2 and 7)", () => {
  it("letters the archive button in accentWorkouts at least 4.5:1 on background (criterion 7)", () => {
    expect(archiveButtonStyle.color).toBe(colors.accentWorkouts);
    expect(
      contrastRatio(colors.accentWorkouts, colors.background),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("outlines the archive button at least 3:1 on background (criterion 7)", () => {
    expect(archiveButtonStyle.border).toBe(
      `1px solid ${colors.accentWorkouts}`,
    );
    expect(
      contrastRatio(colors.accentWorkouts, colors.background),
    ).toBeGreaterThanOrEqual(3);
  });

  it("keeps the archive button transparent and at least the touch-target tall (criterion 2)", () => {
    expect(archiveButtonStyle.backgroundColor).toBe("transparent");
    expect(Number(archiveButtonStyle.minHeight)).toBeGreaterThanOrEqual(
      sizing.touchTarget,
    );
  });

  it("wraps the action row with a gap of spacing.md (criterion 2, 320px edge case)", () => {
    expect(actionRowStyle).toMatchObject({
      display: "flex",
      flexWrap: "wrap",
      gap: spacing.md,
    });
  });
});

describe("controls (secondary-button-border-longhands)", () => {
  it("sets the secondary outline with border longhands and no border shorthand (criterion 1)", () => {
    expect(secondaryButtonStyle).toMatchObject({
      borderWidth: 1,
      borderStyle: "solid",
      borderColor: colors.borderStrong,
    });
    expect(Object.keys(secondaryButtonStyle)).not.toContain("border");
  });

  it("has every unavailableButtonStyle key in secondaryButtonStyle, so removing the override restores each (criterion 1)", () => {
    expect(Object.keys(secondaryButtonStyle)).toEqual(
      expect.arrayContaining(Object.keys(unavailableButtonStyle)),
    );
  });
});
