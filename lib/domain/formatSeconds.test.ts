import { describe, expect, it } from "vitest";
import { formatSeconds } from "./formatSeconds";

describe("formatSeconds", () => {
  it.each([
    [0, "0:00"],
    [1, "0:01"],
    [45, "0:45"],
    [90, "1:30"],
    [1800, "30:00"],
    [3599, "59:59"],
  ])("formats %d seconds as m:ss %j under an hour", (seconds, text) => {
    expect(formatSeconds(seconds)).toBe(text);
  });

  it.each([
    [3600, "1:00:00"],
    [3900, "1:05:00"],
    [3725, "1:02:05"],
    [14400, "4:00:00"],
  ])("formats %d seconds as h:mm:ss %j from an hour up", (seconds, text) => {
    expect(formatSeconds(seconds)).toBe(text);
  });
});
