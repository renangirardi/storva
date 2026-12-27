import { spawnSync } from "node:child_process";
import { closeSync, openSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { stripVTControlCharacters } from "node:util";

import { NOT_RUN } from "./ciCommands.mts";
import type { CiCommand } from "./ciCommands.mts";

export interface CheckOptions {
  cwd: string;
  /** An existing directory outside the repository. */
  logDir: string;
  write: (text: string) => void;
}

export interface CheckResult {
  command: string;
  /** The exit code, or why there is none. */
  status: number | string;
  logFile: string;
}

function logName(command: string, index: number): string {
  const slug = command.replace(/[^a-z0-9]+/gi, "-").slice(0, 40);
  return `${index + 1}-${slug}.log`;
}

function runCheck(
  { command, highlight }: CiCommand,
  logFile: string,
  { cwd, write }: CheckOptions,
): CheckResult {
  write(`\n==> ${command}\n    log: ${logFile}\n`);
  const log = openSync(logFile, "w");
  const run = spawnSync(command, {
    cwd,
    shell: true,
    stdio: ["ignore", log, log],
  });
  closeSync(log);
  const status = run.status ?? run.signal ?? String(run.error);
  const output = readFileSync(logFile, "utf8");
  if (status !== 0) write(`${output}\n`);
  if (highlight) {
    const lines = stripVTControlCharacters(output)
      .split("\n")
      .filter((line) => highlight.test(line));
    write(`${lines.join("\n") || "    no test counts in the output"}\n`);
  }
  write(`    exit ${status}\n`);
  return { command, status, logFile };
}

/** Runs every command, also after a failure, and summarizes them all. */
export function runChecks(
  commands: readonly CiCommand[],
  options: CheckOptions,
): { results: CheckResult[]; exitCode: number } {
  const results = commands.map((check, index) =>
    runCheck(
      check,
      join(options.logDir, logName(check.command, index)),
      options,
    ),
  );
  const summary = [
    "",
    "check:ci results (exit status, command):",
    ...results.map(({ status, command }) => `  ${status}  ${command}`),
    `Logs: ${options.logDir}`,
    "CI also blocks on these, which were NOT run here:",
    ...NOT_RUN.map(({ what }) => `  - ${what}`),
  ];
  options.write(`${summary.join("\n")}\n`);
  const passed = results.every(({ status }) => status === 0);
  return { results, exitCode: passed ? 0 : 1 };
}
