// @vitest-environment node
// Through real commits: the note depends on the index git names to the hook.
import { appendFileSync, rmSync } from "node:fs";
import { join } from "node:path";

import { HookRepo } from "@/testing/hookRepo";
import { BAD_FORMAT, CLEAN } from "@/testing/hookSources";

// Real commits start git, ESLint and Prettier: seconds each, more under load.
vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });

const NOTE = "pre-commit: note: used for this check but not staged: ";

let repo: HookRepo;

beforeAll(async () => {
  repo = await HookRepo.create({ "tracked.ts": CLEAN });
});
beforeEach(() => repo.reset());
afterAll(() => repo?.remove());

// A change that keeps the file formatted once staged.
const modify = (path: string) =>
  appendFileSync(
    join(repo.dir, path),
    path.endsWith(".mjs") ? "// edited\n" : "\n",
  );

async function commitNotes(...args: string[]) {
  await repo.stage({ "notes.md": "# Notes\n" });
  const result = await repo.commit(...args);
  expect(result.committed, result.output).toBe(true);
  expect(result.status).toBe(0);
  return result.output;
}

describe("note about config that is not staged", () => {
  it.each([
    ["a modified", "eslint.config.mjs", modify],
    ["a modified", ".prettierrc.json", modify],
    [
      "a deleted",
      ".prettierignore",
      (path: string) => rmSync(join(repo.dir, path)),
    ],
    [
      "an untracked",
      "eslint-suppressions.json",
      (path: string) => repo.write(path, "{}\n"),
    ],
  ])("names %s %s on a commit that passes", async (_, file, change) => {
    change(file);
    expect(await commitNotes()).toContain(`${NOTE}${file}\n`);
  });

  it("appears on a blocked commit, which stays blocked", async () => {
    modify("eslint.config.mjs");
    await repo.stage({ "bad.ts": BAD_FORMAT });
    const result = await repo.commit();
    expect(result.committed).toBe(false);
    expect(result.status).toBe(1);
    expect(result.output).toContain(`${NOTE}eslint.config.mjs\n`);
    expect(result.output).toContain("commit blocked");
  });

  it("appears when `commit <path>` leaves a staged config out", async () => {
    modify(".prettierrc.json");
    await repo.git("add", ".prettierrc.json");
    repo.write("tracked.ts", "export const b = 2;\n");
    const result = await repo.commit("tracked.ts");
    expect(result.committed, result.output).toBe(true);
    expect(result.output).toContain(`${NOTE}.prettierrc.json\n`);
  });

  it("is absent when the config change is fully staged", async () => {
    modify("eslint.config.mjs");
    await repo.git("add", "eslint.config.mjs");
    expect(await commitNotes()).not.toContain(NOTE);
  });

  it("is absent from an --allow-empty commit, which checks nothing", async () => {
    modify("eslint.config.mjs");
    const result = await repo.commit("--allow-empty");
    expect(result.committed, result.output).toBe(true);
    expect(result.output).not.toContain(NOTE);
  });
});
