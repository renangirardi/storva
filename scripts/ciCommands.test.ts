// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ciCommands, readCliVersion } from "./ciCommands.mts";

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "ci-commands-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function lock(text: string) {
  writeFileSync(join(dir, ".guildhall-lock.json"), text);
}

describe("ciCommands", () => {
  it("lists the commands in the order the Brief gives", () => {
    expect(ciCommands("1.2.3").map(({ command }) => command)).toEqual([
      "npm run lint",
      "npm run lint:deps",
      "npx --yes github:renangirardi/guildhall#v1.2.3 check .",
      "npm run format:check",
      "npm run typecheck",
      "npm audit --audit-level=high",
      "npm run test:coverage",
      "npm run build",
    ]);
  });

  it("highlights the test counts and no other line", () => {
    const [{ highlight }] = ciCommands("1.2.3").filter((c) => c.highlight);
    const lines = [
      " Test Files  2 passed (2)",
      "      Tests  9 passed (9)",
      "Tests are running",
      "Lines : 99%",
    ];
    expect(lines.filter((line) => highlight!.test(line))).toEqual(
      lines.slice(0, 2),
    );
  });
});

describe("readCliVersion", () => {
  it("reads cliVersion from the lock", () => {
    lock('{ "cliVersion": "10.0.2" }');
    expect(readCliVersion(dir)).toBe("10.0.2");
  });

  it.each([
    ["is missing", "{}"],
    ["is empty", '{ "cliVersion": "" }'],
    ["is not a string", '{ "cliVersion": 1 }'],
    ["carries a shell command", '{ "cliVersion": "1.2.3; rm -rf ." }'],
  ])("throws when cliVersion %s", (_, text) => {
    lock(text);
    expect(() => readCliVersion(dir)).toThrow("no valid cliVersion");
  });
});
