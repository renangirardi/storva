import { describe, expect, it } from "vitest";
import { finishedSession, PROGRESS_NOW } from "@/testing/progressFixtures";
import { loadExercise } from "@/testing/exerciseFixtures";
import type { MuscleGroup } from "./muscleGroup";
import {
  computeTrainingFrequency,
  FREQUENCY_WINDOW_MS,
  formatFrequency,
  formatWeeklyAverage,
} from "./trainingFrequency";

const ID = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const group = (n: number, name: string): MuscleGroup =>
  ({
    id: ID(n),
    name,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    seeded: false,
  }) as unknown as MuscleGroup;

const startedAt = (offset: number) =>
  new Date(PROGRESS_NOW + offset).toISOString();

function frequencyOf(offsets: number[]) {
  const bench = loadExercise("Bench", { muscleGroupIds: [ID(1)] });
  return computeTrainingFrequency({
    now: PROGRESS_NOW,
    sessions: offsets.map((offset) =>
      finishedSession({ startedAt: startedAt(offset), entries: [[bench, 1]] }),
    ),
    exercises: [bench],
    groups: [group(1, "Peito")],
  });
}

describe("trainingFrequency edge cases (progress-dashboard criterion 1)", () => {
  it("uses a window of exactly 28 x 24 h", () => {
    expect(FREQUENCY_WINDOW_MS).toBe(2_419_200_000);
  });

  it("counts a session starting exactly at the window start and now, not 1 ms outside", () => {
    expect(frequencyOf([-FREQUENCY_WINDOW_MS]).overall).toBe(1);
    expect(frequencyOf([-FREQUENCY_WINDOW_MS - 1]).overall).toBe(0);
    expect(frequencyOf([-FREQUENCY_WINDOW_MS + 1]).overall).toBe(1);
    expect(frequencyOf([0]).overall).toBe(1);
    expect(frequencyOf([1]).overall).toBe(0);
    expect(frequencyOf([-1]).overall).toBe(1);
  });

  it("dates a workout by startedAt, not finishedAt", () => {
    const bench = loadExercise("Bench", { muscleGroupIds: [ID(1)] });
    const expired = finishedSession({
      startedAt: startedAt(-FREQUENCY_WINDOW_MS - 1),
      finishedAt: startedAt(-1000),
      finishedBy: "expiry",
      entries: [[bench, 1]],
    });
    const result = computeTrainingFrequency({
      now: PROGRESS_NOW,
      sessions: [expired],
      exercises: [bench],
      groups: [group(1, "Peito")],
    });
    expect(result.overall).toBe(0);
  });

  it("returns nothing for no sessions", () => {
    const result = frequencyOf([]);
    expect(result).toMatchObject({ overall: 0, rows: [], notCounted: 0 });
  });

  it("orders equal counts A-Z ignoring case, and higher counts first", () => {
    const bench = loadExercise("Bench", {
      muscleGroupIds: [ID(1), ID(2), ID(3)],
    });
    const other = loadExercise("Other", { muscleGroupIds: [ID(3)] });
    const groups = [group(1, "costas"), group(2, "Braços"), group(3, "Zeta")];
    const result = computeTrainingFrequency({
      now: PROGRESS_NOW,
      sessions: [
        finishedSession({ startedAt: startedAt(-1), entries: [[bench, 1]] }),
        finishedSession({ startedAt: startedAt(-2), entries: [[other, 1]] }),
      ],
      exercises: [bench, other],
      groups,
    });
    expect(result.rows.map((r) => [r.group.name, r.count])).toEqual([
      ["Zeta", 2],
      ["Braços", 1],
      ["costas", 1],
    ]);
  });

  it("counts a group once per session across two exercises of that group", () => {
    const a = loadExercise("A", { muscleGroupIds: [ID(1)] });
    const b = loadExercise("B", { muscleGroupIds: [ID(1)] });
    const result = computeTrainingFrequency({
      now: PROGRESS_NOW,
      sessions: [
        finishedSession({
          startedAt: startedAt(-1),
          entries: [
            [a, 2],
            [b, 2],
          ],
        }),
      ],
      exercises: [a, b],
      groups: [group(1, "Peito")],
    });
    expect(result.rows[0].count).toBe(1);
  });

  it("counts an ungrouped exercise once as not counted across sessions, and overall", () => {
    const plank = loadExercise("Plank");
    const result = computeTrainingFrequency({
      now: PROGRESS_NOW,
      sessions: [
        finishedSession({ startedAt: startedAt(-1), entries: [[plank, 1]] }),
        finishedSession({ startedAt: startedAt(-2), entries: [[plank, 1]] }),
      ],
      exercises: [{ id: plank.id }],
      groups: [group(1, "Peito")],
    });
    expect(result).toMatchObject({ overall: 2, rows: [], notCounted: 1 });
    expect(result.groupsExist).toBe(true);
  });

  it("does not count an exercise with no done set as not counted", () => {
    const plank = loadExercise("Plank");
    const result = computeTrainingFrequency({
      now: PROGRESS_NOW,
      sessions: [
        finishedSession({ startedAt: startedAt(-1), entries: [[plank, 0]] }),
      ],
      exercises: [],
      groups: [],
    });
    expect(result).toMatchObject({ overall: 1, notCounted: 0 });
  });

  it("ignores group ids that match no group", () => {
    const bench = loadExercise("Bench", { muscleGroupIds: [ID(9)] });
    const result = computeTrainingFrequency({
      now: PROGRESS_NOW,
      sessions: [
        finishedSession({ startedAt: startedAt(-1), entries: [[bench, 1]] }),
      ],
      exercises: [bench],
      groups: [group(1, "Peito")],
    });
    expect(result.rows).toEqual([]);
    expect(result.notCounted).toBe(1);
  });

  it("keeps the text shape for large counts", () => {
    expect(formatFrequency(400)).toBe(
      "400 in the last 4 weeks · 100.0 per week",
    );
    expect(formatWeeklyAverage(399)).toBe("99.8");
    expect(formatWeeklyAverage(401)).toBe("100.3");
  });
});
