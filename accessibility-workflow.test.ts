// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  bash,
  checkInputs,
  preview,
  scratch,
  SECRET,
  staged,
  wf,
} from "@/testing/accessibilityWorkflow";

// Criteria 1 and 2 of lighthouse-on-staged-deployment. The input check is
// extracted from the workflow and executed in bash, not re-implemented here.
// The parts of criterion 1 and 3 that need a real run (audit, artifact, score
// blocking) and criterion 6 (first ship) cannot be checked in the repo.

function runCheck(url: string, commit: string) {
  return bash(checkInputs.run!, { STAGED_URL: url, STAGED_COMMIT: commit });
}

describe("accessibility.yml, dispatched audit (criterion 1)", () => {
  it("has a workflow_dispatch trigger with required url and commit inputs", () => {
    const inputs = wf.on.workflow_dispatch.inputs;
    expect(Object.keys(inputs).sort()).toEqual(["commit", "url"]);
    expect(inputs.url.required).toBe(true);
    expect(inputs.commit.required).toBe(true);
  });

  it("keeps the deployment_status trigger", () => {
    expect(wf.on).toHaveProperty("deployment_status");
  });

  it("has a staged job whose only condition is the dispatch event, so it is never skipped on dispatch", () => {
    expect(staged.if).toBe("github.event_name == 'workflow_dispatch'");
  });

  it("audits the url input with the same Lighthouse command as the Preview job", () => {
    const lhci = staged.steps.find((s) => s.name === "Run Lighthouse CI")!;
    expect(lhci.run).toBe(
      'npx --yes @lhci/cli@0.16.1 autorun --collect.url="$STAGED_URL"',
    );
    expect(lhci.env!.STAGED_URL).toBe("${{ inputs.url }}");
  });

  it("redacts the secret and uploads the lighthouse-report artifact only after a clean redaction", () => {
    const redact = staged.steps.find((s) => s.id === "redact")!;
    const previewRedact = preview.steps.find((s) => s.id === "redact")!;
    expect(redact.run).toBe(previewRedact.run);
    // Brief criterion 2: the check "fails before any step with
    // VERCEL_AUTOMATION_BYPASS_SECRET in its env starts", so redaction (which
    // holds the secret) also waits for a passing check.
    expect(redact.if).toBe("always() && steps.check.outcome == 'success'");
    const upload = staged.steps.find((s) =>
      s.uses?.startsWith("actions/upload-artifact"),
    )!;
    expect(upload.if).toContain("steps.redact.outcome == 'success'");
    expect(upload.with).toMatchObject({
      name: "lighthouse-report",
      path: "lighthouse-report/",
    });
  });
});

describe("accessibility.yml, input check (criterion 2)", () => {
  const goodUrl = "https://storva-k4v5c91ez-renan-7e40.vercel.app";
  const goodCommit = "588b6e9";

  it("is the first step of the staged job, before any step that holds the bypass secret", () => {
    expect(staged.steps[0]).toBe(checkInputs);
    const firstSecret = staged.steps.findIndex((s) => SECRET in (s.env ?? {}));
    expect(firstSecret).toBeGreaterThan(0);
    for (const s of staged.steps.slice(0, firstSecret)) {
      expect(JSON.stringify(s)).not.toContain("secrets.");
      expect(s.env ?? {}).not.toHaveProperty(SECRET);
    }
  });

  it("has the id 'check', which the later conditions refer to", () => {
    expect(checkInputs.id).toBe("check");
  });

  it("gates every conditional step from the first secret-holding step onward on a passing check", () => {
    const gate = "steps.check.outcome == 'success'";
    const first = staged.steps.findIndex((s) => SECRET in (s.env ?? {}));
    for (const s of staged.steps.slice(first)) {
      // No condition means the implicit success(), skipped after a failed check.
      if (s.if !== undefined) expect(s.if, s.name ?? s.uses).toContain(gate);
    }
    const redact = staged.steps.find((s) => s.id === "redact")!;
    expect(redact.if).toContain("always()");
    const summary = staged.steps.find((s) => s.name?.includes("job summary"))!;
    const upload = staged.steps.find((s) =>
      s.uses?.startsWith("actions/upload-artifact"),
    )!;
    for (const s of [summary, upload]) {
      expect(s.if).toContain(gate);
      expect(s.if).toContain("steps.redact.outcome == 'success'");
    }
  });

  it("leaves the Preview job's redact condition as always()", () => {
    expect(preview.steps.find((s) => s.id === "redact")!.if).toBe("always()");
  });

  it("runs before Lighthouse", () => {
    const lhci = staged.steps.findIndex((s) => s.name === "Run Lighthouse CI");
    expect(staged.steps.indexOf(checkInputs)).toBeLessThan(lhci);
  });

  it("passes inputs to the shell only through env, never interpolated in a run block", () => {
    for (const job of Object.values(wf.jobs)) {
      for (const s of job.steps) {
        expect(s.run ?? "").not.toMatch(/\$\{\{\s*(github\.event\.)?inputs\./);
      }
    }
    expect(checkInputs.env).toEqual({
      STAGED_URL: "${{ inputs.url }}",
      STAGED_COMMIT: "${{ inputs.commit }}",
    });
  });

  it.each([
    [goodUrl, goodCommit],
    [`${goodUrl}/`, goodCommit],
    [
      "https://storva-abc123-renan-7e40.vercel.app",
      "0123456789abcdef0123456789abcdef01234567",
    ],
  ])("accepts url %s with commit %s", (url, commit) => {
    const r = runCheck(url, commit);
    expect(r.status).toBe(0);
    expect(r.stdout).not.toContain("::error::");
  });

  it.each([
    "https://storva-jet.vercel.app",
    "http://storva-abc123-renan-7e40.vercel.app",
    "https://example.com",
    "https://storva-abc123-renan-7e40.vercel.app.evil.com",
    "https://storva-abc123-renan-7e40.vercel.app/history",
    "https://storva-ABC123-renan-7e40.vercel.app",
    "",
  ])("fails and names the url input for url %j", (url) => {
    const r = runCheck(url, goodCommit);
    expect(r.status).not.toBe(0);
    expect(r.stdout).toMatch(/::error::Input 'url'/);
    expect(r.stdout).not.toMatch(/::error::Input 'commit'/);
  });

  it.each(["588b6e", "588B6E9", "xyz1234", "", "a".repeat(41), "588b6e9; id"])(
    "fails and names the commit input for commit %j",
    (commit) => {
      const r = runCheck(goodUrl, commit);
      expect(r.status).not.toBe(0);
      expect(r.stdout).toMatch(/::error::Input 'commit'/);
      expect(r.stdout).not.toMatch(/::error::Input 'url'/);
    },
  );

  it("accepts the 7 and 40 character commit boundaries", () => {
    expect(runCheck(goodUrl, "a".repeat(7)).status).toBe(0);
    expect(runCheck(goodUrl, "a".repeat(40)).status).toBe(0);
  });

  it("reports both inputs when both are bad", () => {
    const r = runCheck("", "");
    expect(r.status).not.toBe(0);
    expect(r.stdout).toMatch(/Input 'url'/);
    expect(r.stdout).toMatch(/Input 'commit'/);
  });

  it("does not execute shell metacharacters carried in an input", () => {
    const marker = path.join(scratch, "pwned");
    const r = runCheck(
      `https://example.com/$(touch ${marker})`,
      "`touch " + marker + "`",
    );
    expect(r.status).not.toBe(0);
    expect(() => readFileSync(marker)).toThrow();
  });
});
