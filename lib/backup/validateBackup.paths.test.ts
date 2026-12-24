import { describe, expect, it } from "vitest";
import { backupFile } from "@/testing/backupFixtures";
import { validateBackup } from "./validateBackup";

function issuePaths(value: unknown): string[] {
  const result = validateBackup(value);
  return result.status === "valid" ? [] : result.issuePaths;
}

function bad(count: number) {
  return Array.from({ length: count }, () => ({}));
}

describe("validateBackup path limit (data-import scope item 3)", () => {
  it("keeps five paths per record list, so every damaged type stays named", () => {
    const file = backupFile();
    const data = { ...file.data, exercises: bad(1000), workouts: bad(1) };

    const paths = issuePaths({ ...file, data });

    const of = (store: string) =>
      paths.filter((path) => path.startsWith(`data.${store}.`));
    expect(of("exercises")).toHaveLength(5);
    expect(of("workouts").length).toBeGreaterThan(0);
    expect(paths.length).toBeLessThanOrEqual(10);
  });

  it("keeps at most five paths outside the record lists, so at most 25", () => {
    const data = {
      exercises: bad(20),
      workouts: bad(20),
      workoutSessions: bad(20),
      muscleGroups: bad(20),
    };

    const paths = issuePaths({
      format: "storva-export",
      schemaVersion: "x",
      exportedAt: 1,
      appVersion: 1,
      data,
    });

    expect(paths.filter((path) => !path.startsWith("data."))).toEqual([
      "schemaVersion",
      "exportedAt",
      "appVersion",
    ]);
    expect(paths).toHaveLength(23);
  });
});
