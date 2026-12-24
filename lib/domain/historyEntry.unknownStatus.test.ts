import { describe, expect, it } from "vitest";
import {
  FINISHED_TEXT,
  legDay,
  legDayZeroReps,
  UNKNOWN_STATUS_TEXT,
} from "@/testing/unreadableHistoryFixtures";
import {
  historyRowDeleteConfirmation,
  historyRowDeleteLabel,
  isAddressableKey,
  unreadableHistoryExplanation,
} from "./formatHistoryEntry";
import { classifyHistoryRecord, isHistoryRecord } from "./historyEntry";

const UNKNOWN: [string, Record<string, unknown>][] = [
  ["stored as undefined", { status: undefined }],
  ["null", { status: null }],
  ["an object", { status: {} }],
  ["a number", { status: 5 }],
  ["empty", { status: "" }],
  ["paused", { status: "paused" }],
  ["Finished", { status: "Finished" }],
  ["In-Progress", { status: "In-Progress" }],
];

describe("history records with an unknown status (unreadable-session-records)", () => {
  it.each(UNKNOWN)(
    "is an unreadable history record when status is %s",
    (_, damage) => {
      const record = legDay(damage);

      expect(isHistoryRecord(record)).toBe(true);
      expect(classifyHistoryRecord("k", record)).toMatchObject({
        readable: false,
        unknownStatus: true,
        issuePaths: ["status"],
      });
    },
  );

  it("is unreadable and unknown when status is missing altogether", () => {
    const record = legDay();
    delete record.status;

    expect(isHistoryRecord(record)).toBe(true);
    expect(classifyHistoryRecord("k", record)).toMatchObject({
      readable: false,
      unknownStatus: true,
    });
  });

  it("does not mark a damaged finished record as unknown", () => {
    const entry = classifyHistoryRecord("k", legDayZeroReps());

    expect(entry.readable).toBe(false);
    expect("unknownStatus" in entry).toBe(false);
  });

  it("leaves an unreadable session in progress out of history", () => {
    expect(isHistoryRecord({ id: "k", status: "in-progress" })).toBe(false);
  });

  it("explains an unknown status and a finished one differently", () => {
    expect(unreadableHistoryExplanation(true)).toBe(UNKNOWN_STATUS_TEXT);
    expect(unreadableHistoryExplanation(undefined)).toBe(FINISHED_TEXT);
  });
});

describe("which keys an address can carry (scope item 3)", () => {
  it.each(["leg-day", "42", " ", "a\ud83d\ude00"])(
    "carries the text %j",
    (key) => {
      expect(isAddressableKey(key)).toBe(true);
    },
  );

  it.each<[string, IDBValidKey]>([
    ["a number", 42],
    ["empty text", ""],
    ["a lone high surrogate", "\ud800"],
    ["a lone low surrogate after text", "a\udc00"],
    ["a date", new Date(0)],
    ["an array", ["a"]],
    ["binary", new Uint8Array([1]).buffer],
  ])("does not carry %s", (_, key) => {
    expect(isAddressableKey(key)).toBe(false);
  });
});

describe("row delete wording (scope item 4)", () => {
  const BASE = "Delete from history, workout that can't be read";
  const tail =
    " from your history? Its sets will be lost and can't be recovered. Exercise defaults stay as they are.";
  const startedAt = new Date(2026, 11, 1, 18, 0).toISOString();

  it("numbers the button only when the page has more than one", () => {
    expect(historyRowDeleteLabel(1, 1)).toBe(BASE);
    expect(historyRowDeleteLabel(2, 3)).toBe(`${BASE}, 2 of 3`);
  });

  it.each([
    [
      "name and start",
      { workoutName: "Leg day", startedAt },
      " (Leg day, 1 Dec 2026, 18:00)",
    ],
    ["the name only", { workoutName: "Leg day" }, " (Leg day)"],
    ["the start only", { startedAt }, " (1 Dec 2026, 18:00)"],
    ["neither", {}, ""],
  ])("names %s in the confirmation", (_, details, subject) => {
    expect(historyRowDeleteConfirmation(details)).toBe(
      `Delete the unreadable workout${subject}${tail}`,
    );
  });
});
