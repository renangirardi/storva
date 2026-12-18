import { afterEach, describe, expect, it } from "vitest";
import {
  fixtureId,
  loadExercise,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import {
  loadExample,
  loadSession,
  type SetSpec,
} from "@/testing/loadIncreaseFixtures";
import { PROGRESS_NOW } from "@/testing/progressFixtures";
import {
  computeLoadIncrease,
  formatLoadIncrease,
  formatPercent,
} from "./loadIncrease";
import type { MuscleGroup } from "./muscleGroup";

const databases = testDatabaseFactory("storva-load-increase-test");

afterEach(() => databases.dispose());

function summary(rows: ReturnType<typeof computeLoadIncrease>["rows"]) {
  return rows.map((row) => [row.group.name, row.percent, row.exerciseCount]);
}

async function exampleInputs() {
  const db = databases.open();
  const groups = await db.muscleGroups.toArray();
  const example = await loadExample(db);
  const exercises = [
    example.bench,
    example.pushUp,
    example.squat,
    example.lateral,
    example.dips,
    example.curl,
    example.plank,
  ];
  return { groups, example, exercises };
}

describe("computeLoadIncrease (progress-load-increase criterion 1)", () => {
  it("returns the worked example's rows in order", async () => {
    const { groups, example, exercises } = await exampleInputs();
    const result = computeLoadIncrease({
      now: PROGRESS_NOW,
      sessions: example.finished,
      exercises,
      groups,
    });
    expect(result.groupsExist).toBe(true);
    expect(summary(result.rows)).toEqual([
      ["Ombros", 20, 1],
      ["Peito", 4, 2],
      ["Tríceps", 4, 1],
      ["Glúteos", -4, 1],
      ["Quadríceps", -4, 1],
    ]);
  });

  it("excludes S4 when it starts 1 ms after now", async () => {
    const { groups, example, exercises } = await exampleInputs();
    const s4 = {
      ...example.finished[4],
      startedAt: new Date(PROGRESS_NOW + 1).toISOString(),
    };
    const result = computeLoadIncrease({
      now: PROGRESS_NOW,
      sessions: [...example.finished.slice(0, 4), s4],
      exercises,
      groups,
    });
    expect(summary(result.rows)).toEqual([
      ["Ombros", 20, 1],
      ["Peito", 6, 1],
      ["Tríceps", 6, 1],
    ]);
  });

  it("follows the current groups of an exercise", async () => {
    const { groups, example, exercises } = await exampleInputs();
    const costas = groups.find(({ name }) => name === "Costas") as MuscleGroup;
    const moved = exercises.map((exercise) =>
      exercise.id === example.squat.id
        ? { ...exercise, muscleGroupIds: [costas.id] }
        : exercise,
    );
    const result = computeLoadIncrease({
      now: PROGRESS_NOW,
      sessions: example.finished,
      exercises: moved,
      groups,
    });
    expect(summary(result.rows)).toContainEqual(["Costas", -4, 1]);
    expect(result.rows.map(({ group }) => group.name)).not.toContain("Glúteos");
    expect(result.rows.map(({ group }) => group.name)).not.toContain(
      "Quadríceps",
    );
  });

  it("returns no rows and groupsExist false without groups", async () => {
    const { example, exercises } = await exampleInputs();
    expect(
      computeLoadIncrease({
        now: PROGRESS_NOW,
        sessions: example.finished,
        exercises,
        groups: [],
      }),
    ).toEqual({ groupsExist: false, rows: [] });
  });
});

const GROUP: MuscleGroup = {
  id: fixtureId(),
  name: "Peito",
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-01T10:00:00.000Z",
};

function percentFor(first: SetSpec, latest: SetSpec) {
  const exercise = loadExercise("Lift", { muscleGroupIds: [GROUP.id] });
  const { rows } = computeLoadIncrease({
    now: PROGRESS_NOW,
    sessions: [
      loadSession("2026-11-01T10:00:00.000Z", [[exercise, [first]]]),
      loadSession("2026-12-01T10:00:00.000Z", [[exercise, [latest]]]),
    ],
    exercises: [exercise],
    groups: [GROUP],
  });
  return rows[0]?.percent;
}

describe("computeLoadIncrease formula (criterion 2)", () => {
  it.each([
    [[40, 10], [45, 10], 13],
    [[40, 10], [35, 10], -13],
    [[250, 5], [249, 5], 0],
    [[40, 10], [0, 10], -100],
    [[0, 10], [5, 10], undefined],
    [[40, 8], [40, 10], 5],
    [[40, 1], [40, 2], 7],
    [[20, 10], [20, 100], 225],
    [[0.25, 1], [500, 100], 866567],
  ] as [SetSpec, SetSpec, number | undefined][])(
    "%j then %j gives %s",
    (first, latest, expected) => {
      const percent = percentFor(first, latest);
      expect(percent).toBe(expected);
      expect(Object.is(percent, -0)).toBe(false);
    },
  );

  it("averages two exercises at +10% and -10% to 0%", () => {
    const up = loadExercise("Up", { muscleGroupIds: [GROUP.id] });
    const down = loadExercise("Down", { muscleGroupIds: [GROUP.id] });
    const { rows } = computeLoadIncrease({
      now: PROGRESS_NOW,
      sessions: [
        loadSession("2026-11-01T10:00:00.000Z", [
          [up, [[100, 1]]],
          [down, [[100, 1]]],
        ]),
        loadSession("2026-12-01T10:00:00.000Z", [
          [up, [[110, 1]]],
          [down, [[90, 1]]],
        ]),
      ],
      exercises: [up, down],
      groups: [GROUP],
    });
    expect(summary(rows)).toEqual([["Peito", 0, 2]]);
    expect(Object.is(rows[0].percent, -0)).toBe(false);
  });

  it("rounds exact halves away from zero", () => {
    expect(percentFor([100, 1], [103.5, 1])).toBe(4);
    expect(percentFor([100, 1], [87.5, 1])).toBe(-13);
  });

  it("orders sessions with the same startedAt by id", () => {
    const exercise = loadExercise("Lift", { muscleGroupIds: [GROUP.id] });
    const at = "2026-12-01T10:00:00.000Z";
    const low = loadSession(
      at,
      [[exercise, [[100, 1]]]],
      "00000000-0000-4000-8000-000000000001",
    );
    const high = loadSession(
      at,
      [[exercise, [[150, 1]]]],
      "00000000-0000-4000-8000-000000000002",
    );
    const run = (sessions: (typeof low)[]) =>
      computeLoadIncrease({
        now: PROGRESS_NOW,
        sessions,
        exercises: [exercise],
        groups: [GROUP],
      }).rows[0].percent;
    expect(run([high, low])).toBe(50);
    expect(run([low, high])).toBe(50);
  });

  it("orders groups with the same name and percent by id", () => {
    const first = { ...GROUP, id: "00000000-0000-4000-8000-000000000001" };
    const second = { ...GROUP, id: "00000000-0000-4000-8000-000000000002" };
    const exercise = loadExercise("Lift", {
      muscleGroupIds: [second.id, first.id],
    });
    const { rows } = computeLoadIncrease({
      now: PROGRESS_NOW,
      sessions: [
        loadSession("2026-11-01T10:00:00.000Z", [[exercise, [[100, 1]]]]),
        loadSession("2026-12-01T10:00:00.000Z", [[exercise, [[110, 1]]]]),
      ],
      exercises: [exercise],
      groups: [second, first],
    });
    expect(rows.map(({ group }) => group.id)).toEqual([first.id, second.id]);
  });

  it("ignores sets not done", () => {
    const exercise = loadExercise("Lift", { muscleGroupIds: [GROUP.id] });
    const { rows } = computeLoadIncrease({
      now: PROGRESS_NOW,
      sessions: [
        loadSession("2026-11-01T10:00:00.000Z", [[exercise, [[100, 1]]]]),
        loadSession("2026-12-01T10:00:00.000Z", [
          [exercise, [[200, 1, false]]],
        ]),
      ],
      exercises: [exercise],
      groups: [GROUP],
    });
    expect(rows).toEqual([]);
  });

  it("formats percents and row lines", () => {
    expect(formatPercent(15)).toBe("+15%");
    expect(formatPercent(0)).toBe("0%");
    expect(formatPercent(-10)).toBe("-10%");
    expect(formatLoadIncrease(4, 1)).toBe(
      "+4% in the last 12 weeks · 1 exercise",
    );
    expect(formatLoadIncrease(4, 2)).toBe(
      "+4% in the last 12 weeks · 2 exercises",
    );
  });
});
