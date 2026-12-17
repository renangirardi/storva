import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// rest-timer-beep, Scope item 6 / criterion 5: a beep is the only signal,
// so no source file calls the Vibration API.

const ROOT = join(__dirname, "..", "..");
const SOURCE_DIRS = ["app", "components", "hooks", "lib", "styles"];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((file) => /\.(ts|tsx)$/.test(file) && !/\.test\./.test(file));
}

describe("no vibration", () => {
  it("finds source files to check", () => {
    const files = SOURCE_DIRS.flatMap((dir) => sourceFiles(join(ROOT, dir)));
    expect(files.length).toBeGreaterThan(20);
  });

  it("has no reference to vibrate in any source file outside tests", () => {
    const offenders = SOURCE_DIRS.flatMap((dir) =>
      sourceFiles(join(ROOT, dir)),
    ).filter((file) => /vibrate/i.test(readFileSync(file, "utf8")));
    expect(offenders).toEqual([]);
  });
});
