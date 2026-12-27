// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runChecks } from "./runChecks.mts";
import { NOT_RUN } from "./ciCommands.mts";
import type { CiCommand } from "./ciCommands.mts";

// Each command is a shell and a Node process: slow under a loaded suite.
vi.setConfig({ testTimeout: 30_000 });

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "check-ci-test-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

// A stand-in command; the script must work in both `sh` and `cmd`.
function node(script: string): string {
  return `"${process.execPath}" -e "${script}"`;
}

const passing = node("console.log('quiet-' + 'output')");
const failing = node("console.error('loud-' + 'failure'); process.exit(3)");
const later = node("console.log('later')");

function check(commands: CiCommand[]) {
  let output = "";
  const outcome = runChecks(commands, {
    cwd: dir,
    logDir: dir,
    write: (text) => (output += text),
  });
  return { ...outcome, output };
}

describe("criterion 5: check:ci", () => {
  it("runs the commands after a failing one, lists every status and exits 1", () => {
    const commands = [passing, failing, later].map((command) => ({ command }));
    const { results, exitCode, output } = check(commands);
    expect(results.map(({ status }) => status)).toEqual([0, 3, 0]);
    expect(exitCode).toBe(1);
    expect(output).toContain(
      "check:ci results (exit status, command):\n" +
        `  0  ${passing}\n  3  ${failing}\n  0  ${later}\n`,
    );
  });

  it("exits 0 when every command does", () => {
    expect(check([{ command: passing }, { command: later }]).exitCode).toBe(0);
  });

  it("shows a failed command's output and only logs a passing one's", () => {
    const { results, output } = check([
      { command: passing },
      { command: failing },
    ]);
    expect(output).toContain("loud-failure");
    expect(output).not.toContain("quiet-output");
    expect(readFileSync(results[0].logFile, "utf8")).toContain("quiet-output");
    expect(output).toContain(`log: ${results[0].logFile}`);
  });

  it("shows the highlighted lines of a passing command", () => {
    const command = node("console.log('noise'); console.log(' Tests  4')");
    const { output } = check([{ command, highlight: /^\s*Tests\s+\d/ }]);
    expect(output).toContain("\n Tests  4\n");
    expect(output).not.toContain("\nnoise");
  });

  it("says so when a highlighted command prints no counts", () => {
    const { output } = check([{ command: passing, highlight: /^Tests/ }]);
    expect(output).toContain("no test counts in the output");
  });

  it("counts a command that does not exist as failed", () => {
    const { results, exitCode } = check([{ command: "no-such-command-here" }]);
    expect(results[0].status).not.toBe(0);
    expect(exitCode).toBe(1);
  });

  it("ends by naming what CI blocks on and was not run", () => {
    const { output } = check([{ command: passing }]);
    const notRun = NOT_RUN.map(({ what }) => `  - ${what}\n`).join("");
    expect(
      output.endsWith(
        `CI also blocks on these, which were NOT run here:\n${notRun}`,
      ),
    ).toBe(true);
  });
});
