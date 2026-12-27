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

// Anchored: the code frame of a syntax error quotes the file after `[error] >`.
const NO_PARSER = /^\[error\] No parser could be inferred/m;

// With `--check` or `--list-different`, Prettier exits 0 on a syntax error in
// stdin. So the text is formatted here and compared, decoded as Prettier reads
// it. An ignored file comes back unchanged.
function formatStagedText({ path, blob }: StagedFile): FormatOutcome {
  const input = readBlob(blob);
  const run = runTool(PRETTIER, ["--stdin-filepath", path], input);
  // Not `--ignore-unknown`: it prints nothing, like a text formatted to nothing.
  if (!run.ok && !NO_PARSER.test(run.stderr)) {
    return { ok: false, unformatted: [], crash: `${path}: ${run.stderr}` };
  }
  const ok = !run.ok || run.stdout === input.toString("utf8");
  return { ok, unformatted: ok ? [] : [path], crash: "" };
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
