import { describe, expect, it } from "vitest";
import { durationSet, loadSet } from "@/testing/sessionFixtures";
import {
  computeUpdatedDefaults,
  type ExerciseDefaults,
} from "./computeUpdatedDefaults";
import { exerciseInputSchema } from "./exercise";
import type { SessionSet } from "./workoutSession";

/** Criterion 14's starting point: 20 kg x 10, rest 90. */
const LOAD_DEFAULTS: ExerciseDefaults = {
  measurement: { kind: "load", defaultLoadKg: 20, defaultReps: 10 },
  defaultRestSec: 90,
};

const DURATION_DEFAULTS: ExerciseDefaults = {
  measurement: { kind: "duration", defaultDurationSec: 1800 },
  defaultRestSec: 60,
};

function loadEntry(sets: SessionSet[], restSec = 90) {
  return { measurementKind: "load" as const, restSec, sets };
}

function durationEntry(sets: SessionSet[], restSec = 60) {
  return { measurementKind: "duration" as const, restSec, sets };
}

function updated(
  exercise: ExerciseDefaults,
  entry: ReturnType<typeof loadEntry> | ReturnType<typeof durationEntry>,
): ExerciseDefaults {
  const result = computeUpdatedDefaults(exercise, entry);
  if (result.status !== "updated") {
    throw new Error(`Expected new defaults, got ${result.status}`);
  }
  return result.defaults;
}

function loadDefaults(
  defaultLoadKg: number,
  defaultReps: number,
  defaultRestSec: number,
): ExerciseDefaults {
  return {
    measurement: { kind: "load", defaultLoadKg, defaultReps },
    defaultRestSec,
  };
}

describe("computeUpdatedDefaults", () => {
  describe("criterion 14: from 20 kg x 10, rest 90", () => {
    it.each<[string, SessionSet[], number, ExerciseDefaults]>([
      [
        "15 kg x 6, rest 60: lower load keeps load, reps and rest",
        [loadSet(15, 6)],
        60,
        loadDefaults(20, 10, 90),
      ],
      [
        "20 kg x 12 and 15 kg x 15, rest 90: equal load takes the higher reps",
        [loadSet(20, 12), loadSet(15, 15)],
        90,
        loadDefaults(20, 12, 90),
      ],
      [
        "20 kg x 8, rest 90: equal load never lowers the reps",
        [loadSet(20, 8)],
        90,
        loadDefaults(20, 10, 90),
      ],
      [
        "22.5 kg x 6 and 20 kg x 12, rest 120: higher load brings its own reps, even if lower",
        [loadSet(22.5, 6), loadSet(20, 12)],
        120,
        loadDefaults(22.5, 6, 90),
      ],
      [
        "22.5 kg x 6, 22.5 kg x 7 and 20 kg x 12, rest 90: a tie at the heaviest load takes its best reps",
        [loadSet(22.5, 6), loadSet(22.5, 7), loadSet(20, 12)],
        90,
        loadDefaults(22.5, 7, 90),
      ],
    ])("%s", (_label, sets, restSec, expected) => {
      expect(updated(LOAD_DEFAULTS, loadEntry(sets, restSec))).toEqual(
        expected,
      );
    });
  });

  describe("criterion 14: duration from 30:00", () => {
    it("keeps 30:00 when the longest done set is 28:00", () => {
      expect(
        updated(
          DURATION_DEFAULTS,
          durationEntry([durationSet(1500), durationSet(1680)]),
        ).measurement,
      ).toEqual({ kind: "duration", defaultDurationSec: 1800 });
    });

    it("takes 32:00 when a done set lasted 32:00", () => {
      expect(
        updated(
          DURATION_DEFAULTS,
          durationEntry([durationSet(1500), durationSet(1920)]),
        ).measurement,
      ).toEqual({ kind: "duration", defaultDurationSec: 1920 });
    });

    it("keeps the default when the longest done set equals it", () => {
      expect(
        updated(DURATION_DEFAULTS, durationEntry([durationSet(1800)]))
          .measurement,
      ).toEqual({ kind: "duration", defaultDurationSec: 1800 });
    });
  });

  describe("criterion 12: the Feature Brief's example finish", () => {
    it("gives Bench press 12 kg x 8 (the heaviest set's reps) and keeps rest 90", () => {
      expect(
        updated(
          loadDefaults(10, 10, 90),
          loadEntry([loadSet(10, 10), loadSet(10, 10), loadSet(12, 8)], 120),
        ),
      ).toEqual(loadDefaults(12, 8, 90));
    });
  });

  describe("criterion 15", () => {
    it("uses a single done set", () => {
      expect(updated(LOAD_DEFAULTS, loadEntry([loadSet(25, 5)]))).toEqual(
        loadDefaults(25, 5, 90),
      );
    });

    it("changes nothing, rest included, when no set is done", () => {
      expect(
        computeUpdatedDefaults(
          LOAD_DEFAULTS,
          loadEntry([loadSet(40, 20, false)], 300),
        ),
      ).toEqual({ status: "no-done-sets" });
    });

    it("ignores a heavier set that is not done (criterion 13)", () => {
      expect(
        updated(
          loadDefaults(10, 10, 90),
          loadEntry([loadSet(10, 10), loadSet(10, 10), loadSet(20, 12, false)]),
        ),
      ).toEqual(loadDefaults(10, 10, 90));
    });

    it("ignores a not-done set with more reps at the heaviest done load", () => {
      expect(
        updated(
          LOAD_DEFAULTS,
          loadEntry([loadSet(22.5, 6), loadSet(22.5, 15, false)]),
        ).measurement,
      ).toEqual({ kind: "load", defaultLoadKg: 22.5, defaultReps: 6 });
    });

    it("ignores a longer duration set that is not done", () => {
      expect(
        updated(
          DURATION_DEFAULTS,
          durationEntry([durationSet(1900), durationSet(3600, false)]),
        ).measurement,
      ).toEqual({ kind: "duration", defaultDurationSec: 1900 });
    });

    it("handles a bodyweight exercise at 0 kg by taking the higher reps", () => {
      expect(
        updated(
          loadDefaults(0, 8, 90),
          loadEntry([loadSet(0, 12), loadSet(0, 10)]),
        ),
      ).toEqual(loadDefaults(0, 12, 90));
    });

    it("moves a bodyweight exercise up when weight is added", () => {
      expect(
        updated(loadDefaults(0, 12, 90), loadEntry([loadSet(5, 6)]))
          .measurement,
      ).toEqual({ kind: "load", defaultLoadKg: 5, defaultReps: 6 });
    });

    it.each([
      ["higher", 180],
      ["lower", 30],
      ["zero", 0],
    ])(
      "keeps the exercise's rest when the entry's is %s than before",
      (_label, restSec) => {
        expect(
          updated(LOAD_DEFAULTS, loadEntry([loadSet(15, 6)], restSec))
            .defaultRestSec,
        ).toBe(90);
      },
    );

    it("keeps the exercise's rest for a duration entry too", () => {
      expect(
        updated(DURATION_DEFAULTS, durationEntry([durationSet(10)], 15))
          .defaultRestSec,
      ).toBe(60);
    });

    it.each<[string, ExerciseDefaults, ReturnType<typeof loadEntry>]>([
      [
        "a heavier load set",
        LOAD_DEFAULTS,
        loadEntry([loadSet(500, 100)], 1800),
      ],
      ["a lower load set", LOAD_DEFAULTS, loadEntry([loadSet(0, 1)], 0)],
      [
        "a 0.25-step load",
        LOAD_DEFAULTS,
        loadEntry([loadSet(20.25, 3), loadSet(20.25, 4)]),
      ],
    ])("returns defaults the exercise schema accepts for %s", (_l, ex, e) => {
      const defaults = updated(ex, e);

      expect(
        exerciseInputSchema.safeParse({ name: "Bench press", ...defaults })
          .success,
      ).toBe(true);
    });

    it("returns duration defaults the exercise schema accepts at 4:00:00", () => {
      const defaults = updated(
        DURATION_DEFAULTS,
        durationEntry([durationSet(14400)], 1800),
      );

      expect(
        exerciseInputSchema.safeParse({ name: "Running", ...defaults }).success,
      ).toBe(true);
    });
  });

  describe("kinds that no longer match (criterion 17)", () => {
    it("reports a load entry against a duration exercise as kind-changed", () => {
      expect(
        computeUpdatedDefaults(DURATION_DEFAULTS, loadEntry([loadSet(20, 5)])),
      ).toEqual({ status: "kind-changed" });
    });

    it("reports a duration entry against a load exercise as kind-changed", () => {
      expect(
        computeUpdatedDefaults(LOAD_DEFAULTS, durationEntry([durationSet(60)])),
      ).toEqual({ status: "kind-changed" });
    });
  });

  it("does not change its inputs", () => {
    const exercise = structuredClone(LOAD_DEFAULTS);
    const entry = loadEntry([loadSet(22.5, 6)], 120);
    const entryCopy = structuredClone(entry);

    computeUpdatedDefaults(exercise, entry);

    expect(exercise).toEqual(LOAD_DEFAULTS);
    expect(entry).toEqual(entryCopy);
  });
});
