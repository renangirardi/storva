import type { CSSProperties } from "react";
import { colors, radius, sizing, spacing, typography } from "./tokens";

// Shared control styles, built only from tokens.ts values, so the exercise
// screens and later features render buttons, links and inputs the same way.

const [titleFontSize, titleLineHeight] = typography.scale["2xl"];
const [smallFontSize, smallLineHeight] = typography.scale.sm;

export const pageTitleStyle: CSSProperties = {
  margin: 0,
  marginBottom: spacing.md,
  fontSize: titleFontSize,
  lineHeight: `${titleLineHeight}px`,
};

export const navLinkStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  minHeight: sizing.touchTarget,
  color: colors.text,
};

const buttonBase: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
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
  // outline uses `textMuted` instead.
  border: `1px solid ${colors.textMuted}`,
  backgroundColor: "transparent",
  color: colors.text,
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
  border: `1px solid ${colors.textMuted}`,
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
