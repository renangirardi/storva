import { execFileSync } from "node:child_process";

export interface StagedFile {
  path: string;
  /** The staged blob. */
  blob: string;
  /** The working tree differs from what is staged. */
  partly: boolean;
}

// git names the index to read in the environment (`commit -a`, `commit <path>`),
// which the child processes inherit.
export function git(args: string[]): Buffer {
  return execFileSync("git", args, { maxBuffer: 256 * 1024 * 1024 });
}

export function readBlob(blob: string): Buffer {
  return git(["cat-file", "blob", blob]);
}

/** Added and changed regular files; deletions and old names are left out. */
export function listStagedFiles(): StagedFile[] {
  const unstaged = new Set(
    git(["diff", "--name-only", "--no-renames", "--no-relative", "-z"])
      .toString("utf8")
      .split("\0"),
  );
  const fields = git([
    "diff",
    "--cached",
    "--raw",
    "--no-abbrev",
    "--no-renames",
    "--no-relative",
    "-z",
  ])
    .toString("utf8")
    .split("\0");
  const files: StagedFile[] = [];
  // Pairs of ":<old mode> <new mode> <old sha> <new sha> <status>" and a path.
  for (let index = 0; index + 1 < fields.length; index += 2) {
    const [, mode, , blob] = fields[index].split(" ");
    const path = fields[index + 1];
    // Symlinks and submodules have nothing to lint; deletions have mode 0.
    if (!mode.startsWith("100")) continue;
    files.push({ path, blob, partly: unstaged.has(path) });
  }
  return files;
}
