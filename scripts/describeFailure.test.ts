// @vitest-environment node
import { describeFailure } from "./describeFailure.mts";

const PASSED = { ok: true, unformatted: [], crash: "" };

const error = (fix?: object) => ({
  ruleId: "rule",
  severity: 2,
  line: 1,
  column: 1,
  message: "wrong",
  fix,
});

function describeErrors(...errors: ReturnType<typeof error>[]): string {
  const problems = [{ path: "a.ts", errors, unused: [] }];
  const lint = { ok: false, problems, crash: "" };
  return describeFailure(lint, PASSED, new Map());
}

describe("describeFailure", () => {
  it("adds that no fix is automatic when no error has one", () => {
    const text = describeErrors(error());
    expect(text).toContain("npx eslint --fix a.ts");
    expect(text).toContain(
      "No automatic fix for the errors in a.ts: edit the file.",
    );
  });

  it("leaves that line out when an error has a fix", () => {
    const text = describeErrors(error(), error({}));
    expect(text).toContain("npx eslint --fix a.ts");
    expect(text).not.toContain("No automatic fix");
  });

  it("leaves that line out when only a suppression is unused", () => {
    const problems = [{ path: "a.ts", errors: [], unused: ["rule"] }];
    const lint = { ok: false, problems, crash: "" };
    const text = describeFailure(lint, PASSED, new Map());
    expect(text).not.toContain("No automatic fix");
    expect(text).not.toContain("eslint --fix");
  });
});
