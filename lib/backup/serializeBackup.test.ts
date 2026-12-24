import { describe, expect, it } from "vitest";
import { backupData, backupFile, EXPORTED_AT } from "@/testing/backupFixtures";
import { BACKUP_FORMAT, BACKUP_SCHEMA_VERSION } from "./backupFormat";
import { serializeBackup } from "./serializeBackup";

const content = () => ({
  data: backupData(),
  exportedAt: EXPORTED_AT,
  appVersion: "0.1.0 (e2a96cc)",
});

describe("serializeBackup", () => {
  it("writes format v1 with exactly the envelope's fields", () => {
    const given = content();

    const result = serializeBackup(given);

    expect(result.ok).toBe(true);
    const parsed = JSON.parse((result as { text: string }).text);
    expect(parsed).toEqual(backupFile(given.data));
    expect([BACKUP_FORMAT, BACKUP_SCHEMA_VERSION]).toEqual([
      "storva-export",
      1,
    ]);
  });

  it.each([
    [
      "an exportedAt the format refuses",
      { exportedAt: "+010000-01-01T00:00:00.000Z" },
      ["exportedAt"],
    ],
    [
      "a record id used twice",
      {
        data: {
          ...backupData(),
          muscleGroups: Array(2).fill(backupData().muscleGroups[0]),
        },
      },
      ["data.muscleGroups.1.id"],
    ],
  ])("offers no text for %s", (_, change, issuePaths) => {
    expect(serializeBackup({ ...content(), ...change })).toEqual({
      ok: false,
      issuePaths,
    });
  });

  it("checks the text as read back, not the objects it was given", () => {
    const data = backupData();
    // Passes as an object, but JSON writes it as `null`.
    Object.assign(data.muscleGroups[0], { name: { toJSON: () => null } });

    expect(serializeBackup({ ...content(), data })).toEqual({
      ok: false,
      issuePaths: ["data.muscleGroups.0.name"],
    });
  });
});
