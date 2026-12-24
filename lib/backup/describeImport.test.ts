import { describe, expect, it } from "vitest";
import { backupData, backupFile } from "@/testing/backupFixtures";
import { localTime } from "@/testing/sessionFixtures";
import {
  describeImport,
  importedMessage,
  refusalMessage,
} from "./describeImport";

const DEVICE = {
  counts: {
    exercises: 3,
    workouts: 1,
    workoutSessions: 1,
    muscleGroups: 11,
  },
  workoutInProgress: false,
};
const EMPTY = {
  exercises: [],
  workouts: [],
  workoutSessions: [],
  muscleGroups: [],
};

describe("refusalMessage", () => {
  it("names damaged types in a fixed order", () => {
    const paths = ["data.workoutSessions.0.id", "data.exercises.0.name"];

    expect(refusalMessage("damaged", paths)).toBe(
      "This backup is damaged and can't be imported. Damaged: Exercises, " +
        "Training sessions. Your data hasn't changed.",
    );
  });

  it("names no type when no record list is damaged", () => {
    expect(refusalMessage("damaged", ["exportedAt"])).toBe(
      "This backup is damaged and can't be imported. " +
        "Your data hasn't changed.",
    );
  });
});

describe("describeImport", () => {
  // The fixture's workout in progress started on 2 Nov 2026.
  it("counts both sides and warns of an old workout in progress", () => {
    const summary = describeImport(
      backupFile(),
      DEVICE,
      localTime(2026, 11, 3),
    );

    expect(summary.counts[0]).toBe("Exercises: 3 now, 2 in the backup");
    expect(summary.warnings).toEqual([
      expect.stringContaining("from an earlier day"),
    ]);
  });

  it("warns of nothing on the day that workout started", () => {
    const now = localTime(2026, 11, 2);

    expect(describeImport(backupFile(), DEVICE, now).warnings).toEqual([]);
  });

  it("warns of an empty backup, then of the device's workout", () => {
    const device = { ...DEVICE, workoutInProgress: true };
    const file = backupFile(EMPTY);

    const { warnings } = describeImport(file, device, new Date());

    expect(warnings).toEqual([
      expect.stringContaining("no exercises, workouts"),
      expect.stringContaining("on this device will be lost"),
    ]);
  });

  it("states what was imported", () => {
    expect(importedMessage(backupData())).toBe(
      "Backup imported. Exercises: 2. Workouts: 2. Training sessions: 2. " +
        "Muscle groups: 1.",
    );
  });
});
