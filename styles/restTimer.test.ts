import { describe, expect, it } from "vitest";
import {
  REST_TIMER_BAR_HEIGHT,
  REST_TIMER_LABEL_MAX_LINES,
  restTimerNoticeStyle,
} from "./restTimer";
import { colors, sizing, spacing, typography } from "./tokens";

// rest-timer-wake-lock, criterion 6: the notice line and the bar's height.

const [noticeSize, noticeLine] = typography.scale.sm;

describe("the bar's height", () => {
  it("is the earlier height plus one small line for the notice", () => {
    const earlier =
      1 +
      spacing.sm +
      noticeLine * REST_TIMER_LABEL_MAX_LINES +
      noticeLine +
      Math.max(sizing.touchTarget, typography.scale.timer[1]) +
      spacing.sm;
    expect(REST_TIMER_BAR_HEIGHT).toBe(earlier + typography.scale.sm[1]);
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
