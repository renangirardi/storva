import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { addRawExercises } from "@/testing/unreadableExerciseFixtures";
import { findMuscleGroupExerciseNames } from "./findMuscleGroupExerciseNames";

const databases = testDatabaseFactory("storva-group-exercise-names-test");
const GROUP = "group-1";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function namesOf(...records: object[]) {
  const db = databases.open();
  await addRawExercises(db, ...records);
  return findMuscleGroupExerciseNames(db, GROUP);
}

const linked = (name: string, damage: Record<string, unknown> = {}) => ({
  ...loadExercise(name, { muscleGroupIds: [GROUP] }),
  ...damage,
});

describe("findMuscleGroupExerciseNames beside unreadable exercises", () => {
  it("sorts every entry together by the text shown", async () => {
    const names = await namesOf(
      linked("Zercher squat"),
      linked("x", { name: {} }),
      linked("Curl", { measurement: null }),
      linked("Dips"),
    );

    expect(names).toEqual([
      "Curl (unreadable)",
      "Dips",
      "Unreadable exercise",
      "Zercher squat",
    ]);
  });

  it("repeats Unreadable exercise once per exercise without a usable name", async () => {
    const names = await namesOf(
      linked("a", { name: {} }),
      linked("b", { name: "" }),
    );

    expect(names).toEqual(["Unreadable exercise", "Unreadable exercise"]);
  });

  it("keeps a name with markup as typed", async () => {
    const names = await namesOf(linked("<b>Squat</b>", { measurement: null }));

    expect(names).toEqual(["<b>Squat</b> (unreadable)"]);
  });

  it("counts an exercise once when it repeats the group id", async () => {
    const names = await namesOf(
      linked("Dips", { muscleGroupIds: [GROUP, GROUP] }),
    );

    expect(names).toEqual(["Dips"]);
  });

  it("links nothing when a damaged name comes with ids that are not a list", async () => {
    const names = await namesOf(
      linked("x", { name: {}, muscleGroupIds: GROUP }),
    );

    expect(names).toEqual([]);
  });
});
