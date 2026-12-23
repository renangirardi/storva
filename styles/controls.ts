import type { CSSProperties } from "react";
import { colors, radius, sizing, spacing, typography } from "./tokens";

// Shared control styles, so the exercise screens and later features render
// buttons, links and inputs the same way. Every colour, spacing, size, radius
// and font value comes from tokens.ts. The one exception is
// `visuallyHiddenStyle`: its 1px / -1px / 0 / clip values are the standard
// screen-reader-only technique, not design values, so they have no token.

const [titleFontSize, titleLineHeight] = typography.scale["2xl"];
const [sectionFontSize, sectionLineHeight] = typography.scale.xl;
const [smallFontSize, smallLineHeight] = typography.scale.sm;

export const pageTitleStyle: CSSProperties = {
  margin: 0,
  marginBottom: spacing.md,
  fontSize: titleFontSize,
  lineHeight: `${titleLineHeight}px`,
};

/** An `h2` heading a section of a screen. */
export const sectionTitleStyle: CSSProperties = {
  margin: 0,
  marginBottom: spacing.sm,
  fontSize: sectionFontSize,
  lineHeight: `${sectionLineHeight}px`,
  overflowWrap: "anywhere",
};

export const navLinkStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  minHeight: sizing.touchTarget,
  color: colors.text,
};

/** A screen-nav link with a leading icon (`components/ScreenNav.tsx`). */
export const iconNavLinkStyle: CSSProperties = {
  ...navLinkStyle,
  gap: spacing.sm,
};

/**
 * A list row's name line with a leading area icon; a long name wraps beside
 * the icon (docs/features/ui-icons-actions-lists.md, Scope item 4).
 */
export const iconNameLineStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: spacing.sm,
  fontWeight: 600,
};

/**
 * A Home main-nav entry: a full-width row on `surface` with a left edge in
 * its area's accent colour (`colors.accent*`), and room for a leading icon.
 */
export function areaNavLinkStyle(accent: string): CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: sizing.touchTarget,
    paddingInline: spacing.md,
    boxSizing: "border-box",
    backgroundColor: colors.surface,
    borderRadius: radius.surface,
    borderLeft: `${sizing.accentBar}px solid ${accent}`,
    color: colors.text,
  };
}

/** A page `h1` in its area's accent colour (`colors.accent*`). */
export function areaTitleStyle(accent: string): CSSProperties {
  return { ...pageTitleStyle, color: accent };
}

// `gap` spaces a leading `Icon` from the label
// (docs/features/ui-icons-actions-lists.md, Scope item 2).
const buttonBase: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: spacing.sm,
  minHeight: sizing.touchTarget,
  minWidth: sizing.touchTarget,
  paddingInline: spacing.md,
  borderRadius: radius.control,
  font: "inherit",
  cursor: "pointer",
  boxSizing: "border-box",
};

export const primaryButtonStyle: CSSProperties = {
  ...buttonBase,
  border: "none",
  backgroundColor: colors.primary,
  color: colors.text,
};

/** A link that looks like the primary button. */
export const primaryLinkButtonStyle: CSSProperties = {
  ...primaryButtonStyle,
  textDecoration: "none",
};

export const secondaryButtonStyle: CSSProperties = {
  ...buttonBase,
  // `colors.border` is under the 3:1 non-text floor (tokens.ts), so the
  // outline uses `borderStrong` instead. Longhands, not the `border`
  // shorthand: `unavailableButtonStyle` overrides only `borderColor`, and
  // removing that override would wipe a shorthand-set colour.
  borderWidth: 1,
  borderStyle: "solid",
  borderColor: colors.borderStrong,
  backgroundColor: "transparent",
  color: colors.text,
};

/**
 * The `Archive workout` / `Unarchive workout` button
 * (docs/features/workout-archive.md): outlined and lettered in the Workouts
 * accent (about 9:1 on `background`, over the 4.5:1 text and 3:1 boundary
 * floors), so it reads as a calm workout action, apart from the red Delete.
 */
export const archiveButtonStyle: CSSProperties = {
  ...buttonBase,
  border: `1px solid ${colors.accentWorkouts}`,
  backgroundColor: "transparent",
  color: colors.accentWorkouts,
  fontWeight: 600,
};

/**
 * A text button with a leading icon, as the `/session` exercise actions
 * (docs/features/session-exercise-actions-icons.md): outlined, `unavailable`
 * (muted, still focusable) or `on` (a solid `colors.success` fill). Longhand
 * borders throughout, so moving between looks never leaves a stale colour.
 */
export function sessionActionStyle(
  look: "outline" | "unavailable" | "on",
): CSSProperties {
  const outline: CSSProperties = {
    ...buttonBase,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: colors.borderStrong,
    backgroundColor: "transparent",
    color: colors.text,
  };
  if (look === "unavailable") {
    return { ...outline, ...unavailableButtonStyle };
  }
  if (look === "on") {
    return {
      ...outline,
      borderColor: colors.success,
      backgroundColor: colors.success,
      color: colors.background,
    };
  }
  return outline;
}

/** A row of buttons that wraps onto the next line instead of overflowing. */
export const actionRowStyle: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: spacing.md,
};

export const dangerButtonStyle: CSSProperties = {
  ...buttonBase,
  border: "none",
  backgroundColor: colors.danger,
  color: colors.text,
};

export const inputStyle: CSSProperties = {
  display: "block",
  width: "100%",
  minHeight: sizing.touchTarget,
  paddingInline: spacing.sm,
  boxSizing: "border-box",
  border: `1px solid ${colors.borderStrong}`,
  borderRadius: radius.control,
  backgroundColor: colors.surface,
  color: colors.text,
  font: "inherit",
};

export const labelStyle: CSSProperties = {
  display: "block",
  marginBottom: spacing.xs,
};

export const fieldStyle: CSSProperties = {
  marginBottom: spacing.md,
};

export const hintTextStyle: CSSProperties = {
  margin: 0,
  color: colors.textMuted,
  fontSize: smallFontSize,
  lineHeight: `${smallLineHeight}px`,
};

/**
 * `colors.danger` as text on `background` is too dark to read, so messages
 * sit on a danger surface with the normal text colour instead.
 */
export const alertBoxStyle: CSSProperties = {
  margin: 0,
  marginTop: spacing.xs,
  padding: spacing.sm,
  borderRadius: radius.control,
  backgroundColor: colors.danger,
  color: colors.text,
};

/**
 * Text read by screen readers but not shown, e.g. the exercise name inside
 * `Move <name> up` where the visible label is just `Move up`.
 */
export const visuallyHiddenStyle: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  border: 0,
};

/**
 * Added on top of a button style when the button is `aria-disabled`: it stays
 * focusable (so focus is not lost when it becomes unavailable under the
 * finger or keyboard) but looks inactive.
 */
export const unavailableButtonStyle: CSSProperties = {
  borderColor: colors.border,
  color: colors.textMuted,
  cursor: "not-allowed",
};

// Both session-section states share padding and border widths, so nothing
// moves when the current exercise changes. Longhand border properties only,
// so switching between the two never mixes a shorthand with a longhand.
const sessionSectionBase: CSSProperties = {
  marginBottom: spacing.md,
  padding: spacing.sm,
  borderRadius: radius.surface,
  borderStyle: "solid",
  borderWidth: 1,
  borderLeftWidth: sizing.accentBar,
};

/**
 * The session's current exercise section, on `surface` with a Workouts-accent
 * outline and left edge (docs/features/session-current-exercise-focus.md).
 */
export const currentSessionSectionStyle: CSSProperties = {
  ...sessionSectionBase,
  backgroundColor: colors.surface,
  borderColor: colors.accentWorkouts,
  color: colors.text,
};

/**
 * Any other session exercise section: dimmed by colour, never by opacity.
 * Only inherited text turns `textMuted`; controls keep their own styles. The
 * `border` outline is decorative: the heading identifies the section.
 */
export const dimmedSessionSectionStyle: CSSProperties = {
  ...sessionSectionBase,
  backgroundColor: "transparent",
  borderColor: colors.border,
  color: colors.textMuted,
};

/** One exercise in the `Add exercises` picker: a full-width card button. */
export const pickerOptionStyle: CSSProperties = {
  display: "block",
  width: "100%",
  minHeight: sizing.touchTarget,
  padding: spacing.sm,
  boxSizing: "border-box",
  // Longhands: `unavailableButtonStyle` overrides `borderColor` alone (see
  // `secondaryButtonStyle`).
  borderWidth: 1,
  borderStyle: "solid",
  borderColor: colors.borderStrong,
  borderRadius: radius.surface,
  backgroundColor: colors.surface,
  color: colors.text,
  font: "inherit",
  textAlign: "start",
  cursor: "pointer",
};

/** Long user-entered names wrap instead of overflowing a phone screen. */
export const wrapTextStyle: CSSProperties = {
  overflowWrap: "anywhere",
};

/**
 * A non-interactive outlined pill, e.g. one exercise on a `/workouts` row
 * (docs/features/workouts-exercise-badges.md). `borderStrong` is the
 * component-boundary token; a long word wraps inside the pill.
 */
export const badgeStyle: CSSProperties = {
  display: "inline-block",
  maxWidth: "100%",
  paddingInline: spacing.sm,
  boxSizing: "border-box",
  borderWidth: 1,
  borderStyle: "solid",
  borderColor: colors.borderStrong,
  borderRadius: radius.pill,
  backgroundColor: "transparent",
  color: colors.text,
  fontSize: smallFontSize,
  lineHeight: `${smallLineHeight}px`,
  fontWeight: "normal",
  overflowWrap: "anywhere",
};

/**
 * A badge for an exercise that no longer exists or can't be read. Its border
 * colour matches `badgeStyle`, so the dashed style and the `Missing exercise`
 * or `Unreadable exercise` text are the cue, never colour alone.
 */
export const missingBadgeStyle: CSSProperties = {
  ...badgeStyle,
  borderStyle: "dashed",
  color: colors.textMuted,
};

/**
 * A button whose only content is an icon, e.g. the pencil that shows a
 * session set's fields (docs/features/session-edit-sets-on-demand.md). The
 * control owns the accessible name; the icon stays `aria-hidden`.
 */
export const iconButtonStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  minWidth: sizing.touchTarget,
  minHeight: sizing.touchTarget,
  padding: 0,
  boxSizing: "border-box",
  // Longhands, not the `border` shorthand: the on state overrides only
  // `borderColor`, and React resets a removed longhand to empty, which would
  // wipe a shorthand-set colour when the control turns off again.
  borderWidth: 1,
  borderStyle: "solid",
  borderColor: colors.borderStrong,
  borderRadius: radius.control,
  backgroundColor: "transparent",
  color: colors.text,
  font: "inherit",
  cursor: "pointer",
};

/**
 * `iconButtonStyle` in its off or on look: on is a solid `fill` with the icon
 * in the background colour, off is the outline
 * (docs/features/session-set-row-icons.md). Pair with `iconToggleColor`.
 */
export function iconToggleStyle(
  on: boolean,
  fill: string = colors.text,
): CSSProperties {
  if (!on) return iconButtonStyle;
  return {
    ...iconButtonStyle,
    borderColor: fill,
    backgroundColor: fill,
    color: colors.background,
  };
}

/** The icon colour that goes with `iconToggleStyle`. */
export function iconToggleColor(on: boolean): string {
  return on ? colors.background : colors.text;
}

/** A plain vertical list of rows, without markers (`/progress` sections). */
export const listStyle = {
  display: "flex",
  flexDirection: "column",
  gap: spacing.sm,
  margin: 0,
  padding: 0,
  listStyle: "none",
} as const;
