import { describe, expect, it } from "vitest";
import { fixtureId } from "@/testing/exerciseFixtures";
import {
  loadSet,
  pushDay,
  sessionOf,
  withEntry,
} from "@/testing/sessionFixtures";
import {
  applySessionEdit,
  canAddSet,
  canRemoveLastSet,
  type SessionEdit,
} from "./applySessionEdit";
import type { InProgressSession } from "./workoutSession";

function started(): InProgressSession {
  const { bench, running, workout } = pushDay();
  return sessionOf(workout, [bench, running]);
}

function apply(session: InProgressSession, edit: SessionEdit) {
  const next = applySessionEdit(session, edit, () => "new-set-id");
  if (!next) {
    throw new Error(`Expected ${edit.type} to apply`);
  }
  return next;
}

function bench(session: InProgressSession) {
  return session.exercises[0];
}

function markSets(
  session: InProgressSession,
  done: readonly boolean[],
): InProgressSession {
  return withEntry(session, 0, {
    sets: bench(session).sets.map((set, i) => ({ ...set, done: done[i] })),
  });
}

describe("applySessionEdit", () => {
  describe("field values (criterion 5)", () => {
    it("changes only the edited set's load", () => {
      const session = started();
      const set3 = bench(session).sets[2];

      const next = apply(session, {
        type: "load",
        exerciseId: bench(session).exerciseId,
        setId: set3.id,
        loadKg: 12,
      });

      expect(
        bench(next).sets.map((s) => s.kind === "load" && s.loadKg),
      ).toEqual([10, 10, 12]);
      expect(next.exercises[1]).toBe(session.exercises[1]);
    });

    it("changes only the edited set's reps", () => {
      const session = started();

      const next = apply(session, {
        type: "reps",
        exerciseId: bench(session).exerciseId,
        setId: bench(session).sets[1].id,
        reps: 8,
      });

      expect(bench(next).sets.map((s) => s.kind === "load" && s.reps)).toEqual([
        10, 8, 10,
      ]);
    });

    it("changes a duration set", () => {
      const session = started();
      const running = session.exercises[1];

      const next = apply(session, {
        type: "duration",
        exerciseId: running.exerciseId,
        setId: running.sets[1].id,
        durationSec: 1500,
      });

      expect(
        next.exercises[1].sets.map(
          (s) => s.kind === "duration" && s.durationSec,
        ),
      ).toEqual([1800, 1500]);
    });

    it("changes the exercise's rest", () => {
      const session = started();

      expect(
        bench(
          apply(session, {
            type: "rest",
            exerciseId: bench(session).exerciseId,
            restSec: 120,
          }),
        ).restSec,
      ).toBe(120);
    });

    it("does not change the session it was given", () => {
      const session = started();
      const copy = structuredClone(session);

      apply(session, {
        type: "rest",
        exerciseId: bench(session).exerciseId,
        restSec: 120,
      });

      expect(session).toEqual(copy);
    });
  });

  describe("done flags (criterion 7)", () => {
    it("marks the entry done once every set is done", () => {
      const session = markSets(started(), [true, true, false]);

      const next = apply(session, {
        type: "set-done",
        exerciseId: bench(session).exerciseId,
        setId: bench(session).sets[2].id,
        done: true,
      });

      expect(bench(next).done).toBe(true);
    });

    it("leaves the entry not done while a set is still open", () => {
      const session = started();

      const next = apply(session, {
        type: "set-done",
        exerciseId: bench(session).exerciseId,
        setId: bench(session).sets[0].id,
        done: true,
      });

      expect(bench(next).done).toBe(false);
      expect(bench(next).sets[0].done).toBe(true);
    });

    it("makes a done entry not done when a set is unchecked", () => {
      const session = withEntry(markSets(started(), [true, true, true]), 0, {
        done: true,
      });

      const next = apply(session, {
        type: "set-done",
        exerciseId: bench(session).exerciseId,
        setId: bench(session).sets[0].id,
        done: false,
      });

      expect(bench(next).done).toBe(false);
    });

    it("marks the entry done by hand without touching its sets", () => {
      const session = markSets(started(), [true, false, false]);

      const next = apply(session, {
        type: "exercise-done",
        exerciseId: bench(session).exerciseId,
        done: true,
      });

      expect(bench(next).done).toBe(true);
      expect(bench(next).sets.map((s) => s.done)).toEqual([true, false, false]);
    });

    it("keeps a hand-marked done entry done when another set is checked", () => {
      const session = withEntry(markSets(started(), [true, false, false]), 0, {
        done: true,
      });

      const next = apply(session, {
        type: "set-done",
        exerciseId: bench(session).exerciseId,
        setId: bench(session).sets[1].id,
        done: true,
      });

      expect(bench(next).done).toBe(true);
    });

    it("marks the entry not done by hand while all sets stay done (Edge cases)", () => {
      const session = withEntry(markSets(started(), [true, true, true]), 0, {
        done: true,
      });

      const next = apply(session, {
        type: "exercise-done",
        exerciseId: bench(session).exerciseId,
        done: false,
      });

      expect(bench(next).done).toBe(false);
      expect(bench(next).sets.every((s) => s.done)).toBe(true);
    });

    it("re-applies the auto rule on the next set change after a hand unmark", () => {
      const session = markSets(started(), [true, true, true]);

      const next = apply(session, {
        type: "set-done",
        exerciseId: bench(session).exerciseId,
        setId: bench(session).sets[0].id,
        done: true,
      });

      expect(bench(next).done).toBe(true);
    });
  });

  describe("adding and removing sets (criterion 8)", () => {
    it("appends a copy of the last set, not done, with a new id", () => {
      const session = withEntry(started(), 0, {
        sets: [loadSet(10, 10), loadSet(12, 8, true)],
      });

      const next = apply(session, {
        type: "add-set",
        exerciseId: bench(session).exerciseId,
      });

      expect(bench(next).sets[2]).toEqual({
        id: "new-set-id",
        kind: "load",
        loadKg: 12,
        reps: 8,
        done: false,
      });
    });

    it("copies the last set even when it is not done (Edge cases)", () => {
      const session = withEntry(started(), 0, {
        sets: [loadSet(20, 5, true), loadSet(15, 9, false)],
      });

      const next = apply(session, {
        type: "add-set",
        exerciseId: bench(session).exerciseId,
      });

      expect(bench(next).sets[2]).toMatchObject({ loadKg: 15, reps: 9 });
    });

    it("makes a done entry not done when a set is added", () => {
      const session = withEntry(markSets(started(), [true, true, true]), 0, {
        done: true,
      });

      const next = apply(session, {
        type: "add-set",
        exerciseId: bench(session).exerciseId,
      });

      expect(bench(next).done).toBe(false);
    });

    it("refuses a 21st set", () => {
      const sets = Array.from({ length: 20 }, () => loadSet(10, 10, false));
      const session = withEntry(started(), 0, { sets });

      expect(
        applySessionEdit(session, {
          type: "add-set",
          exerciseId: bench(session).exerciseId,
        }),
      ).toBeNull();
    });

    it("removes the last set even when it is done", () => {
      const session = withEntry(started(), 0, {
        sets: [loadSet(10, 10, false), loadSet(12, 8, true)],
      });

      const next = apply(session, {
        type: "remove-last-set",
        exerciseId: bench(session).exerciseId,
      });

      expect(bench(next).sets).toEqual([bench(session).sets[0]]);
    });

    it("makes the entry done when the only undone set is removed", () => {
      const session = markSets(started(), [true, true, false]);

      const next = apply(session, {
        type: "remove-last-set",
        exerciseId: bench(session).exerciseId,
      });

      expect(bench(next).done).toBe(true);
    });

    it("refuses to remove the only set", () => {
      const session = withEntry(started(), 0, { sets: [loadSet(10, 10)] });

      expect(
        applySessionEdit(session, {
          type: "remove-last-set",
          exerciseId: bench(session).exerciseId,
        }),
      ).toBeNull();
    });
  });

  describe("an edit that no longer applies", () => {
    it.each<[string, (s: InProgressSession) => SessionEdit]>([
      [
        "an unknown exercise",
        () => ({ type: "rest", exerciseId: fixtureId(), restSec: 60 }),
      ],
      [
        "a set removed in another window",
        (s) => ({
          type: "load",
          exerciseId: bench(s).exerciseId,
          setId: fixtureId(),
          loadKg: 12,
        }),
      ],
      [
        "a load value on a duration set",
        (s) => ({
          type: "load",
          exerciseId: s.exercises[1].exerciseId,
          setId: s.exercises[1].sets[0].id,
          loadKg: 12,
        }),
      ],
      [
        "reps on a duration set",
        (s) => ({
          type: "reps",
          exerciseId: s.exercises[1].exerciseId,
          setId: s.exercises[1].sets[0].id,
          reps: 5,
        }),
      ],
      [
        "a duration on a load set",
        (s) => ({
          type: "duration",
          exerciseId: bench(s).exerciseId,
          setId: bench(s).sets[0].id,
          durationSec: 60,
        }),
      ],
      [
        "done on an unknown set",
        (s) => ({
          type: "set-done",
          exerciseId: bench(s).exerciseId,
          setId: fixtureId(),
          done: true,
        }),
      ],
    ])("returns null for %s", (_label, edit) => {
      const session = started();

      expect(applySessionEdit(session, edit(session))).toBeNull();
    });
  });

  it("uses crypto.randomUUID for an added set when no id source is given", () => {
    const session = started();

    const next = applySessionEdit(session, {
      type: "add-set",
      exerciseId: bench(session).exerciseId,
    });

    expect(next && bench(next).sets[3].id).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("canAddSet and canRemoveLastSet", () => {
  const sets = (n: number) => ({
    sets: Array.from({ length: n }, () => loadSet(10, 10)),
  });

  it.each([
    [1, true, false],
    [2, true, true],
    [19, true, true],
    [20, false, true],
  ])("at %i sets: add %s, remove %s", (count, add, remove) => {
    expect([canAddSet(sets(count)), canRemoveLastSet(sets(count))]).toEqual([
      add,
      remove,
    ]);
  });
});
