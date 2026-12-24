import { describe, expect, it } from "vitest";
import { localTime } from "@/testing/sessionFixtures";
import { describeBackupDamage } from "./describeBackupDamage";
import type { LeftOutRecord, PreparedBackup } from "./prepareBackupData";

function prepared(change: Partial<PreparedBackup>): PreparedBackup {
  return {
    data: {
      exercises: [],
      workouts: [],
      workoutSessions: [],
      muscleGroups: [],
    },
    leftOut: [],
    withoutMuscleGroups: [],
    withoutArchivedAt: [],
    ...change,
  };
}

function left(
  store: LeftOutRecord["store"],
  name?: string,
  startedAt?: string,
): LeftOutRecord {
  return {
    store,
    key: "secret-key",
    issuePaths: ["secretPath"],
    logType: "exercise",
    name,
    startedAt,
  };
}

const at = (month: number, day: number) =>
  localTime(2026, month, day, 18, 5).toISOString();

describe("describeBackupDamage", () => {
  it("describes nothing when nothing is damaged", () => {
    expect(describeBackupDamage(prepared({}))).toEqual([]);
  });

  it("lists the types in the dialog's order, whatever order they come in", () => {
    const leftOut = [
      left("muscleGroups", "Chest"),
      left("workoutSessions", "Push day"),
      left("workouts", "Legs"),
      left("exercises", "Row"),
    ];

    expect(describeBackupDamage(prepared({ leftOut }))).toEqual([
      {
        heading: "Left out of the backup:",
        lines: [
          "Exercises (1): Row",
          "Workouts (1): Legs",
          "Training sessions (1): Push day",
          "Muscle groups (1): Chest",
        ],
      },
    ]);
  });

  it("sorts names A-Z and counts the unnamed ones last", () => {
    const leftOut = [
      left("exercises"),
      left("exercises", "squat"),
      left("exercises"),
      left("exercises", "Bench press"),
    ];

    const [section] = describeBackupDamage(prepared({ leftOut }));

    expect(section.lines).toEqual([
      "Exercises (4): Bench press, squat, 2 with no readable name",
    ]);
  });

  it("lists sessions newest first and undated ones after, with the readable part", () => {
    const leftOut = [
      left("workoutSessions", "Undated"),
      left("workoutSessions"),
      left("workoutSessions", "Oldest", at(9, 1)),
      left("workoutSessions", undefined, at(10, 30)),
      left("workoutSessions", "Newest", at(11, 2)),
    ];

    const [section] = describeBackupDamage(prepared({ leftOut }));

    expect(section.lines).toEqual([
      "Training sessions (5): Newest (2 Dec 2026, 18:05), " +
        "30 Nov 2026, 18:05, Oldest (1 Oct 2026, 18:05), Undated, " +
        "1 with no readable name",
    ]);
  });

  it("lists records backed up without the damaged part under their own heading", () => {
    const sections = describeBackupDamage(
      prepared({
        withoutMuscleGroups: ["Squat", "Bench press"],
        withoutArchivedAt: ["Leg day", "Arms"],
      }),
    );

    expect(sections).toEqual([
      {
        heading: "Backed up without the damaged part:",
        lines: [
          "Muscle groups of these exercises (2): Bench press, Squat",
          "Archived state of these workouts (2): Arms, Leg day. They come back as active.",
        ],
      },
    ]);
  });

  it("never shows a key or a schema path", () => {
    const leftOut = [left("exercises"), left("workoutSessions")];

    const text = JSON.stringify(describeBackupDamage(prepared({ leftOut })));

    expect(text).not.toContain("secret");
  });
});
