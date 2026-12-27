import { spawnSync } from "node:child_process";

// Windows limits a command line to 32767 characters.
const MAX_ARGUMENT_CHARS = 8000;

export interface ToolRun {
  ok: boolean;
  stdout: string;
  stderr: string;
}

export function splitIntoGroups(
  paths: readonly string[],
  maxChars = MAX_ARGUMENT_CHARS,
): string[][] {
  const groups: string[][] = [];
  let size = 0;
  for (const path of paths) {
    // Room for the separating space and the quotes Windows may add.
    const length = path.length + 3;
    if (groups.length === 0 || size + length > maxChars) {
      groups.push([]);
      size = 0;
    }
    groups[groups.length - 1].push(path);
    size += length;
  }
  return groups;
}

/** Runs a tool's JavaScript entry with Node: no shell, no `.cmd` shim. */
export function runTool(
  entry: string,
  args: string[],
  input?: Buffer,
): ToolRun {
  // The output is parsed, so no colors, even if `CI` or `FORCE_COLOR` is set.
  const run = spawnSync(process.execPath, [entry, ...args], {
    env: { ...process.env, FORCE_COLOR: undefined, NO_COLOR: "1" },
    input,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  return {
    ok: run.status === 0,
    stdout: run.stdout ?? "",
    stderr: `${run.stderr ?? ""}${run.error ? `${run.error.message}\n` : ""}`,
  };
}
