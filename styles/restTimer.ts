import type { CSSProperties } from "react";
import { colors, sizing, spacing, typography } from "./tokens";

// The rest timer bar's layout (docs/features/rest-timer-countdown.md, Scope
// item 8). Every value comes from tokens.ts.

const [labelFontSize, labelLineHeight] = typography.scale.sm;
const [timerFontSize, timerLineHeight] = typography.scale.timer;

/** The label wraps, but stops at this many lines, so the height is bounded. */
export const REST_TIMER_LABEL_MAX_LINES = 2;

const TOP_EDGE = 1;

/**
 * The bar's tallest height in pixels, safe area excluded: top edge, padding,
 * a label of the maximum lines, the `Rest over` line, the row holding the
 * time and the button, the wake lock notice line, and bottom padding.
 */
export const REST_TIMER_BAR_HEIGHT =
  TOP_EDGE +
  spacing.sm +
  labelLineHeight * REST_TIMER_LABEL_MAX_LINES +
  // The `Rest over` line, always reserved so nothing moves when it appears.
  labelLineHeight +
  Math.max(sizing.touchTarget, timerLineHeight) +
  // The wake lock notice below the row, always reserved.
  labelLineHeight +
  spacing.sm;

export const SAFE_AREA_BOTTOM = "env(safe-area-inset-bottom)";

/** The space the bar covers: its height plus the safe area. */
export const REST_TIMER_RESERVED_SPACE = `calc(${REST_TIMER_BAR_HEIGHT}px + ${SAFE_AREA_BOTTOM})`;

export const restTimerBarStyle: CSSProperties = {
  position: "fixed",
  bottom: 0,
  left: 0,
  right: 0,
  boxSizing: "border-box",
  paddingTop: spacing.sm,
  paddingInline: spacing.sm,
  paddingBottom: `calc(${spacing.sm}px + ${SAFE_AREA_BOTTOM})`,
  backgroundColor: colors.surface,
  borderTop: `${TOP_EDGE}px solid ${colors.borderStrong}`,
  color: colors.text,
};

export const restTimerLabelStyle: CSSProperties = {
  margin: 0,
  fontSize: labelFontSize,
  lineHeight: `${labelLineHeight}px`,
  overflowWrap: "anywhere",
  overflow: "hidden",
  display: "-webkit-box",
  WebkitBoxOrient: "vertical",
  WebkitLineClamp: REST_TIMER_LABEL_MAX_LINES,
};

export const restTimerStatusStyle: CSSProperties = {
  margin: 0,
  minHeight: labelLineHeight,
  fontSize: labelFontSize,
  lineHeight: `${labelLineHeight}px`,
};

/** The wake lock notice: one line, so the reserved height holds. */
export const restTimerNoticeStyle: CSSProperties = {
  margin: 0,
  minHeight: labelLineHeight,
  fontSize: labelFontSize,
  lineHeight: `${labelLineHeight}px`,
  color: colors.textMuted,
  overflowWrap: "anywhere",
  overflow: "hidden",
  display: "-webkit-box",
  WebkitBoxOrient: "vertical",
  WebkitLineClamp: 1,
};

export const restTimerRowStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: spacing.sm,
};

export function restTimerDigitsStyle(color: string): CSSProperties {
  return {
    fontFamily: typography.monoFontFamily,
    fontVariantNumeric: "tabular-nums",
    fontSize: timerFontSize,
    lineHeight: `${timerLineHeight}px`,
    color,
  };
}

/** Padding at the end of the screen's content, so nothing hides under the bar. */
export const restTimerContentStyle: CSSProperties = {
  paddingBottom: REST_TIMER_RESERVED_SPACE,
};
