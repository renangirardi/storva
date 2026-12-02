import { describe, expect, it } from "vitest";
import {
  loadSet,
  pushDay,
  sessionOf,
  unreadableRecord,
  withEntry,
} from "@/testing/sessionFixtures";
import { classifyInProgressRecord } from "./classifyInProgressRecord";

const EMOJI = "\u{1F3CB}";

function readableSession() {
  const { workout, bench, running } = pushDay();
  return sessionOf(workout, [bench, running]);
}

function cyclicFields(): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  fields.exercises = [fields];
  return fields;
}

function unreadable(record: object) {
  const classified = classifyInProgressRecord(record);
  if (classified.readable) {
    throw new Error("Expected an unreadable record");
  }
  return classified;
}

describe("classifyInProgressRecord", () => {
  it("hands out a record that passes the session schema", () => {
    const session = readableSession();

    expect(classifyInProgressRecord(session)).toEqual({
      readable: true,
      session,
    });
  });

  it("does not hand out a finished record", () => {
    expect(
      classifyInProgressRecord({
        ...readableSession(),
        status: "finished",
        finishedAt: "2026-11-30T21:00:00.000Z",
      }).readable,
    ).toBe(false);
  });

  describe("safe details (criterion 24i)", () => {
    it("keeps a usable name and start time and nothing else", () => {
      const startedAt = "2026-11-30T18:05:00.000Z";

      expect(
        unreadable(
          unreadableRecord({
            workoutName: "Legs",
            startedAt,
            note: "private",
            exercises: [1],
          }),
        ).details,
      ).toEqual({ workoutName: "Legs", startedAt });
    });

    it("gives the normalised name", () => {
      expect(
        unreadable(unreadableRecord({ workoutName: "  Push   day " })).details,
      ).toEqual({ workoutName: "Push day" });
    });

    it.each<[string, unknown]>([
      ["missing", undefined],
      ["null", null],
      ["a number", 5],
      ["an object", { name: "Legs" }],
      ["an array", ["Legs"]],
      ["empty", ""],
      ["only spaces", "   "],
      ["61 characters", "a".repeat(61)],
      ["61 emoji", EMOJI.repeat(61)],
    ])("drops a name that is %s", (_label, workoutName) => {
      expect(unreadable(unreadableRecord({ workoutName })).details).toEqual({});
    });

    it.each([
      ["60 characters", "a".repeat(60)],
      ["60 emoji (120 UTF-16 units)", EMOJI.repeat(60)],
      ["markup, kept as text", "<b>Legs</b>"],
    ])("keeps a name of %s", (_label, workoutName) => {
      expect(unreadable(unreadableRecord({ workoutName })).details).toEqual({
        workoutName,
      });
    });

    it.each<[string, unknown]>([
      ["missing", undefined],
      ["null", null],
      ["a number", 1764525900000],
      ["a Date object", new Date(0)],
      ["empty", ""],
      ["plain words", "yesterday"],
      ["a date with no time", "2026-11-30"],
      ["a day that does not exist", "2026-02-30T10:00:00.000Z"],
      ["an hour that does not exist", "2026-11-30T25:00:00.000Z"],
      ["a non-ISO date", "Nov 30 2026 18:05"],
    ])("drops a startedAt that is %s", (_label, startedAt) => {
      expect(unreadable(unreadableRecord({ startedAt })).details).toEqual({});
    });

    it.each([
      ["in UTC", "2026-11-30T18:05:00Z"],
      ["with an offset", "2026-11-30T18:05:00-03:00"],
      ["with no zone", "2026-11-30T18:05:00"],
    ])("keeps an ISO startedAt %s", (_label, startedAt) => {
      expect(unreadable(unreadableRecord({ startedAt })).details).toEqual({
        startedAt,
      });
    });

    it("keeps one detail when the other is unusable", () => {
      expect(
        unreadable(unreadableRecord({ workoutName: "Legs", startedAt: "?" }))
          .details,
      ).toEqual({ workoutName: "Legs" });
    });
  });

  describe("issue paths (criterion 24f)", () => {
    it("names where a nested value is wrong", () => {
      const session = withEntry(readableSession(), 0, {
        sets: [loadSet(-1, 10)],
      });

      expect(unreadable(session).issuePaths).toEqual([
        "exercises.0.sets.0.loadKg",
      ]);
    });

    it("lists a path with several issues once", () => {
      const session = withEntry(readableSession(), 0, {
        sets: [loadSet(-0.3, 10)],
      });

      expect(unreadable(session).issuePaths).toEqual([
        "exercises.0.sets.0.loadKg",
      ]);
    });

    it("never holds a stored value or field name", () => {
      const { issuePaths } = unreadable(
        unreadableRecord({
          id: "SECRET-ID",
          workoutName: { "SECRET-KEY": "SECRET-NAME" },
          startedAt: "SECRET-DATE",
          exercises: [
            { exerciseName: "SECRET-EXERCISE", sets: ["SECRET-SET"] },
          ],
          "SECRET-FIELD": 1,
        }),
      );

      expect(issuePaths).toContain("startedAt");
      expect(JSON.stringify(issuePaths)).not.toContain("SECRET");
    });
  });

  it.each<[string, Record<string, unknown>]>([
    ["nothing else", {}],
    ["exercises that are not an array", { exercises: "x", exerciseIds: 3 }],
    ["null entries", { exercises: [null], exerciseIds: [null] }],
    ["null sets", { exercises: [{ sets: null }] }],
    ["a cycle", cyclicFields()],
  ])("never throws for a record with %s", (_label, extra) => {
    expect(classifyInProgressRecord(unreadableRecord(extra)).readable).toBe(
      false,
    );
  });
});
