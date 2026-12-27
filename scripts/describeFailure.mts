import type { FormatOutcome } from "./formatStaged.mts";
import type { LintOutcome, LintProblem } from "./lintStaged.mts";

// Double quotes work in both Git Bash and PowerShell.
function quote(path: string): string {
  return /^[\w./-]+$/.test(path) ? path : `"${path}"`;
}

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

function fixCommands(lint: LintOutcome, format: FormatOutcome): string[] {
  const commands: string[] = [];
  const files = new Set<string>();
  for (const { path, errors, unused } of lint.problems) {
    files.add(path);
    if (errors.length > 0) commands.push(`npx eslint --fix ${quote(path)}`);
    if (unused.length > 0) {
      commands.push(`npx eslint --prune-suppressions ${quote(path)}`);
      files.add("eslint-suppressions.json");
    }
  }
  for (const path of format.unformatted) {
    files.add(path);
    commands.push(`npx prettier --write ${quote(path)}`);
  }
  if (files.size === 0) return [];
  commands.push(`git add ${[...files].map(quote).join(" ")}`);
  return [
    "",
    "To fix:",
    ...commands.map((command) => `  ${command}`),
    "ESLint can't fix every error: correct the rest by hand.",
    "`git add` also stages any other change in those files.",
  ];
}

export function describeFailure(
  lint: LintOutcome,
  format: FormatOutcome,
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
  lines.push(...fixCommands(lint, format));
  return `${lines.join("\n")}\n`;
}
