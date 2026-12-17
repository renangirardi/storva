import { describe, expect, it } from "vitest";
import { REST_TIMER_BAR_HEIGHT, restTimerNoticeStyle } from "./restTimer";
import { colors, sizing, spacing, typography } from "./tokens";

// rest-timer-wake-lock, criterion 6: the notice line and the bar's height.

const [noticeSize, noticeLine] = typography.scale.sm;

describe("the bar's height", () => {
  it("is the top edge, padding, the Rest over and notice lines and the row", () => {
    const sum =
      1 +
      spacing.xs +
      noticeLine * 2 +
      Math.max(sizing.touchTarget, typography.scale.timer[1]) +
      spacing.xs;
    expect(REST_TIMER_BAR_HEIGHT).toBe(sum);
    expect(REST_TIMER_BAR_HEIGHT).toBe(97);
  });
});

describe("the notice style", () => {
  it("uses the small scale, muted text and a one-line clamp", () => {
    expect(restTimerNoticeStyle.fontSize).toBe(noticeSize);
    expect(restTimerNoticeStyle.lineHeight).toBe(`${noticeLine}px`);
    expect(restTimerNoticeStyle.color).toBe(colors.textMuted);
    expect(restTimerNoticeStyle.WebkitLineClamp).toBe(1);
    expect(restTimerNoticeStyle.overflowWrap).toBe("anywhere");
  });
});
