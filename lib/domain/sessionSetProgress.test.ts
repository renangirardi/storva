import { describe, expect, it } from "vitest";
import {
  durationSet,
  loadSet,
  pushDay,
  sessionOf,
} from "@/testing/sessionFixtures";
import { sessionSetProgress } from "./sessionSetProgress";

// session-progress-bar criterion 1 and the Edge cases.
function pushDayEntries(benchDone: boolean[], runningDone = [false, false]) {
  const { bench, running, workout } = pushDay();
  const session = sessionOf(workout, [bench, running]);
  return session.exercises.map((entry, i) => ({
    ...entry,
    sets: entry.sets.map((set, n) => ({
      ...set,
      done: (i === 0 ? benchDone : runningDone)[n] ?? false,
    })),
  }));
}

describe("sessionSetProgress (session-progress-bar criterion 1)", () => {
  it("returns 0 of 5 for the fresh Push day entries", () => {
    expect(sessionSetProgress(pushDayEntries([false, false, false]))).toEqual({
      done: 0,
      total: 5,
    });
  });

  it("returns 2 of 5 with Bench press sets 1 and 3 done", () => {
    expect(sessionSetProgress(pushDayEntries([true, false, true]))).toEqual({
      done: 2,
      total: 5,
    });
  });

  it("returns 5 of 5 with every set done", () => {
    expect(
      sessionSetProgress(pushDayEntries([true, true, true], [true, true])),
    ).toEqual({ done: 5, total: 5 });
  });

  it("adds 0 to done for an entry marked done with no done sets, and its sets to total", () => {
    const entries = [
      { done: true, sets: [loadSet(10, 5, false), loadSet(10, 5, false)] },
      { done: false, sets: [durationSet(60, true)] },
    ];

    expect(sessionSetProgress(entries)).toEqual({ done: 1, total: 3 });
  });

  it("counts 600 of 600 for 30 entries of 20 done sets", () => {
    const entries = Array.from({ length: 30 }, () => ({
      sets: Array.from({ length: 20 }, () => loadSet(10, 5, true)),
    }));

    expect(sessionSetProgress(entries)).toEqual({ done: 600, total: 600 });
  });

  it("does not mutate its input", () => {
    const entries = pushDayEntries([true, false, true]);
    const copy = structuredClone(entries);

    sessionSetProgress(entries);

    expect(entries).toEqual(copy);
  });

  it("returns 0 of 0 for an empty list (no division, no NaN)", () => {
    expect(sessionSetProgress([])).toEqual({ done: 0, total: 0 });
  });

  it("returns 0 of 0 for entries with no sets", () => {
    expect(sessionSetProgress([{ sets: [] }])).toEqual({ done: 0, total: 0 });
  });

  it("returns 0 of 1 then 1 of 1 for the smallest session", () => {
    expect(sessionSetProgress([{ sets: [loadSet(5, 5, false)] }])).toEqual({
      done: 0,
      total: 1,
    });
    expect(sessionSetProgress([{ sets: [loadSet(5, 5, true)] }])).toEqual({
      done: 1,
      total: 1,
    });
  });
});
