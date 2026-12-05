import { describe, expect, it } from "vitest";
import type { SessionExercise } from "./workoutSession";
import { findCurrentExerciseIndex } from "./findCurrentExerciseIndex";

// session-current-exercise-focus, criterion 1: the rule.
type Entry = Pick<SessionExercise, "done" | "sets">;

function entry(done: boolean, setsDone: boolean[] = [false]): Entry {
  return {
    done,
    sets: setsDone.map((setDone, i) => ({
      id: `set-${i}`,
      kind: "load",
      loadKg: 10,
      reps: 10,
      done: setDone,
    })),
  };
}

describe("findCurrentExerciseIndex", () => {
  it("returns 0 when no entry is done", () => {
    expect(
      findCurrentExerciseIndex([entry(false), entry(false), entry(false)]),
    ).toBe(0);
  });

  it("returns the first not-done entry of a mixed session: [done, not done, done, not done] gives 1", () => {
    expect(
      findCurrentExerciseIndex([
        entry(true),
        entry(false),
        entry(true),
        entry(false),
      ]),
    ).toBe(1);
  });

  it("returns -1 when every entry is done", () => {
    expect(findCurrentExerciseIndex([entry(true), entry(true)])).toBe(-1);
  });

  it("returns -1 for an empty array", () => {
    expect(findCurrentExerciseIndex([])).toBe(-1);
  });

  it("counts an entry with every set done but done: false as not done", () => {
    expect(
      findCurrentExerciseIndex([entry(false, [true, true]), entry(false)]),
    ).toBe(0);
  });

  it("counts an entry with done: true and undone sets as done", () => {
    expect(
      findCurrentExerciseIndex([entry(true, [false, false]), entry(false)]),
    ).toBe(1);
  });

  it("returns 0 for a single not-done entry and -1 once it is done (one exercise)", () => {
    expect(findCurrentExerciseIndex([entry(false)])).toBe(0);
    expect(findCurrentExerciseIndex([entry(true)])).toBe(-1);
  });

  it("finds the last entry of a 30-exercise session when only it is not done", () => {
    const entries = Array.from({ length: 30 }, (_, i) => entry(i < 29));

    expect(findCurrentExerciseIndex(entries)).toBe(29);
  });

  it("does not change its input", () => {
    const entries = [entry(true, [true]), entry(false, [false, true])];
    const before = structuredClone(entries);

    findCurrentExerciseIndex(
      Object.freeze(entries.map((e) => Object.freeze(e))),
    );
    findCurrentExerciseIndex(entries);

    expect(entries).toEqual(before);
  });
});
