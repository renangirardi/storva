import { afterEach, describe, expect, it } from "vitest";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { testDatabaseFactory, seededGroupId } from "@/testing/exerciseFixtures";
import {
  finishedSession,
  PROGRESS_NOW,
  workedExample,
  type WorkedExample,
} from "@/testing/progressFixtures";
import {
  computeTrainingFrequency,
  formatFrequency,
  formatWeeklyAverage,
  notCountedMessage,
  unreadableMessage,
} from "./trainingFrequency";
import type { MuscleGroup } from "./muscleGroup";

const databases = testDatabaseFactory("storva-training-frequency-test");

afterEach(() => databases.dispose());

async function setup(): Promise<{
  db: StorvaDatabase;
  example: WorkedExample;
  groups: MuscleGroup[];
}> {
  const db = databases.open();
  const example = await workedExample(db);
  const groups = await db.muscleGroups.toArray();
  return { db, example, groups };
}

function run(
  example: WorkedExample,
  groups: MuscleGroup[],
  overrides: Partial<Parameters<typeof computeTrainingFrequency>[0]> = {},
) {
  return computeTrainingFrequency({
    now: PROGRESS_NOW,
    sessions: example.finished,
    exercises: [example.bench, example.pushUp, example.squat, example.plank],
    groups,
    ...overrides,
  });
}

const summary = (result: ReturnType<typeof run>) =>
  result.rows.map(({ group, count }) => [group.name, count]);

describe("computeTrainingFrequency (progress-dashboard criterion 1)", () => {
  it("returns the worked example's figures and rows", async () => {
    const { example, groups } = await setup();
    const result = run(example, groups);
    expect(result.overall).toBe(5);
    expect(summary(result)).toEqual([
      ["Peito", 3],
      ["Tríceps", 3],
      ["Glúteos", 2],
      ["Quadríceps", 2],
    ]);
    expect(result.notCounted).toBe(2);
    expect(result.groupsExist).toBe(true);
  });

  it("excludes a session that starts 1 ms after now", async () => {
    const { example, groups } = await setup();
    const future = finishedSession({
      startedAt: new Date(PROGRESS_NOW + 1).toISOString(),
      entries: [[example.bench, 1]],
    });
    expect(run(example, groups, { sessions: [future] }).overall).toBe(0);
  });

  it("moves history when an exercise is regrouped", async () => {
    const { db, example, groups } = await setup();
    const squat = {
      ...example.squat,
      muscleGroupIds: [await seededGroupId(db, "Costas")],
    };
    const result = run(example, groups, {
      exercises: [example.bench, example.pushUp, squat, example.plank],
    });
    expect(summary(result)).toEqual([
      ["Peito", 3],
      ["Tríceps", 3],
      ["Costas", 2],
    ]);
  });

  it("ignores a malformed muscleGroupIds", async () => {
    const { example, groups } = await setup();
    const pushUp = { ...example.pushUp, muscleGroupIds: "Peito" };
    const result = run(example, groups, {
      exercises: [example.bench, pushUp, example.squat, example.plank],
    });
    expect(summary(result)[0]).toEqual(["Peito", 3]);
    expect(result.notCounted).toBe(3);
  });

  it("orders equal names and counts by id", async () => {
    const { example, groups } = await setup();
    const base = groups[0];
    const twins = [
      { ...base, id: "00000000-0000-4000-8000-00000000000b", name: "Same" },
      { ...base, id: "00000000-0000-4000-8000-00000000000a", name: "Same" },
    ];
    const bench = { ...example.bench, muscleGroupIds: twins.map((g) => g.id) };
    const result = run(example, twins, { exercises: [bench] });
    expect(result.rows.map(({ group }) => group.id)).toEqual([
      twins[1].id,
      twins[0].id,
    ]);
  });

  it("has no rows with only the outside session, and says whether groups exist", async () => {
    const { example, groups } = await setup();
    const onlyF = run(example, groups, { sessions: [example.finished[5]] });
    expect(onlyF.rows).toEqual([]);
    expect(onlyF.groupsExist).toBe(true);
    expect(run(example, [], {}).groupsExist).toBe(false);
  });

  it("counts a session once per group even with two exercises in it", async () => {
    const { example, groups } = await setup();
    const result = run(example, groups, { sessions: [example.finished[2]] });
    expect(summary(result)).toEqual([
      ["Peito", 1],
      ["Tríceps", 1],
    ]);
    expect(result.notCounted).toBe(1);
  });
});

describe("weekly average and texts", () => {
  it.each([
    [0, "0.0"],
    [1, "0.3"],
    [2, "0.5"],
    [3, "0.8"],
    [5, "1.3"],
    [10, "2.5"],
    [57, "14.3"],
  ])("shows %i as %s", (count, text) => {
    expect(formatWeeklyAverage(count)).toBe(text);
  });

  it("builds the figures and note texts", () => {
    expect(formatFrequency(5)).toBe("5 in the last 4 weeks · 1.3 per week");
    expect(notCountedMessage(2)).toBe(
      "Exercises not counted toward any muscle group: 2 (no muscle groups, or deleted).",
    );
    expect(unreadableMessage(1)).toBe("Unreadable workout records skipped: 1.");
  });
});
