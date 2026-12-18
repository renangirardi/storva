import { describe, expect, it } from "vitest";
import {
  durationExercise,
  fixtureId,
  loadExercise,
} from "@/testing/exerciseFixtures";
import { loadSession } from "@/testing/loadIncreaseFixtures";
import { PROGRESS_NOW } from "@/testing/progressFixtures";
import { computeLoadIncrease, LOAD_WINDOW_MS } from "./loadIncrease";
import type { MuscleGroup } from "./muscleGroup";

const GROUP: MuscleGroup = {
  id: fixtureId(),
  name: "Peito",
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-01T10:00:00.000Z",
};
const START = PROGRESS_NOW - LOAD_WINDOW_MS;
const iso = (ms: number) => new Date(ms).toISOString();
const LATER = "2026-12-01T10:00:00.000Z";

function run(
  sessions: ReturnType<typeof loadSession>[],
  exercises = [loadExercise("Lift", { muscleGroupIds: [GROUP.id] })],
) {
  return computeLoadIncrease({
    now: PROGRESS_NOW,
    sessions,
    exercises,
    groups: [GROUP],
  }).rows.map((row) => [row.percent, row.exerciseCount]);
}

describe("load window edges (criterion 1, 12 weeks)", () => {
  const lift = loadExercise("Lift", { muscleGroupIds: [GROUP.id] });

  it("is 84 days of 24 h", () => {
    expect(LOAD_WINDOW_MS).toBe(7_257_600_000);
    expect(iso(START)).toBe("2026-09-25T10:00:00.000Z");
  });

  it("counts a first session exactly at the window start", () => {
    expect(
      run(
        [
          loadSession(iso(START), [[lift, [[100, 1]]]]),
          loadSession(LATER, [[lift, [[110, 1]]]]),
        ],
        [lift],
      ),
    ).toEqual([[10, 1]]);
  });

  it("ignores a session 1 ms before the window start", () => {
    expect(
      run(
        [
          loadSession(iso(START - 1), [[lift, [[100, 1]]]]),
          loadSession(LATER, [[lift, [[110, 1]]]]),
        ],
        [lift],
      ),
    ).toEqual([]);
  });

  it("counts a latest session exactly at now", () => {
    expect(
      run(
        [
          loadSession(LATER, [[lift, [[100, 1]]]]),
          loadSession(iso(PROGRESS_NOW), [[lift, [[120, 1]]]]),
        ],
        [lift],
      ),
    ).toEqual([[20, 1]]);
  });

  it("ignores a session 1 ms after now", () => {
    expect(
      run(
        [
          loadSession(LATER, [[lift, [[100, 1]]]]),
          loadSession(iso(PROGRESS_NOW + 1), [[lift, [[120, 1]]]]),
        ],
        [lift],
      ),
    ).toEqual([]);
  });
});

describe("load increase exclusions and picks (criterion 2 and Brief edge cases)", () => {
  const lift = loadExercise("Lift", { muscleGroupIds: [GROUP.id] });

  it("compares best e1RM, so a heavier set with fewer reps loses", () => {
    // 40x10 = 53.33 beats 42x5 = 49; 46x6 = 55.2 is +3.5% -> 4, not +15%.
    expect(
      run(
        [
          loadSession("2026-11-01T10:00:00.000Z", [
            [
              lift,
              [
                [40, 10],
                [42, 5],
              ],
            ],
          ]),
          loadSession(LATER, [[lift, [[46, 6]]]]),
        ],
        [lift],
      ),
    ).toEqual([[4, 1]]);
  });

  it("ignores the sessions between the first and the latest", () => {
    expect(
      run(
        [
          loadSession("2026-11-01T10:00:00.000Z", [[lift, [[100, 1]]]]),
          loadSession("2026-11-15T10:00:00.000Z", [[lift, [[300, 1]]]]),
          loadSession(LATER, [[lift, [[90, 1]]]]),
        ],
        [lift],
      ),
    ).toEqual([[-10, 1]]);
  });

  it("leaves out an exercise done once", () => {
    expect(run([loadSession(LATER, [[lift, [[100, 1]]]])], [lift])).toEqual([]);
  });

  it("leaves out an exercise whose only other session has no done set", () => {
    expect(
      run(
        [
          loadSession("2026-11-01T10:00:00.000Z", [[lift, [[100, 1, false]]]]),
          loadSession(LATER, [[lift, [[110, 1]]]]),
        ],
        [lift],
      ),
    ).toEqual([]);
  });

  it("leaves out a 0 kg first best set whatever the later reps", () => {
    expect(
      run(
        [
          loadSession("2026-11-01T10:00:00.000Z", [[lift, [[0, 100]]]]),
          loadSession(LATER, [[lift, [[50, 10]]]]),
        ],
        [lift],
      ),
    ).toEqual([]);
  });

  it("excludes duration entries", () => {
    const timed = durationExercise("Plank", {
      muscleGroupIds: [GROUP.id],
    });
    expect(
      run(
        [
          loadSession("2026-11-01T10:00:00.000Z", [[timed, [[60, 0]]]]),
          loadSession(LATER, [[timed, [[120, 0]]]]),
        ],
        [timed],
      ),
    ).toEqual([]);
  });

  it("uses only the load entries of an exercise whose kind changed", () => {
    const id = fixtureId();
    const asLoad = loadExercise("Mixed", { id, muscleGroupIds: [GROUP.id] });
    const asTime = durationExercise("Mixed", {
      id,
      muscleGroupIds: [GROUP.id],
    });
    expect(
      run(
        [
          loadSession("2026-10-01T10:00:00.000Z", [[asTime, [[600, 0]]]]),
          loadSession("2026-11-01T10:00:00.000Z", [[asLoad, [[100, 1]]]]),
          loadSession(LATER, [[asLoad, [[125, 1]]]]),
        ],
        [asLoad],
      ),
    ).toEqual([[25, 1]]);
  });

  it("rounds an exact half of a single exercise away from zero in both signs", () => {
    const pair = (latest: number) =>
      run(
        [
          loadSession("2026-11-01T10:00:00.000Z", [[lift, [[100, 1]]]]),
          loadSession(LATER, [[lift, [[latest, 1]]]]),
        ],
        [lift],
      );
    expect(pair(100.5)).toEqual([[1, 1]]);
    expect(pair(99.5)).toEqual([[-1, 1]]);
    expect(pair(100.25)).toEqual([[0, 1]]);
  });

  it("shows a small drop that rounds to zero as 0, never -0", () => {
    const [[percent]] = run(
      [
        loadSession("2026-11-01T10:00:00.000Z", [[lift, [[500, 1]]]]),
        loadSession(LATER, [[lift, [[499.75, 1]]]]),
      ],
      [lift],
    );
    expect(Object.is(percent, -0)).toBe(false);
    expect(percent).toBe(0);
  });

  it("averages unrounded changes of mixed signs and rounds once", () => {
    // A: 300 -> 301 (+0.333..%), B: 100 -> 99 (-1%): the mean is -0.333..%, which rounds to 0.
    const a = loadExercise("A", { muscleGroupIds: [GROUP.id] });
    const b = loadExercise("B", { muscleGroupIds: [GROUP.id] });
    const rows = run(
      [
        loadSession("2026-11-01T10:00:00.000Z", [
          [a, [[300, 1]]],
          [b, [[100, 1]]],
        ]),
        loadSession(LATER, [
          [a, [[301, 1]]],
          [b, [[99, 1]]],
        ]),
      ],
      [a, b],
    );
    expect(rows).toEqual([[0, 2]]);
  });

  it("does not round each exercise before averaging", () => {
    // A: +0.6% (rounds to 1) and B: +1.6% (rounds to 2) average 1.1 -> 1;
    // rounding each first would average 1.5 -> 2.
    const a = loadExercise("A", { muscleGroupIds: [GROUP.id] });
    const b = loadExercise("B", { muscleGroupIds: [GROUP.id] });
    expect(
      run(
        [
          loadSession("2026-11-01T10:00:00.000Z", [
            [a, [[500, 1]]],
            [b, [[500, 1]]],
          ]),
          loadSession(LATER, [
            [a, [[503, 1]]],
            [b, [[508, 1]]],
          ]),
        ],
        [a, b],
      ),
    ).toEqual([[1, 2]]);
  });

  it("counts an exercise in no group when it is deleted, ungrouped or malformed", () => {
    const ungrouped = loadExercise("Ungrouped");
    const dangling = loadExercise("Dangling", {
      muscleGroupIds: [fixtureId()],
    });
    const malformed = {
      ...loadExercise("Malformed"),
      muscleGroupIds: "nope",
    } as unknown as ReturnType<typeof loadExercise>;
    const deleted = loadExercise("Deleted");
    const entries = [ungrouped, dangling, malformed, deleted];
    const first = loadSession(
      "2026-11-01T10:00:00.000Z",
      entries.map((e) => [e, [[100, 1]]] as [typeof e, [[number, number]]]),
    );
    const last = loadSession(
      LATER,
      entries.map((e) => [e, [[200, 1]]] as [typeof e, [[number, number]]]),
    );
    expect(run([first, last], [ungrouped, dangling, malformed])).toEqual([]);
  });

  it("gives an exercise in two groups full weight in each", () => {
    const other: MuscleGroup = { ...GROUP, id: fixtureId(), name: "Tríceps" };
    const both = loadExercise("Bench", {
      muscleGroupIds: [GROUP.id, other.id],
    });
    const { rows } = computeLoadIncrease({
      now: PROGRESS_NOW,
      sessions: [
        loadSession("2026-11-01T10:00:00.000Z", [[both, [[100, 1]]]]),
        loadSession(LATER, [[both, [[110, 1]]]]),
      ],
      exercises: [both],
      groups: [GROUP, other],
    });
    expect(rows.map((r) => [r.group.name, r.percent, r.exerciseCount])).toEqual(
      [
        ["Peito", 10, 1],
        ["Tríceps", 10, 1],
      ],
    );
  });
});
