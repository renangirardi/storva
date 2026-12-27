// A throwaway git repository with the real pre-commit hook installed, for the
// tests of `scripts/preCommit.mts`. It never touches this repository.
import { spawn } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SOURCE = fileURLToPath(new URL("..", import.meta.url));
const COPIED = [
  "scripts",
  ".husky/pre-commit",
  "package.json",
  "tsconfig.json",
  "eslint.config.mjs",
  ".prettierrc.json",
  ".prettierignore",
];

export interface Run {
  status: number | null;
  output: string;
}

/**
 * The environment without any `GIT_*` variable (`pre-push` runs the suite inside
 * a hook) and with a home of its own, so no user configuration applies.
 */
export function isolatedEnv(home: string): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const name of Object.keys(env)) {
    if (/^(GIT_|HUSKY)/i.test(name)) delete env[name];
  }
  const path = Object.keys(env).find((n) => n.toUpperCase() === "PATH");
  env[path ?? "PATH"] =
    `${dirname(process.execPath)}${delimiter}${env[path ?? "PATH"]}`;
  env.HOME = env.USERPROFILE = env.XDG_CONFIG_HOME = home;
  env.GIT_CONFIG_NOSYSTEM = "1";
  env.GIT_CONFIG_GLOBAL = join(home, "gitconfig");
  return env;
}

export function run(
  file: string,
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
): Promise<Run> {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { cwd, env });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("error", reject);
    child.on("close", (status) => resolve({ status, output }));
  });
}

export class HookRepo {
  private base = "";

  private constructor(
    private readonly home: string,
    readonly dir: string,
  ) {}

  /** `files` form the first commit, made without the hook. */
  static async create(files: Record<string, string>): Promise<HookRepo> {
    const home = realpathSync(mkdtempSync(join(tmpdir(), "hook-repo-")));
    const repo = new HookRepo(home, join(home, "repo"));
    await repo.install(files);
    return repo;
  }

  private async install(files: Record<string, string>): Promise<void> {
    writeFileSync(
      join(this.home, "gitconfig"),
      "[user]\n\tname = Test\n\temail = test@example.invalid\n" +
        "[core]\n\tautocrlf = false\n",
    );
    mkdirSync(this.dir);
    for (const path of COPIED) {
      cpSync(join(SOURCE, path), join(this.dir, path), { recursive: true });
    }
    this.linkModules();
    await this.git("init", "-q");
    const husky = await run(
      process.execPath,
      ["node_modules/husky/bin.js"],
      this.dir,
      isolatedEnv(this.home),
    );
    if (husky.status !== 0) throw new Error(husky.output);
    this.write(".gitignore", "/node_modules\n");
    for (const [path, text] of Object.entries(files)) this.write(path, text);
    await this.git("add", "-A");
    await this.git("commit", "-q", "--no-verify", "-m", "base");
    this.base = await this.git("rev-parse", "HEAD");
  }

  linkModules(): void {
    const target = realpathSync(join(SOURCE, "node_modules"));
    symlinkSync(target, join(this.dir, "node_modules"), "junction");
  }

  /** Removes the link only, never what it points to. */
  unlinkModules(): void {
    unlinkSync(join(this.dir, "node_modules"));
  }

  write(path: string, text: string): void {
    mkdirSync(dirname(join(this.dir, path)), { recursive: true });
    writeFileSync(join(this.dir, path), text);
  }

  async stage(files: Record<string, string>): Promise<void> {
    for (const [path, text] of Object.entries(files)) this.write(path, text);
    await this.git("add", "--", ...Object.keys(files));
  }

  /** Runs git and returns its output; throws when git fails. */
  async git(...args: string[]): Promise<string> {
    const result = await run("git", args, this.dir, isolatedEnv(this.home));
    if (result.status !== 0) {
      throw new Error(`git ${args.join(" ")}: ${result.output}`);
    }
    return result.output.trim();
  }

  /** `git commit` through the hook. `committed` says whether HEAD moved. */
  async commit(...args: string[]): Promise<Run & { committed: boolean }> {
    const before = await this.git("rev-parse", "HEAD");
    const result = await run(
      "git",
      ["commit", "-m", "change", ...args],
      this.dir,
      isolatedEnv(this.home),
    );
    const after = await this.git("rev-parse", "HEAD");
    return { ...result, committed: before !== after };
  }

  async reset(): Promise<void> {
    await this.git("reset", "-q", "--hard", this.base);
    await this.git("clean", "-q", "-f", "-d");
    await this.git("stash", "clear");
  }

  remove(): void {
    this.unlinkModules();
    rmSync(this.home, { recursive: true, force: true });
  }
}
