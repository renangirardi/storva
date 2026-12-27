// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { HookRepo } from "@/testing/hookRepo";
import { aliasing, BAD_FORMAT, CLEAN, THIS_ALIAS } from "@/testing/hookSources";

// Real commits start git, ESLint and Prettier: seconds each, more under load.
vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });

let repo: HookRepo;

beforeAll(async () => {
  repo = await HookRepo.create({ "part.ts": CLEAN });
});
beforeEach(() => repo.reset());
afterAll(() => repo?.remove());

/** Everything the hook must leave as it was. */
async function snapshot() {
  const files = readdirSync(repo.dir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map(({ name }) => [name, readFileSync(join(repo.dir, name), "utf8")]);
  return {
    files,
    index: await repo.git("ls-files", "--stage"),
    stash: await repo.git("stash", "list"),
  };
}

/** A stash entry, a partly staged file and an untracked one. */
async function dirtyTree(staged: string, unstaged: string) {
  repo.write("part.ts", "export const stashed = 1;\n");
  await repo.git("stash", "push", "-q");
  await repo.stage({ "part.ts": staged });
  repo.write("part.ts", unstaged);
  repo.write("untracked.ts", BAD_FORMAT);
}

describe("criterion 1: the hook blocks", () => {
  it("refuses a staged ESLint error and says how to fix it", async () => {
    await repo.stage({ "lint.ts": aliasing("first") });
    const result = await repo.commit();
    expect(result.committed).toBe(false);
    expect(result.status).not.toBe(0);
    expect(result.output).toContain(THIS_ALIAS);
    expect(result.output).toContain("npx eslint --fix lint.ts");
    expect(result.output).toContain("git add lint.ts");
    expect(result.output).toContain("ESLint can't fix every error");
    expect(result.output).not.toContain("npx prettier");
  });

  it("refuses a badly formatted staged file and says how to fix it", async () => {
    await repo.stage({ "format.ts": BAD_FORMAT });
    const result = await repo.commit();
    expect(result.committed).toBe(false);
    expect(result.output).toContain("not formatted: format.ts");
    expect(result.output).toContain("npx prettier --write format.ts");
    expect(result.output).toContain("git add format.ts");
    expect(result.output).not.toContain("npx eslint");
  });

  it("names both files in one attempt when each tool fails on one", async () => {
    await repo.stage({
      "lint.ts": aliasing("first"),
      "format.ts": BAD_FORMAT,
    });
    const result = await repo.commit();
    expect(result.committed).toBe(false);
    expect(result.output).toContain("npx eslint --fix lint.ts");
    expect(result.output).toContain("npx prettier --write format.ts");
    expect(result.output).toContain("git add lint.ts format.ts");
  });
});

describe("criterion 3: staged content, untouched tree", () => {
  it("refuses bad staged content under good unstaged content, changing nothing", async () => {
    await dirtyTree(BAD_FORMAT + aliasing("first"), CLEAN);
    const before = await snapshot();
    const result = await repo.commit();
    expect(result.committed).toBe(false);
    expect(result.output).toContain(THIS_ALIAS);
    expect(result.output).toContain("not formatted: part.ts");
    expect(await snapshot()).toEqual(before);
  });

  it("commits good staged content under bad unstaged content, changing nothing", async () => {
    const staged = "export const staged = 1;\n";
    await dirtyTree(staged, BAD_FORMAT + aliasing("first"));
    const before = await snapshot();
    const result = await repo.commit();
    expect(result.committed, result.output).toBe(true);
    expect(await repo.git("show", "HEAD:part.ts")).toBe(staged.trim());
    expect(await snapshot()).toEqual(before);
  });

  it("changes nothing when a fully staged file is refused", async () => {
    await repo.stage({ "format.ts": BAD_FORMAT });
    const before = await snapshot();
    expect((await repo.commit()).committed).toBe(false);
    expect(await snapshot()).toEqual(before);
  });

  it.each([
    ["badly formatted", "a{color:red}\n"],
    ["whitespace-only", "  \n\n"],
  ])("refuses a partly staged %s .css file", async (_, staged) => {
    await repo.stage({ "style.css": staged });
    repo.write("style.css", "a {\n  color: red;\n}\n");
    const result = await repo.commit();
    expect(result.committed, result.output).toBe(false);
    expect(result.output).toContain("not formatted: style.css");
  });
});
