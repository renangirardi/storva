import { existsSync, readFileSync } from "node:fs";
import { relative } from "node:path";

import {
  unsuppressedErrors,
  unusedSuppressions,
} from "./compareSuppressions.mts";
import type { LintMessage, Suppressions } from "./compareSuppressions.mts";
import { readBlob } from "./listStagedFiles.mts";
import type { StagedFile } from "./listStagedFiles.mts";
import { runTool, splitIntoGroups } from "./runTool.mts";

const ESLINT = "node_modules/eslint/bin/eslint.js";
const OPTIONS = ["--format", "json", "--no-warn-ignored"];
// The extensions the repo's ESLint configuration covers.
const LINTABLE = /\.[cm]?[jt]sx?$/;

export interface LintProblem {
  path: string;
  errors: LintMessage[];
  unused: string[];
}

interface LintResult {
  filePath: string;
  messages: LintMessage[];
  suppressedMessages?: LintMessage[];
}

export interface LintOutcome {
  ok: boolean;
  problems: LintProblem[];
  /** What the tool said when the problems don't explain a failure. */
  crash: string;
}

function parseResults(stdout: string): LintResult[] | null {
  try {
    return JSON.parse(stdout) as LintResult[];
  } catch {
    return null;
  }
}

export function readSuppressions(): Record<string, Suppressions> {
  const file = "eslint-suppressions.json";
  if (!existsSync(file)) return {};
  return JSON.parse(readFileSync(file, "utf8"));
}

// Fully staged files: ESLint reads them and applies the suppressions itself.
function lintTogether(paths: string[]): LintOutcome {
  const run = runTool(ESLINT, [...OPTIONS, "--", ...paths]);
  const results = parseResults(run.stdout);
  if (results === null) {
    return { ok: false, problems: [], crash: run.stderr || run.stdout };
  }
  if (run.ok) return { ok: true, problems: [], crash: "" };
  const suppressions = readSuppressions();
  const problems = results.map((result) => {
    const path = relative(process.cwd(), result.filePath).replaceAll("\\", "/");
    const all = [...result.messages, ...(result.suppressedMessages ?? [])];
    return {
      path,
      errors: result.messages.filter(({ severity }) => severity === 2),
      unused: unusedSuppressions(all, suppressions[path] ?? {}),
    };
  });
  const found = problems.filter((p) => p.errors.length + p.unused.length > 0);
  return {
    ok: false,
    problems: found,
    crash: found.length > 0 ? "" : run.stderr,
  };
}

// A partly staged file: ESLint gets the staged text, and on stdin it does not
// apply the suppressions, so they are applied here.
function lintStagedText({ path, blob }: StagedFile): LintOutcome {
  const args = [...OPTIONS, "--stdin", "--stdin-filename", path];
  const run = runTool(ESLINT, args, readBlob(blob));
  const results = parseResults(run.stdout);
  // Exit 1 is expected for suppressed errors; an ignored file has no result.
  if (results === null || (!run.ok && results.length === 0)) {
    return { ok: false, problems: [], crash: run.stderr || run.stdout };
  }
  if (results.length === 0) return { ok: true, problems: [], crash: "" };
  const entry = readSuppressions()[path] ?? {};
  const errors = unsuppressedErrors(results[0].messages, entry);
  const unused = unusedSuppressions(results[0].messages, entry);
  const ok = errors.length + unused.length === 0;
  return {
    ok,
    problems: ok ? [] : [{ path, errors, unused }],
    crash: "",
  };
}

export function lintStaged(files: readonly StagedFile[]): LintOutcome {
  const lintable = files.filter(({ path }) => LINTABLE.test(path));
  const whole = lintable.filter(({ partly }) => !partly).map((f) => f.path);
  const outcomes = [
    ...splitIntoGroups(whole).map(lintTogether),
    ...lintable.filter(({ partly }) => partly).map(lintStagedText),
  ];
  return {
    ok: outcomes.every(({ ok }) => ok),
    problems: outcomes.flatMap(({ problems }) => problems),
    crash: outcomes.map(({ crash }) => crash).join(""),
  };
}
