import { describe, expect, it } from "vitest";
import { historyPushDay } from "@/testing/historyFixtures";
import { localTime } from "@/testing/sessionFixtures";
import {
  classifyHistoryRecord,
  isFinishedRecord,
  sortHistoryEntries,
  type HistoryEntry,
} from "./historyEntry";

function readableAt(startedAt: Date, id?: string): HistoryEntry {
  const { session } = historyPushDay({ startedAt });
  const withId = id ? { ...session, id } : session;
  return { readable: true, key: withId.id, session: withId };
}

function unreadable(key: IDBValidKey, startedAt?: string): HistoryEntry {
  return {
    readable: false,
    key,
    details: startedAt ? { startedAt } : {},
    issuePaths: [],
  };
}

describe("isFinishedRecord", () => {
  it("reads only status", () => {
    expect(isFinishedRecord({ status: "finished" })).toBe(true);
    expect(isFinishedRecord({ status: "in-progress" })).toBe(false);
    expect(isFinishedRecord({})).toBe(false);
  });
});

describe("classifyHistoryRecord (workout-history scope item 6)", () => {
  it("returns a readable finished session", () => {
    const { session } = historyPushDay();
    expect(classifyHistoryRecord(session.id, session)).toEqual({
      readable: true,
      key: session.id,
      session,
    });
  });

  it("drops fields the schema does not list", () => {
    const { session } = historyPushDay();
    const entry = classifyHistoryRecord(session.id, {
      ...session,
      laterField: "x",
    });
    expect(entry.readable && "laterField" in entry.session).toBe(false);
  });

  it("keeps only safe details and schema paths for a record that fails", () => {
    const { session } = historyPushDay();
    const broken = { ...session, exercises: "nope", secret: "kept out" };
    const entry = classifyHistoryRecord(7, broken);

    expect(entry).toEqual({
      readable: false,
      key: 7,
      details: { workoutName: "Push day", startedAt: session.startedAt },
      issuePaths: ["exercises"],
    });
  });

  it("refuses an unknown finishedBy (criterion 24)", () => {
    const { session } = historyPushDay();
    expect(
      classifyHistoryRecord(session.id, { ...session, finishedBy: "timer" })
        .readable,
    ).toBe(false);
  });
});

describe("sortHistoryEntries (criteria 4 and 19)", () => {
  it("orders newest first, ties by id ascending, undated last in read order", () => {
    const older = readableAt(localTime(2026, 10, 29, 18, 0));
    const tieB = readableAt(localTime(2026, 10, 30, 18, 5), "b");
    const tieA = readableAt(localTime(2026, 10, 30, 18, 5), "a");
    const undatedFirst = unreadable(["x"]);
    const undatedSecond = unreadable("y");
    const datedUnreadable = unreadable(
      3,
      localTime(2026, 10, 30, 10, 0).toISOString(),
    );

    expect(
      sortHistoryEntries([
        undatedFirst,
        older,
        tieB,
        datedUnreadable,
        undatedSecond,
        tieA,
      ]),
    ).toEqual([
      tieA,
      tieB,
      datedUnreadable,
      older,
      undatedFirst,
      undatedSecond,
    ]);
  });

  it("keeps entries with the same start and key together", () => {
    const one = unreadable("k", "2026-11-30T18:05:00.000Z");
    const two = unreadable("k", "2026-11-30T18:05:00.000Z");
    expect(sortHistoryEntries([one, two])).toEqual([one, two]);
  });

  it("treats an unparsable start as undated", () => {
    const bad = unreadable("z", "not a date");
    const dated = readableAt(localTime(2026, 10, 1));
    expect(sortHistoryEntries([bad, dated])).toEqual([dated, bad]);
  });
});

// One test per workout-history acceptance criterion (Sentinel).
describe("workout-history acceptance criteria (classification and order)", () => {
  it("orders 1 Dec 09:00, 3 Dec 18:05 and 2 Dec 07:30 as 3 Dec, 2 Dec, 1 Dec (criterion 4)", () => {
    const first = readableAt(localTime(2026, 11, 1, 9, 0));
    const third = readableAt(localTime(2026, 11, 3, 18, 5));
    const second = readableAt(localTime(2026, 11, 2, 7, 30));
    expect(sortHistoryEntries([first, third, second])).toEqual([
      third,
      second,
      first,
    ]);
  });

  it("orders two entries with the same startedAt by id ascending (criterion 5)", () => {
    const start = localTime(2026, 10, 30, 18, 5);
    const b = readableAt(start, "b");
    const a = readableAt(start, "a");
    expect(sortHistoryEntries([b, a])).toEqual([a, b]);
  });

  it("classifies a finished record with a reps 0 set as unreadable, keeping its name and start (criterion 20)", () => {
    const { session } = historyPushDay();
    const broken = {
      ...session,
      workoutName: "Leg day",
      exercises: [
        {
          ...session.exercises[0],
          sets: [{ ...session.exercises[0].sets[0], reps: 0 }],
        },
      ],
    };
    const entry = classifyHistoryRecord("leg-day", broken);

    expect(entry.readable).toBe(false);
    expect(!entry.readable && entry.details).toEqual({
      workoutName: "Leg day",
      startedAt: session.startedAt,
    });
  });

  it("places a dated unreadable entry by its startedAt among readable ones (criterion 20)", () => {
    const newer = readableAt(localTime(2026, 11, 2, 9, 0));
    const older = readableAt(localTime(2026, 11, 1, 9, 0));
    const broken = unreadable(
      "leg-day",
      localTime(2026, 11, 1, 18, 0).toISOString(),
    );
    expect(sortHistoryEntries([older, broken, newer])).toEqual([
      newer,
      broken,
      older,
    ]);
  });

  it("puts an unreadable entry with no usable startedAt after every readable one (criterion 21)", () => {
    const undated = unreadable(42);
    const one = readableAt(localTime(2026, 10, 1));
    const two = readableAt(localTime(2026, 10, 2));
    expect(sortHistoryEntries([undated, one, two])).toEqual([
      two,
      one,
      undated,
    ]);
  });

  it("reads a finished record without finishedBy, as written before this feature (criterion 25)", () => {
    const { session } = historyPushDay({ finishedBy: null });
    expect("finishedBy" in session).toBe(false);
    expect(classifyHistoryRecord(session.id, session).readable).toBe(true);
  });

  it("does not treat a record whose status is neither value as finished (edge case: status neither value)", () => {
    expect(isFinishedRecord({ status: "abandoned" })).toBe(false);
  });
});

describe("sortHistoryEntries with non-string keys (edge case: unreadable records from an import)", () => {
  it("keeps one order for two unreadable entries with the same start and numeric keys, whatever the input order (scope item 3: stable only)", () => {
    const start = "2026-11-30T18:05:00.000Z";
    const one = unreadable(1, start);
    const two = unreadable(2, start);
    expect(sortHistoryEntries([two, one])).toEqual(
      sortHistoryEntries([one, two]),
    );
  });

  it('compares tied string ids as strings, so "10" comes before "9" (scope item 3)', () => {
    const start = localTime(2026, 10, 30, 18, 5);
    const nine = readableAt(start, "9");
    const ten = readableAt(start, "10");
    expect(sortHistoryEntries([nine, ten])).toEqual([ten, nine]);
  });
});
