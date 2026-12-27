// @vitest-environment node
import { HookRepo } from "@/testing/hookRepo";
import {
  aliasing,
  BAD_FORMAT,
  CLEAN,
  suppressionsFor,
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

async function expectCommit(...args: string[]) {
  const result = await repo.commit(...args);
  expect(result.committed, result.output).toBe(true);
  expect(result.status).toBe(0);
}

describe("criterion 2: the hook lets through", () => {
  // Also shows an empty list never reaches ESLint, which would then find the
  // unstaged errors, and that the hook is installed in this repository.
  it("commits only .md files despite errors in unstaged files", async () => {
    repo.write("tracked.ts", aliasing("tracked"));
    repo.write("untracked.ts", BAD_FORMAT);
    await repo.stage({ "notes.md": "#  Notes\n" });
    await expectCommit();

    await repo.git("add", "untracked.ts");
    expect((await repo.commit()).committed).toBe(false);
  });

  it("commits a clean file despite errors in unstaged files", async () => {
    repo.write("tracked.ts", aliasing("tracked"));
    repo.write("untracked.ts", BAD_FORMAT);
    await repo.stage({ "clean.ts": CLEAN });
    await expectCommit();
  });

  it("commits only deletions", async () => {
    await repo.git("rm", "-q", "tracked.ts");
    await expectCommit();
  });

  it("commits a rename without edits", async () => {
    await repo.git("mv", "tracked.ts", "renamed.ts");
    await expectCommit();
  });

  it("commits only files that Prettier or ESLint ignores", async () => {
    await repo.stage({
      ".quest-progress.json": '{"a":1,\n\n\n"b":2}',
      "public/sw.js": "var a   =  this\n",
    });
    await expectCommit();
  });

  it("commits a partly staged file that both tools ignore", async () => {
    await repo.stage({ "public/sw.js": "var a   =  this\n" });
    repo.write("public/sw.js", "var b   =  this\n");
    await expectCommit();
  });

  it("commits clean files with spaces, non-ASCII and shell characters", async () => {
    await repo.stage({
      "app/[id]/ação nova.ts": CLEAN,
      "a & (b); $c.ts": CLEAN,
    });
    await expectCommit();
  });

  it("commits with --allow-empty", async () => {
    await expectCommit("--allow-empty");
  });

  it("commits a file whose only errors are suppressed", async () => {
    await repo.stage({ "suppressed.ts": aliasing("renamed") });
    await expectCommit();
  });

  it("commits a partly staged file whose only errors are suppressed", async () => {
    await repo.stage({ "suppressed.ts": aliasing("staged") });
    repo.write("suppressed.ts", aliasing("unstaged", "another"));
    await expectCommit();
  });

  it("commits a file with ESLint warnings only", async () => {
    await repo.stage({ "warning.ts": "const unused = 1;\nexport {};\n" });
    await expectCommit();
  });

  async function expectPartlyStagedCommit(
    path: string,
    staged: string,
    unstaged: string,
  ) {
    await repo.stage({ [path]: staged });
    repo.write(path, unstaged);
    await expectCommit();
  }

  it("commits a partly staged binary file of a type Prettier can't read", async () => {
    await expectPartlyStagedCommit("data.bin", "\0\u0001  a", "\0\u0002");
  });

  // `CI` and `FORCE_COLOR` make Prettier color the message the hook reads.
  it("commits that binary file when the environment asks for colors", async () => {
    vi.stubEnv("FORCE_COLOR", "1");
    try {
      await expectPartlyStagedCommit("data.bin", "\0\u0001  a", "\0\u0002");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("commits a partly staged, well formatted .css file", async () => {
    await expectPartlyStagedCommit(
      "good.css",
      "a {\n  color: red;\n}\n",
      "a{color:red}\n",
    );
  });

  it("commits a partly staged empty file", async () => {
    await expectPartlyStagedCommit("empty.css", "", "a{color:red}\n");
  });

  it("commits a partly staged file that only Prettier ignores", async () => {
    await expectPartlyStagedCommit("guilds/sample.ts", BAD_FORMAT, CLEAN);
  });
});
