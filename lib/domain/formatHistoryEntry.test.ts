import { describe, expect, it } from "vitest";
import { historyPushDay } from "@/testing/historyFixtures";
import { durationSet, loadSet, localTime } from "@/testing/sessionFixtures";
import {
  formatHistoryDurationLine,
  formatHistoryExerciseSummary,
  formatHistoryListSummary,
  formatHistorySetLines,
  historyDurationSec,
  historyEntryLinkName,
  historyEntryPath,
  unreadableHistoryDetails,
  unreadableHistoryLinkName,
} from "./formatHistoryEntry";

const START = "2026-11-30T18:05:00.000Z";

function timed(finishedAt: string, finishedBy?: "finish" | "expiry") {
  return { startedAt: START, finishedAt, finishedBy };
}

describe("historyDurationSec (workout-history scope item 4a)", () => {
  it("is finishedAt minus startedAt in whole seconds, rounded down (criterion 26)", () => {
    expect(
      historyDurationSec(timed("2026-11-30T18:57:30.999Z", "finish")),
    ).toBe(3150);
  });

  it("shows 0 and exactly 24 hours, but not one second more (criterion 29)", () => {
    expect(historyDurationSec(timed(START, "finish"))).toBe(0);
    expect(
      historyDurationSec(timed("2026-12-01T18:05:00.000Z", "finish")),
    ).toBe(86_400);
    expect(
      historyDurationSec(timed("2026-12-01T18:05:01.000Z", "finish")),
    ).toBeUndefined();
  });

  it("is unknown when finishedAt is earlier than startedAt (criterion 29)", () => {
    expect(
      historyDurationSec(timed("2026-11-30T18:04:59.000Z", "finish")),
    ).toBeUndefined();
  });

  it("is unknown for an expiry or a record without finishedBy (criteria 25, 28)", () => {
    expect(
      historyDurationSec(timed("2026-11-30T18:57:30.000Z", "expiry")),
    ).toBe(undefined);
    expect(historyDurationSec(timed("2026-11-30T18:57:30.000Z"))).toBe(
      undefined,
    );
  });
});

describe("formatHistoryDurationLine", () => {
  it("is Took m:ss under an hour and h:mm:ss above (criterion 26)", () => {
    expect(
      formatHistoryDurationLine(timed("2026-11-30T18:57:30.000Z", "finish")),
    ).toBe("Took 52:30");
    expect(
      formatHistoryDurationLine(timed("2026-11-30T21:10:00.000Z", "finish")),
    ).toBe("Took 3:05:00");
  });

  it("explains an expiry and says nothing otherwise (criteria 25, 28, 29)", () => {
    expect(formatHistoryDurationLine(timed(START, "expiry"))).toBe(
      "Finished automatically, so no duration.",
    );
    expect(formatHistoryDurationLine(timed(START))).toBeUndefined();
    expect(
      formatHistoryDurationLine(timed("2026-11-30T18:00:00.000Z", "finish")),
    ).toBeUndefined();
  });
});

describe("formatHistoryListSummary (criteria 5, 7, 26)", () => {
  it("counts every exercise and every done set, then the duration", () => {
    const { session } = historyPushDay({
      startedAt: new Date(START),
      finishedAt: new Date("2026-11-30T18:57:30.000Z"),
    });
    expect(formatHistoryListSummary(session)).toBe(
      "2 exercises · 3 sets done · took 52:30",
    );
  });

  it("uses the singular and omits an unknown duration", () => {
    const { session } = historyPushDay({ finishedBy: "expiry" });
    const single = {
      ...session,
      exerciseIds: [session.exerciseIds[0]],
      exercises: [{ ...session.exercises[0], sets: [loadSet(10, 1)] }],
    };
    expect(formatHistoryListSummary(single)).toBe("1 exercise · 1 set done");
  });

  it("says 0 sets done when nothing was done", () => {
    const { session } = historyPushDay({ finishedBy: null });
    const none = {
      ...session,
      exercises: session.exercises.map((entry) => ({
        ...entry,
        sets: entry.sets.map((set) => ({ ...set, done: false })),
      })),
    };
    expect(formatHistoryListSummary(none)).toBe("2 exercises · 0 sets done");
  });
});

describe("formatHistoryExerciseSummary and formatHistorySetLines (criteria 10-13)", () => {
  it("shows done sets against planned and the rest, then done sets only", () => {
    const { session } = historyPushDay();
    const [bench, running] = session.exercises;

    expect(formatHistoryExerciseSummary(bench)).toBe(
      "2 sets done · planned 3 · rest 90s",
    );
    expect(formatHistorySetLines(bench.sets).map((line) => line.text)).toEqual([
      "Set 1: 12.5 kg x 8 reps",
      "Set 2: 15 kg x 1 rep",
    ]);
    expect(formatHistoryExerciseSummary(running)).toBe(
      "1 set done · planned 1 · rest 60s",
    );
    expect(
      formatHistorySetLines(running.sets).map((line) => line.text),
    ).toEqual(["Set 1: 30:00"]);
  });

  it("keeps each set's id and formats an hour-long duration", () => {
    const set = durationSet(3900);
    expect(formatHistorySetLines([set])).toEqual([
      { id: set.id, text: "Set 1: 1:05:00" },
    ]);
  });

  it("shows more done sets than planned (criterion 13)", () => {
    const { session } = historyPushDay();
    const bench = {
      ...session.exercises[0],
      sets: [loadSet(10, 5), loadSet(10, 5), loadSet(10, 5), loadSet(10, 5)],
    };
    expect(formatHistoryExerciseSummary(bench)).toBe(
      "4 sets done · planned 3 · rest 90s",
    );
  });
});

describe("names and paths", () => {
  it("names a readable link by workout and start (criterion 6)", () => {
    const { session } = historyPushDay();
    expect(historyEntryLinkName(session)).toBe("Push day, 30 Nov 2026, 18:05");
  });

  it("names an unreadable link by each safe detail shown (criterion 19)", () => {
    const startedAt = localTime(2026, 10, 30, 18, 5).toISOString();
    expect(unreadableHistoryLinkName({})).toBe("Unreadable workout");
    expect(
      unreadableHistoryLinkName({ workoutName: "Push day", startedAt }),
    ).toBe("Unreadable workout, Push day, 30 Nov 2026, 18:05");
    expect(unreadableHistoryDetails({ startedAt })).toEqual([
      "30 Nov 2026, 18:05",
    ]);
  });

  it("encodes the id in the detail path", () => {
    expect(historyEntryPath("a b&c")).toBe("/history/entry?id=a%20b%26c");
  });
});

// One test per workout-history acceptance criterion (Sentinel): each states
// the criterion's own example, so a failure names the criterion it breaks.
describe("workout-history acceptance criteria (formatting)", () => {
  it("summarises one exercise with one done set as 1 exercise · 1 set done (criterion 7)", () => {
    const { session } = historyPushDay({ finishedBy: null });
    const single = {
      ...session,
      exercises: [{ ...session.exercises[1], sets: [durationSet(1800)] }],
    };
    expect(formatHistoryListSummary(single)).toBe("1 exercise · 1 set done");
  });

  it("shows the criterion 10 exercise summaries and done set lines, never the not-done set (criterion 10)", () => {
    const [bench, running] = historyPushDay().session.exercises;

    expect(formatHistoryExerciseSummary(bench)).toBe(
      "2 sets done · planned 3 · rest 90s",
    );
    expect(formatHistorySetLines(bench.sets).map((line) => line.text)).toEqual([
      "Set 1: 12.5 kg x 8 reps",
      "Set 2: 15 kg x 1 rep",
    ]);
    expect(formatHistoryExerciseSummary(running)).toBe(
      "1 set done · planned 1 · rest 60s",
    );
    expect(
      formatHistorySetLines(running.sets).map((line) => line.text),
    ).toEqual(["Set 1: 30:00"]);
  });

  it("formats a 3900 s set as 1:05:00 (criterion 11)", () => {
    expect(formatHistorySetLines([durationSet(3900)])[0].text).toBe(
      "Set 1: 1:05:00",
    );
  });

  it("formats a 0 kg x 10 set as Set 1: 0 kg x 10 reps (criterion 11)", () => {
    expect(formatHistorySetLines([loadSet(0, 10)])[0].text).toBe(
      "Set 1: 0 kg x 10 reps",
    );
  });

  it("summarises an exercise with no done set as 0 sets done and lists no set (criterion 12)", () => {
    const [bench] = historyPushDay().session.exercises;
    const none = { ...bench, sets: [loadSet(10, 8, false)] };

    expect(formatHistoryExerciseSummary(none)).toBe(
      "0 sets done · planned 3 · rest 90s",
    );
    expect(formatHistorySetLines(none.sets)).toEqual([]);
  });

  it("shows four done sets against planned 3 as 4 sets done · planned 3 (criterion 13)", () => {
    const [bench] = historyPushDay().session.exercises;
    const four = { ...bench, sets: [1, 2, 3, 4].map(() => loadSet(10, 8)) };
    expect(formatHistoryExerciseSummary(four)).toMatch(
      /^4 sets done · planned 3 · /,
    );
  });

  it("shows Took 52:30 and · took 52:30 for 18:05:00 to 18:57:30 (criterion 26)", () => {
    const record = timed("2026-11-30T18:57:30.000Z", "finish");
    expect(formatHistoryDurationLine(record)).toBe("Took 52:30");
    const { session } = historyPushDay();
    expect(formatHistoryListSummary({ ...session, ...record })).toBe(
      "2 exercises · 3 sets done · took 52:30",
    );
  });

  it("shows Took 3:05:00 for a 3 h 5 min Finish (criterion 26)", () => {
    expect(
      formatHistoryDurationLine(timed("2026-11-30T21:10:00.000Z", "finish")),
    ).toBe("Took 3:05:00");
  });

  it("explains an expiry on the detail and adds no took to the list row (criterion 28)", () => {
    const record = timed("2026-11-30T23:00:00.000Z", "expiry");
    expect(formatHistoryDurationLine(record)).toBe(
      "Finished automatically, so no duration.",
    );
    const { session } = historyPushDay();
    expect(formatHistoryListSummary({ ...session, ...record })).toBe(
      "2 exercises · 3 sets done",
    );
  });

  it.each([
    ["finishedAt earlier than startedAt", "2026-11-30T18:04:59.000Z"],
    ["24 h 0 min 1 s", "2026-12-01T18:05:01.000Z"],
  ])(
    "shows no duration line and no took for %s (criterion 29)",
    (_label, finishedAt) => {
      const record = timed(finishedAt, "finish");
      expect(formatHistoryDurationLine(record)).toBeUndefined();
      const { session } = historyPushDay();
      expect(formatHistoryListSummary({ ...session, ...record })).not.toContain(
        "took",
      );
    },
  );

  it.each([
    ["exactly 24 h", "2026-12-01T18:05:00.000Z", "Took 24:00:00"],
    ["0 s", START, "Took 0:00"],
  ])("shows %s as %s (criterion 29)", (_label, finishedAt, line) => {
    expect(formatHistoryDurationLine(timed(finishedAt, "finish"))).toBe(line);
  });

  it.each([
    ["the same minute", START],
    ["52:30 later", "2026-11-30T18:57:30.000Z"],
    ["finished earlier", "2026-11-30T17:00:00.000Z"],
    ["two days later", "2026-12-02T18:05:00.000Z"],
  ])(
    "shows no duration line without finishedBy whatever its dates: %s (criterion 29)",
    (_label, finishedAt) => {
      expect(formatHistoryDurationLine(timed(finishedAt))).toBeUndefined();
    },
  );

  it("shows a duration across local midnight as measured (edge case: finished after midnight)", () => {
    expect(
      formatHistoryDurationLine({
        startedAt: localTime(2026, 10, 30, 23, 30).toISOString(),
        finishedAt: localTime(2026, 11, 1, 0, 45).toISOString(),
        finishedBy: "finish",
      }),
    ).toBe("Took 1:15:00");
  });

  it("lists all 20 done sets of one exercise, numbered in order (edge case: largest session)", () => {
    const sets = Array.from({ length: 20 }, (_, i) => loadSet(10, i + 1));
    const lines = formatHistorySetLines(sets).map((line) => line.text);
    expect(lines).toHaveLength(20);
    expect(lines[0]).toBe("Set 1: 10 kg x 1 rep");
    expect(lines[19]).toBe("Set 20: 10 kg x 20 reps");
  });
});
