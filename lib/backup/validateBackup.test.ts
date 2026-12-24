import { describe, expect, it } from "vitest";
import { backupData, backupFile } from "@/testing/backupFixtures";
import { validateBackup } from "./validateBackup";

type Json = Record<string, never>;

/** The criterion 1 file as parsed JSON, with `change` applied to it. */
function changed(change: (file: Json) => void): unknown {
  const file = JSON.parse(JSON.stringify(backupFile()));
  change(file);
  return file;
}

const data = (file: Json) => file.data as unknown as Record<string, Json[]>;

function set(target: object, fields: Record<string, unknown>): void {
  Object.assign(target, fields);
}

const STORES = [
  "exercises",
  "workouts",
  "workoutSessions",
  "muscleGroups",
] as const;

describe("validateBackup accepts (data-export criterion 2)", () => {
  it("accepts the file as exported and returns its typed content", () => {
    const file = backupFile(backupData());

    const result = validateBackup(JSON.parse(JSON.stringify(file)));

    expect(result).toEqual({ status: "valid", backup: file });
  });

  it("accepts four empty arrays", () => {
    const empty = {
      exercises: [],
      workouts: [],
      workoutSessions: [],
      muscleGroups: [],
    };

    expect(validateBackup(backupFile(empty)).status).toBe("valid");
  });

  it.each<[string, (file: Json) => void]>([
    [
      "a name used twice",
      (file) =>
        set(data(file).exercises[1], { name: data(file).exercises[0].name }),
    ],
    [
      "a link to a missing exercise",
      (file) => set(data(file), { exercises: [] }),
    ],
    [
      "an unknown extra field",
      (file) => {
        set(file, { extra: 1 });
        set(data(file).exercises[0], { extra: 1 });
      },
    ],
  ])("accepts %s", (_, change) => {
    expect(validateBackup(changed(change)).status).toBe("valid");
  });
});

describe("validateBackup refuses (data-export criterion 2)", () => {
  it.each([
    ["null", null],
    ["undefined", undefined],
    ["an array", []],
    ["a string", "x"],
    ["a number", 5],
    ["an empty object", {}],
    ["another format", { ...backupFile(), format: "other-export" }],
  ])("says %s is not a storva backup", (_, value) => {
    expect(validateBackup(value)).toEqual({
      status: "not-a-backup",
      issuePaths: ["format"],
    });
  });

  it.each([2, 99])("says schemaVersion %s is a newer version", (version) => {
    const file = { ...backupFile(), schemaVersion: version, data: "unknown" };

    expect(validateBackup(file)).toEqual({
      status: "newer-version",
      issuePaths: ["schemaVersion"],
    });
  });

  it.each([0, 1.5, "1", "2", undefined, null])(
    "says schemaVersion %j is damaged",
    (version) => {
      const file = { ...backupFile(), schemaVersion: version };

      expect(validateBackup(file)).toEqual({
        status: "damaged",
        issuePaths: ["schemaVersion"],
      });
    },
  );

  it.each<[string, string, (file: Json) => void]>([
    [
      "data.muscleGroups missing",
      "data.muscleGroups",
      (file) => {
        delete (data(file) as Record<string, unknown>).muscleGroups;
      },
    ],
    ["data null", "data", (file) => set(file, { data: null })],
    [
      "a null record",
      "data.exercises.0",
      (file) => {
        set(data(file), { exercises: [null, null] });
      },
    ],
    [
      "exportedAt with an offset",
      "exportedAt",
      (file) => set(file, { exportedAt: "2026-12-25T01:30:00.000+02:00" }),
    ],
    [
      "appVersion missing",
      "appVersion",
      (file) => {
        delete (file as Record<string, unknown>).appVersion;
      },
    ],
    [
      "a bad muscleGroupIds",
      "data.exercises.0.muscleGroupIds",
      (file) => set(data(file).exercises[0], { muscleGroupIds: "x" }),
    ],
    [
      "a bad archivedAt",
      "data.workouts.0.archivedAt",
      (file) => set(data(file).workouts[0], { archivedAt: "x" }),
    ],
    [
      "createdAt ending in +02:00",
      "data.exercises.0.createdAt",
      (file) =>
        set(data(file).exercises[0], {
          createdAt: "2026-01-01T10:00:00.000+02:00",
        }),
    ],
    [
      "an unknown session status",
      "data.workoutSessions.0.status",
      (file) => set(data(file).workoutSessions[0], { status: "paused" }),
    ],
    [
      "a nameless muscle group",
      "data.muscleGroups.0.name",
      (file) => set(data(file).muscleGroups[0], { name: "  " }),
    ],
  ])("says %s is damaged, naming the path", (_, path, change) => {
    const result = validateBackup(changed(change));

    expect(result.status).toBe("damaged");
    expect(result).toHaveProperty("issuePaths", expect.arrayContaining([path]));
  });

  it.each(STORES)("says the same id twice in %s is damaged", (store) => {
    const file = changed((value) => {
      const [first] = data(value)[store];
      set(data(value), { [store]: [first, first] });
    });

    expect(validateBackup(file)).toEqual({
      status: "damaged",
      issuePaths: [`data.${store}.1.id`],
    });
  });

  // Enough nested issues for Zod to overflow the stack while collecting them
  // (Warden finding 2); many invalid records do not reproduce it.
  const tooMany = () => Array(200_000).fill(1);

  it.each<[string, () => object]>([
    [
      "an exercise's muscleGroupIds",
      () => ({ exercises: [{ muscleGroupIds: tooMany() }] }),
    ],
    [
      "a finished session's exerciseIds",
      () => {
        const [finished] = backupData().workoutSessions;
        return {
          workoutSessions: [{ ...finished, exerciseIds: tooMany() }],
        };
      },
    ],
  ])(
    "says a file too deeply invalid to check is damaged, without paths: %s",
    (_, change) => {
      const file = backupFile();

      const result = validateBackup({
        ...file,
        data: { ...file.data, ...change() },
      });

      expect(result).toEqual({ status: "damaged", issuePaths: [] });
    },
  );

  it("reports schema paths only, never a stored value", () => {
    const file = changed((value) => {
      set(data(value).exercises[0], {
        name: "SECRET-NAME".repeat(9),
        muscleGroupIds: ["SECRET-ID"],
        createdAt: "SECRET-DATE",
      });
      set(value, { exportedAt: "SECRET-TIME" });
    });

    const result = validateBackup(file);

    expect(result.status).toBe("damaged");
    expect(JSON.stringify(result)).not.toContain("SECRET");
  });
});
