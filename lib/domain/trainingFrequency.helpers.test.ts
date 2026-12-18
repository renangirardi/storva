import { describe, expect, it } from "vitest";
import { loadExercise, fixtureId } from "@/testing/exerciseFixtures";
import { loadSession } from "@/testing/loadIncreaseFixtures";
import { PROGRESS_NOW } from "@/testing/progressFixtures";
import { LOAD_WINDOW_MS } from "./loadIncrease";
import type { MuscleGroup } from "./muscleGroup";
import {
  compareGroupsByNameThenId,
  FREQUENCY_WINDOW_MS,
  isStartedWithin,
} from "./trainingFrequency";

const GROUP: MuscleGroup = {
  id: fixtureId(),
  name: "Peito",
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-01T10:00:00.000Z",
};
const START = PROGRESS_NOW - LOAD_WINDOW_MS;
const iso = (ms: number) => new Date(ms).toISOString();

describe("slice 1 helpers exported for this feature", () => {
  const session = loadSession(iso(START), [[loadExercise("Lift"), [[1, 1]]]]);
  it("isStartedWithin keeps both edges inclusive for any length", () => {
    const at = (ms: number) => ({ ...session, startedAt: iso(ms) });
    expect(isStartedWithin(at(START), PROGRESS_NOW, LOAD_WINDOW_MS)).toBe(true);
    expect(isStartedWithin(at(START - 1), PROGRESS_NOW, LOAD_WINDOW_MS)).toBe(
      false,
    );
    expect(isStartedWithin(at(PROGRESS_NOW), PROGRESS_NOW, 0)).toBe(true);
    expect(isStartedWithin(at(PROGRESS_NOW + 1), PROGRESS_NOW, 0)).toBe(false);
    expect(FREQUENCY_WINDOW_MS).toBe(28 * 24 * 60 * 60 * 1000);
  });

  it("compareGroupsByNameThenId orders by name, then id", () => {
    const a = { ...GROUP, id: "00000000-0000-4000-8000-000000000001" };
    const b = { ...GROUP, id: "00000000-0000-4000-8000-000000000002" };
    const z = { ...GROUP, name: "Zeta" };
    expect(compareGroupsByNameThenId(a, b)).toBeLessThan(0);
    expect(compareGroupsByNameThenId(b, a)).toBeGreaterThan(0);
    expect(compareGroupsByNameThenId(a, a)).toBe(0);
    expect(compareGroupsByNameThenId(a, z)).toBeLessThan(0);
  });
});
