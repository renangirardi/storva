// @vitest-environment node
// Through real commits: it reads the staged renames git recognizes.
import { HookRepo } from "@/testing/hookRepo";
import { aliasing, suppressionsFor, THIS_ALIAS } from "@/testing/hookSources";

// Real commits start git, ESLint and Prettier: seconds each, more under load.
vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });

// Enough unchanged lines for git to still see a rename after an edit.
const PADDING = Array.from(
  { length: 12 },
  (_, i) => `export const value${i} = ${i};\n`,
).join("");
const SUPPRESSED = PADDING + aliasing("first");
// `prefer-const`, which `--fix` corrects.
const FIXABLE = "let later = 1;\nexport { later };\n";

let repo: HookRepo;

beforeAll(async () => {
  repo = await HookRepo.create({
    "eslint-suppressions.json": suppressionsFor("suppressed.ts"),
    "suppressed.ts": SUPPRESSED,
    "plain.ts": PADDING,
  });
});
beforeEach(() => repo.reset());
afterAll(() => repo?.remove());

async function renamed(from: string, to: string, text?: string) {
  await repo.git("mv", from, to);
  if (text) await repo.stage({ [to]: text });
}

async function refusal(): Promise<string> {
  const result = await repo.commit();
  expect(result.committed, result.output).toBe(false);
  return result.output;
}

describe("a renamed file with a suppression entry", () => {
  it("names the old path and rule and advises, without --fix", async () => {
    await renamed("suppressed.ts", "moved.ts");
    const output = await refusal();
    expect(output).toContain(
      "moved.ts was renamed from suppressed.ts. The entry in " +
        `eslint-suppressions.json (${THIS_ALIAS}) is tied to the old path.`,
    );
    expect(output).toContain(
      "Split the file so that it passes, or ask the developer before " +
        "moving the entry (guilds/code-style/violation-baseline.md).",
    );
    expect(output).not.toContain("eslint --fix");
    expect(output).not.toContain("No automatic fix");
    expect(output).toContain("git add moved.ts");
  });

  it("prints --fix when another error has a fix", async () => {
    await renamed("suppressed.ts", "moved.ts", SUPPRESSED + FIXABLE);
    const output = await refusal();
    expect(output).toContain("renamed from suppressed.ts");
    expect(output).toContain("npx eslint --fix moved.ts");
  });

  it("does the same when the renamed file is partly staged", async () => {
    await renamed("suppressed.ts", "moved.ts", SUPPRESSED + FIXABLE);
    repo.write("moved.ts", SUPPRESSED);
    const output = await refusal();
    expect(output).toContain("renamed from suppressed.ts");
    expect(output).toContain("npx eslint --fix moved.ts");
  });

  it("says nothing of the rename when another rule fails", async () => {
    await renamed("suppressed.ts", "moved.ts", PADDING + FIXABLE);
    expect(await refusal()).not.toContain("renamed from");
  });

  it("says nothing of the rename for a file without an entry", async () => {
    await renamed("plain.ts", "moved.ts", PADDING + aliasing("added"));
    const output = await refusal();
    expect(output).not.toContain("renamed from");
    expect(output).toContain("npx eslint --fix moved.ts");
    expect(output).toContain("No automatic fix for the errors in moved.ts");
  });
});
