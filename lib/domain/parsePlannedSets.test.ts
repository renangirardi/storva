import { describe, expect, it } from "vitest";
import { parsePlannedSets } from "./parsePlannedSets";
import { WORKOUT_MESSAGES } from "./workout";

describe("parsePlannedSets", () => {
  it.each([
    ["3", 3],
    ["1", 1],
    ["20", 20],
    [" 3 ", 3],
    ["04", 4],
  ])("reads %j as %i", (text, value) => {
    expect(parsePlannedSets(text)).toEqual({ ok: true, value });
  });

  it.each(["", "   "])("asks for a value when the field is %j", (text) => {
    expect(parsePlannedSets(text)).toEqual({
      ok: false,
      message: WORKOUT_MESSAGES.setsRequired,
    });
  });

  it.each([
    "0",
    "21",
    "2.5",
    "abc",
    "+3",
    "3.0",
    "3,0",
    "-1",
    "1e1",
    "99999999999999999999",
  ])("refuses %j as out of range or not a whole number", (text) => {
    expect(parsePlannedSets(text)).toEqual({
      ok: false,
      message: WORKOUT_MESSAGES.setsRange,
    });
  });
});
