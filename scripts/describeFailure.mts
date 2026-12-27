import type { MovedEntry } from "./findMovedEntries.mts";
import type { FormatOutcome } from "./formatStaged.mts";
import type { LintOutcome, LintProblem } from "./lintStaged.mts";
import { quotePath } from "./quotePath.mts";

type Moved = ReadonlyMap<string, MovedEntry>;

function describeProblem({ path, errors, unused }: LintProblem): string[] {
  return [
    `  ${path}`,
    ...errors.map(
      ({ line, column, message, ruleId }) =>
        `    ${line}:${column}  ${message}  ${ruleId ?? ""}`,
    ),
    ...unused.map(
      (rule) => `    ${rule} is suppressed more often than it now occurs`,
    ),
  ];
}

function lintCommands(
  { path, errors, unused }: LintProblem,
  moved: Moved,
): string[] {
  const commands: string[] = [];
  const fixable = errors.some(({ fix }) => fix !== undefined);
  // After a rename `--fix` is left out unless it has something to correct.
  if (errors.length > 0 && (fixable || !moved.has(path))) {
    commands.push(`npx eslint --fix ${quotePath(path)}`);
  }
  if (unused.length > 0) {
    commands.push(`npx eslint --prune-suppressions ${quotePath(path)}`);
  }
  return commands;
}

/** What no command does: a moved entry, and errors without an automatic fix. */
function byHand(problems: readonly LintProblem[], moved: Moved): string[] {
  return problems.flatMap(({ path, errors }) => {
    const entry = moved.get(path);
    if (entry) {
      return [
        `${path} was renamed from ${entry.from}. The entry in ` +
          `eslint-suppressions.json (${entry.rules.join(", ")}) is tied to ` +
          "the old path.",
        "Split the file so that it passes, or ask the developer before " +
          "moving the entry (guilds/code-style/violation-baseline.md).",
      ];
    }
    if (errors.length === 0 || errors.some(({ fix }) => fix)) return [];
    return [`No automatic fix for the errors in ${path}: edit the file.`];
  });
}

function fixCommands(
  lint: LintOutcome,
  format: FormatOutcome,
  moved: Moved,
): string[] {
  const files = new Set<string>();
  for (const { path, unused } of lint.problems) {
    files.add(path);
    if (unused.length > 0) files.add("eslint-suppressions.json");
  }
  format.unformatted.forEach((path) => files.add(path));
  if (files.size === 0) return [];
  const commands = [
    ...lint.problems.flatMap((problem) => lintCommands(problem, moved)),
    ...format.unformatted.map(
      (path) => `npx prettier --write ${quotePath(path)}`,
    ),
    `git add ${[...files].map(quotePath).join(" ")}`,
  ];
  // Before the commands: a split or an edit comes ahead of `git add`.
  return [
    "",
    ...byHand(lint.problems, moved),
    "To fix:",
    ...commands.map((command) => `  ${command}`),
    "ESLint can't fix every error: correct the rest by hand.",
    "`git add` also stages any other change in those files.",
  ];
}

export function describeFailure(
  lint: LintOutcome,
  format: FormatOutcome,
  moved: Moved,
): string {
  const lines = ["", "pre-commit: commit blocked (staged content checked)."];
  if (!lint.ok) {
    lines.push("", "ESLint failed:");
    lines.push(...lint.problems.flatMap(describeProblem));
    if (lint.crash) lines.push(lint.crash.trimEnd());
  }
  if (!format.ok) {
    lines.push("", "Prettier failed:");
    lines.push(...format.unformatted.map((path) => `  not formatted: ${path}`));
    if (format.crash) lines.push(format.crash.trimEnd());
  }
  lines.push(...fixCommands(lint, format, moved));
  return `${lines.join("\n")}\n`;
}
