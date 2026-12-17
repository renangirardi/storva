import { describe, expect, it } from "vitest";
import { shouldBeepAtEnd } from "./restTimer";

// rest-timer-beep, criterion 1 (Foreground rule).

const ENDS_AT = 1_090_000;

describe("shouldBeepAtEnd", () => {
  it("beeps when the page was visible since before the end and is visible now", () => {
    expect(shouldBeepAtEnd(ENDS_AT, 0, true)).toBe(true);
  });

  it("beeps when the page became visible exactly at the end time", () => {
    expect(shouldBeepAtEnd(ENDS_AT, 1_090_000, true)).toBe(true);
  });

  it("stays silent when the page became visible one millisecond after the end", () => {
    expect(shouldBeepAtEnd(ENDS_AT, 1_090_001, true)).toBe(false);
  });

  it("stays silent whenever the page is not visible now, whatever the times", () => {
    expect(shouldBeepAtEnd(ENDS_AT, 0, false)).toBe(false);
    expect(shouldBeepAtEnd(ENDS_AT, ENDS_AT, false)).toBe(false);
    expect(shouldBeepAtEnd(ENDS_AT, ENDS_AT + 1, false)).toBe(false);
  });

  it("stays silent when the page was never marked visible (infinite visible-since)", () => {
    expect(shouldBeepAtEnd(ENDS_AT, Number.POSITIVE_INFINITY, true)).toBe(
      false,
    );
  });

  it("returns a plain boolean and has no inputs to change", () => {
    const first = shouldBeepAtEnd(ENDS_AT, 5, true);
    const second = shouldBeepAtEnd(ENDS_AT, 5, true);
    expect(first).toBe(second);
  });
});
