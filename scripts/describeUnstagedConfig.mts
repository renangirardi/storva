import { git } from "./listStagedFiles.mts";

// What decides the result besides the files themselves.
const CONFIG_FILES = [
  "eslint-suppressions.json",
  "eslint.config.mjs",
  ".prettierrc.json",
  ".prettierignore",
];

/** Those with unstaged changes, or untracked. */
function listUnstagedConfig(): string[] {
  const entries = git([
    // Keeps `status` from rewriting the index.
    "--no-optional-locks",
    "status",
    "--porcelain",
    "--no-renames",
    "--untracked-files=all",
    "-z",
    "--",
    ...CONFIG_FILES,
  ])
    .toString("utf8")
    .split("\0");
  // "XY path": Y is the working tree against the index, "?" when untracked.
  return entries
    .filter((entry) => entry !== "" && entry[1] !== " ")
    .map((entry) => entry.slice(3));
}

/** A notice, not a failure; empty when the config is as staged. */
export function describeUnstagedConfig(): string {
  const files = listUnstagedConfig();
  if (files.length === 0) return "";
  return [
    "",
    `pre-commit: note: used for this check but not staged: ${files.join(", ")}`,
    "CI reads only what is committed, so its result may differ.",
    "",
  ].join("\n");
}
