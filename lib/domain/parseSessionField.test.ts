import { describe, expect, it } from "vitest";
import { pushDay, sessionOf } from "@/testing/sessionFixtures";
import { EXERCISE_MESSAGES } from "./exercise";
import {
  durationFieldTexts,
  parseSessionField,
  sessionFieldDraft,
  sessionFieldKey,
  sessionFieldOrder,
} from "./parseSessionField";

const EX = "ex-1";
const SET = "set-1";

function loadResult(text: string) {
  return parseSessionField({ kind: "load", exerciseId: EX, setId: SET, text });
}

function repsResult(text: string) {
  return parseSessionField({ kind: "reps", exerciseId: EX, setId: SET, text });
}

function restResult(text: string) {
  return parseSessionField({ kind: "rest", exerciseId: EX, text });
}

function durationResult(minutes: string, seconds: string) {
  return parseSessionField({
    kind: "duration",
    exerciseId: EX,
    setId: SET,
    minutes,
    seconds,
  });
}

function messageOf(result: ReturnType<typeof parseSessionField>) {
  return result.ok ? undefined : result.error.message;
}

describe("parseSessionField (criteria 5 and 6)", () => {
  describe("valid values become the edit to store", () => {
    it("reads load 12,5 as 12.5", () => {
      expect(loadResult("12,5")).toEqual({
        ok: true,
        edit: { type: "load", exerciseId: EX, setId: SET, loadKg: 12.5 },
      });
    });

    it("reads reps 8", () => {
      expect(repsResult("8")).toEqual({
        ok: true,
        edit: { type: "reps", exerciseId: EX, setId: SET, reps: 8 },
      });
    });

    it("reads 25 min 0 s as 1500 seconds", () => {
      expect(durationResult("25", "0")).toEqual({
        ok: true,
        edit: {
          type: "duration",
          exerciseId: EX,
          setId: SET,
          durationSec: 1500,
        },
      });
    });

    it("reads rest 120", () => {
      expect(restResult("120")).toEqual({
        ok: true,
        edit: { type: "rest", exerciseId: EX, restSec: 120 },
      });
    });

    it.each([
      ["load 0", () => loadResult("0")],
      ["load 500", () => loadResult("500")],
      ["reps 1", () => repsResult("1")],
      ["reps 100", () => repsResult("100")],
      ["duration 0:01", () => durationResult("0", "1")],
      ["duration 4:00:00", () => durationResult("240", "0")],
      ["rest 0", () => restResult("0")],
      ["rest 1800", () => restResult("1800")],
    ])("accepts the boundary %s", (_label, parse) => {
      expect(parse().ok).toBe(true);
    });

    it("stores a -0 load as 0", () => {
      const result = loadResult("-0");

      expect(
        result.ok &&
          result.edit.type === "load" &&
          Object.is(result.edit.loadKg, -0),
      ).toBe(false);
    });
  });

  describe("invalid values give the exercise form's message", () => {
    it.each([
      ["", EXERCISE_MESSAGES.loadRequired],
      ["abc", EXERCISE_MESSAGES.loadNotANumber],
      ["1,2.5", EXERCISE_MESSAGES.loadNotANumber],
      ["-1", EXERCISE_MESSAGES.loadRange],
      ["500.25", EXERCISE_MESSAGES.loadRange],
      ["10.1", EXERCISE_MESSAGES.loadStep],
    ])("load %j", (text, message) => {
      expect(messageOf(loadResult(text))).toBe(message);
    });

    it.each([
      ["", EXERCISE_MESSAGES.repsRequired],
      ["0", EXERCISE_MESSAGES.repsRange],
      ["101", EXERCISE_MESSAGES.repsRange],
      ["8.5", EXERCISE_MESSAGES.repsRange],
    ])("reps %j", (text, message) => {
      expect(messageOf(repsResult(text))).toBe(message);
    });

    it.each([
      ["", "", EXERCISE_MESSAGES.durationRequired],
      ["0", "0", EXERCISE_MESSAGES.durationRange],
      ["240", "1", EXERCISE_MESSAGES.durationRange],
      ["1", "60", EXERCISE_MESSAGES.secondsRange],
      ["1.5", "0", EXERCISE_MESSAGES.wholeMinutesSeconds],
    ])("duration %j min %j s", (minutes, seconds, message) => {
      expect(messageOf(durationResult(minutes, seconds))).toBe(message);
    });

    it.each([
      ["", EXERCISE_MESSAGES.restRequired],
      ["90.5", EXERCISE_MESSAGES.restNotWhole],
      ["1:30", EXERCISE_MESSAGES.restNotWhole],
      ["-1", EXERCISE_MESSAGES.restRange],
      ["1801", EXERCISE_MESSAGES.restRange],
    ])("rest %j", (text, message) => {
      expect(messageOf(restResult(text))).toBe(message);
    });
  });
});

describe("sessionFieldKey", () => {
  it("keys a rest field by its exercise and a set field by its set", () => {
    expect([
      sessionFieldKey({ kind: "rest", exerciseId: EX }),
      sessionFieldKey({ kind: "load", exerciseId: EX, setId: SET }),
      sessionFieldKey({ kind: "reps", exerciseId: EX, setId: SET }),
    ]).toEqual([`rest-${EX}`, `load-${SET}`, `reps-${SET}`]);
  });
});

describe("sessionFieldOrder", () => {
  it("lists every field top to bottom: rest, then each set's values, per exercise", () => {
    const { bench, running, workout } = pushDay();
    const session = sessionOf(workout, [bench, running]);
    const [b, r] = session.exercises;

    expect(sessionFieldOrder(session)).toEqual([
      `rest-${b.exerciseId}`,
      ...b.sets.flatMap((s) => [`load-${s.id}`, `reps-${s.id}`]),
      `rest-${r.exerciseId}`,
      ...r.sets.map((s) => `duration-${s.id}`),
    ]);
  });
});

describe("durationFieldTexts", () => {
  it.each([
    [1500, { minutes: "25", seconds: "0" }],
    [95, { minutes: "1", seconds: "35" }],
    [14400, { minutes: "240", seconds: "0" }],
  ])("shows %i seconds as %j", (seconds, texts) => {
    expect(durationFieldTexts(seconds)).toEqual(texts);
  });
});

describe("sessionFieldDraft", () => {
  it("keeps both texts for a duration and one text otherwise", () => {
    expect(
      sessionFieldDraft({
        kind: "duration",
        exerciseId: EX,
        setId: SET,
        minutes: "1.5",
        seconds: "",
      }),
    ).toEqual({ minutes: "1.5", seconds: "" });
    expect(
      sessionFieldDraft({ kind: "rest", exerciseId: EX, text: "9x" }),
    ).toEqual({ text: "9x" });
  });
});
