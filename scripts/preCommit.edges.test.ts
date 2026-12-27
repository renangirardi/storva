// @vitest-environment node
import { rmSync } from "node:fs";
import { join } from "node:path";

import { HookRepo } from "@/testing/hookRepo";
import {
  aliasing,
  BAD_FORMAT,
  CLEAN,
  suppressionsFor,
  THIS_ALIAS,
} from "@/testing/hookSources";

// Real commits start git, ESLint and Prettier: seconds each, more under load.
vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });

let repo: HookRepo;

beforeAll(async () => {
  repo = await HookRepo.create({
    "eslint-suppressions.json": suppressionsFor("suppressed.ts"),
    "suppressed.ts": aliasing("first"),
    "tracked.ts": CLEAN,
  });
});
beforeEach(() => repo.reset());
afterAll(() => repo?.remove());

async function refusal(...args: string[]): Promise<string> {
  const result = await repo.commit(...args);
  expect(result.committed, result.output).toBe(false);
  return result.output;
}

describe("the index git names", () => {
  it("checks what `commit -a` adds", async () => {
    repo.write("tracked.ts", BAD_FORMAT);
    expect(await refusal("-a")).toContain("not formatted: tracked.ts");
  });

  it("checks the file `commit <path>` names", async () => {
    repo.write("tracked.ts", BAD_FORMAT);
    expect(await refusal("tracked.ts")).toContain("not formatted: tracked.ts");
  });

  it("ignores a bad staged file that `commit <path>` leaves out", async () => {
    await repo.stage({ "bad.ts": BAD_FORMAT });
    repo.write("tracked.ts", "export const b = 2;\n");
    const result = await repo.commit("tracked.ts");
    expect(result.committed, result.output).toBe(true);
  });
});

describe("paths", () => {
  it("judges a file staged and then deleted from disk by its staged text", async () => {
    await repo.stage({ "gone.ts": BAD_FORMAT + aliasing("first") });
    rmSync(join(repo.dir, "gone.ts"));
    const output = await refusal();
    expect(output).toContain(THIS_ALIAS);
    expect(output).toContain("not formatted: gone.ts");
  });

  it("quotes a path with a space in the fix commands", async () => {
    await repo.stage({ "two words.ts": BAD_FORMAT });
    expect(await refusal()).toContain('npx prettier --write "two words.ts"');
  });

  // 91 long names are more than one group; the bad file is in the last one.
  it("fails when only the last of several path groups fails", async () => {
    const name = "a".repeat(100);
    const files = Object.fromEntries(
      Array.from({ length: 90 }, (_, i) => [`${name}${i + 10}.ts`, CLEAN]),
    );
    await repo.stage({ ...files, [`${name}zz.ts`]: BAD_FORMAT });
    const output = await refusal();
    expect(output).toContain(`not formatted: ${name}zz.ts`);
    expect(output).not.toContain(`${name}10.ts`);
  });
});

describe("suppressed errors", () => {
  it("refuses more errors than the file's entry covers", async () => {
    await repo.stage({ "suppressed.ts": aliasing("first", "second") });
    expect(await refusal()).toContain(THIS_ALIAS);
  });

  it("refuses more errors than covered in a partly staged file", async () => {
    await repo.stage({ "suppressed.ts": aliasing("first", "second") });
    repo.write("suppressed.ts", aliasing("first"));
    expect(await refusal()).toContain(THIS_ALIAS);
  });

  it("refuses fewer errors than the entry and says to prune it", async () => {
    await repo.stage({ "suppressed.ts": CLEAN });
    const output = await refusal();
    expect(output).toContain(`${THIS_ALIAS} is suppressed more often`);
    expect(output).toContain("npx eslint --prune-suppressions suppressed.ts");
    expect(output).toContain("git add suppressed.ts eslint-suppressions.json");
  });

  it("refuses fewer errors than the entry in a partly staged file", async () => {
    await repo.stage({ "suppressed.ts": CLEAN });
    repo.write("suppressed.ts", aliasing("first"));
    expect(await refusal()).toContain(`${THIS_ALIAS} is suppressed more often`);
  });

  // Known exception, current behaviour: the entry is keyed by the old path.
  it("refuses renaming a file that has a suppression entry", async () => {
    await repo.git("mv", "suppressed.ts", "moved.ts");
    const output = await refusal();
    expect(output).toContain("moved.ts");
    expect(output).toContain(THIS_ALIAS);
  });
});

describe("a tool that can't run", () => {
  it("blocks with the error when node_modules is missing", async () => {
    await repo.stage({ "clean.ts": CLEAN });
    repo.unlinkModules();
    try {
      expect(await refusal()).toContain("Cannot find module");
    } finally {
      repo.linkModules();
    }
  });

  it("blocks with the error when ESLint crashes", async () => {
    await repo.stage({ "clean.ts": CLEAN });
    repo.write("eslint.config.mjs", 'throw new Error("broken config");\n');
    expect(await refusal()).toContain("broken config");
  });

  it("blocks a syntax error in a partly staged .ts file", async () => {
    await repo.stage({ "broken.ts": "export const = ;\n" });
    repo.write("broken.ts", CLEAN);
    expect(await refusal()).toContain("Parsing error");
  });

  // Only Prettier reads this file; CI's `format:check` fails on it.
  it("blocks a syntax error in a partly staged file only Prettier reads", async () => {
    await repo.stage({ "broken.css": "a { color: \n" });
    repo.write("broken.css", "a {\n}\n");
    expect(await refusal()).toContain("broken.css");
  });
});
