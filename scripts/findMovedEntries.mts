import { git } from "./listStagedFiles.mts";
import { readSuppressions } from "./lintStaged.mts";
import type { LintProblem } from "./lintStaged.mts";

/** A renamed file failing rules that its old path has suppressions for. */
export interface MovedEntry {
  from: string;
  rules: string[];
}

/** Old path by new path, for the staged renames git recognizes. */
function stagedRenames(): Map<string, string> {
  const fields = git([
    "diff",
    "--cached",
    "--name-status",
    "--find-renames",
    "--diff-filter=R",
    "--no-relative",
    "-z",
  ])
    .toString("utf8")
    .split("\0");
  const renames = new Map<string, string>();
  // Triples of a status, the old path and the new one.
  for (let index = 0; index + 2 < fields.length; index += 3) {
    renames.set(fields[index + 2], fields[index + 1]);
  }
  return renames;
}

/** By new path. ESLint keys its suppressions by path, so a rename loses them. */
export function findMovedEntries(
  problems: readonly LintProblem[],
): Map<string, MovedEntry> {
  const moved = new Map<string, MovedEntry>();
  if (problems.length === 0) return moved;
  const renames = stagedRenames();
  const suppressions = readSuppressions();
  for (const { path, errors } of problems) {
    const from = renames.get(path);
    if (from === undefined) continue;
    const entry = suppressions[from] ?? {};
    const failing = new Set(errors.map(({ ruleId }) => ruleId));
    const rules = Object.keys(entry).filter((rule) => failing.has(rule));
    if (rules.length > 0) moved.set(path, { from, rules });
  }
  return moved;
}
