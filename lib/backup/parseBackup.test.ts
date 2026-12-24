import { describe, expect, it } from "vitest";
import { backupFile } from "@/testing/backupFixtures";
import { isTooBig, parseBackup } from "./parseBackup";

describe("parseBackup", () => {
  it.each(["", "not json", JSON.stringify(backupFile()).slice(0, 200)])(
    "says text that is not JSON is not JSON",
    (text) => {
      expect(parseBackup(text)).toEqual({
        status: "not-json",
        issuePaths: [],
      });
    },
  );

  it("validates parsed JSON", () => {
    expect(parseBackup(JSON.stringify(backupFile())).status).toBe("valid");
    expect(parseBackup("{}").status).toBe("not-a-backup");
  });

  it("refuses only files over 50 MB", () => {
    expect(isTooBig(52_428_800)).toBe(false);
    expect(isTooBig(52_428_801)).toBe(true);
  });
});
