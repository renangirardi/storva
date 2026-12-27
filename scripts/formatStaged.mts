import { readBlob } from "./listStagedFiles.mts";
import type { StagedFile } from "./listStagedFiles.mts";
import { runTool, splitIntoGroups } from "./runTool.mts";

const PRETTIER = "node_modules/prettier/bin/prettier.cjs";
// `--list-different` is `--check` printing bare file names.
const OPTIONS = ["--list-different", "--ignore-unknown"];

export interface FormatOutcome {
  ok: boolean;
  unformatted: string[];
  /** What the tool said besides that, such as a syntax error. */
  crash: string;
}

function formatTogether(paths: string[]): FormatOutcome {
  const run = runTool(PRETTIER, [...OPTIONS, "--", ...paths]);
  if (run.ok) return { ok: true, unformatted: [], crash: "" };
  const unformatted = run.stdout
    .split("\n")
    .filter(Boolean)
    .map((path) => path.replaceAll("\\", "/"));
  return { ok: false, unformatted, crash: run.stderr };
}

// On stdin Prettier names the file "(stdin)" and echoes an ignored one, so its
// output is not shown as it is.
function formatStagedText({ path, blob }: StagedFile): FormatOutcome {
  const args = [...OPTIONS, "--stdin-filepath", path];
  const run = runTool(PRETTIER, args, readBlob(blob));
  if (run.ok) return { ok: true, unformatted: [], crash: "" };
  const different = run.stdout.trim() === "(stdin)";
  return {
    ok: false,
    unformatted: different ? [path] : [],
    crash: different ? run.stderr : `${path}: ${run.stderr}`,
  };
}

export function formatStaged(files: readonly StagedFile[]): FormatOutcome {
  const whole = files.filter(({ partly }) => !partly).map((f) => f.path);
  const outcomes = [
    ...splitIntoGroups(whole).map(formatTogether),
    ...files.filter(({ partly }) => partly).map(formatStagedText),
  ];
  return {
    ok: outcomes.every(({ ok }) => ok),
    unformatted: outcomes.flatMap(({ unformatted }) => unformatted),
    crash: outcomes.map(({ crash }) => crash).join(""),
  };
}
