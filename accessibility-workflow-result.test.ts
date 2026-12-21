// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  bash,
  preview,
  raw,
  read,
  require_,
  root,
  scratch,
  SECRET,
  staged,
  wf,
  type Job,
  type Step,
} from "@/testing/accessibilityWorkflow";

// Criteria 3 to 5 of lighthouse-on-staged-deployment; see
// accessibility-workflow.test.ts for criteria 1 and 2 and for what only a real
// run can verify.

describe("accessibility.yml, result and blocking (criterion 3)", () => {
  const summary = staged.steps.find(
    (s) => s.name === "Write the result to the job summary",
  )!;

  function runSummary(manifest: unknown | null) {
    const dir = mkdtempSync(path.join(scratch, "run-"));
    if (manifest !== null) {
      mkdirSync(path.join(dir, "lighthouse-report"));
      writeFileSync(
        path.join(dir, "lighthouse-report", "manifest.json"),
        JSON.stringify(manifest),
      );
    }
    const out = path.join(dir, "summary.md");
    writeFileSync(out, "");
    const r = bash(
      summary.run!,
      {
        STAGED_URL: "https://storva-k4v5c91ez-renan-7e40.vercel.app",
        STAGED_COMMIT: "588b6e9",
        GITHUB_STEP_SUMMARY: out,
      },
      dir,
    );
    return { status: r.status, text: readFileSync(out, "utf8") };
  }

  it("names the run 'Accessibility: staged <commit> <url>' when dispatched", () => {
    expect(wf["run-name"]).toContain(
      "github.event_name == 'workflow_dispatch'",
    );
    expect(wf["run-name"]).toContain(
      "'Accessibility: staged {0} {1}', inputs.commit, inputs.url",
    );
    expect(wf["run-name"]).toMatch(/\|\| 'Accessibility'/);
  });

  it("lists the url, the commit and the score as a whole number in the summary", () => {
    const { status, text } = runSummary([
      { isRepresentativeRun: true, summary: { accessibility: 0.9 } },
    ]);
    expect(status).toBe(0);
    expect(text).toContain(
      "- URL: https://storva-k4v5c91ez-renan-7e40.vercel.app",
    );
    expect(text).toContain("- Commit: 588b6e9");
    expect(text).toContain("- Accessibility score: 90 (minimum 90)");
  });

  it("rounds the score of the representative run to a whole number", () => {
    const { text } = runSummary([
      { isRepresentativeRun: false, summary: { accessibility: 0.5 } },
      { isRepresentativeRun: true, summary: { accessibility: 0.894 } },
    ]);
    expect(text).toContain("- Accessibility score: 89 (");
  });

  it("writes 'not available' instead of failing when the manifest is missing", () => {
    const { status, text } = runSummary(null);
    expect(status).toBe(0);
    expect(text).toContain("- Accessibility score: not available (");
  });

  it.each([
    ["null", [{ isRepresentativeRun: true, summary: { accessibility: null } }]],
    ["missing", [{ isRepresentativeRun: true, summary: {} }]],
    [
      "a string",
      [{ isRepresentativeRun: true, summary: { accessibility: "0.9" } }],
    ],
  ])("writes 'not available' when accessibility is %s", (_n, manifest) => {
    const { status, text } = runSummary(manifest);
    expect(status).toBe(0);
    expect(text).toContain("- Accessibility score: not available (");
  });

  it("blocks below 90 through the Lighthouse assertion, which is an error and not softened", () => {
    const rc = require_(path.join(root, "lighthouserc.cjs")) as {
      ci: {
        assert: { assertions: Record<string, [string, { minScore: number }]> };
      };
    };
    expect(rc.ci.assert.assertions["categories:accessibility"]).toEqual([
      "error",
      { minScore: 0.9 },
    ]);
    const lhci = staged.steps.find(
      (s) => s.name === "Run Lighthouse CI",
    ) as Step & {
      "continue-on-error"?: boolean;
    };
    expect(lhci["continue-on-error"]).toBeUndefined();
    expect(
      (staged as Job & { "continue-on-error"?: boolean })["continue-on-error"],
    ).toBeUndefined();
  });
});

describe("accessibility.yml, Preview path unchanged (criterion 4)", () => {
  it("keeps the Preview job condition", () => {
    expect(preview.if).toBe(
      "github.event.deployment_status.state == 'success' && github.event.deployment.environment == 'Preview'",
    );
  });

  it("keeps the Preview command and its env", () => {
    const lhci = preview.steps.find((s) => s.name === "Run Lighthouse CI")!;
    expect(lhci.run).toBe(
      'npx --yes @lhci/cli@0.16.1 autorun --collect.url="$PREVIEW_URL"',
    );
    expect(lhci.env).toEqual({
      PREVIEW_URL: "${{ github.event.deployment_status.environment_url }}",
      [SECRET]: "${{ secrets.VERCEL_AUTOMATION_BYPASS_SECRET }}",
    });
  });

  it("keeps the Preview redaction and upload steps", () => {
    const redact = preview.steps.find((s) => s.id === "redact")!;
    expect(redact.if).toBe("always()");
    expect(redact.run).toContain(
      '! grep -rqF -- "$VERCEL_AUTOMATION_BYPASS_SECRET" lighthouse-report',
    );
    const upload = preview.steps.find((s) =>
      s.uses?.startsWith("actions/upload-artifact"),
    )!;
    expect(upload.if).toBe("always() && steps.redact.outcome == 'success'");
    expect(upload.with).toMatchObject({
      name: "lighthouse-report",
      path: "lighthouse-report/",
    });
  });

  it("has exactly the Preview job and the staged job", () => {
    expect(Object.keys(wf.jobs).sort()).toEqual([
      "lighthouse",
      "lighthouse-staged",
    ]);
  });
});

describe("docs and header comments (criterion 5)", () => {
  it("documents the dispatch command and the promotion rules in architecture.md", () => {
    const a = read("docs/architecture.md").replace(/\s+/g, " ");
    expect(a).toContain(
      "gh workflow run accessibility.yml --ref main -f url=<its URL> -f commit=<sha>",
    );
    expect(a).toContain("Promote only if the run concluded `success`");
    expect(a).toContain("`failure` blocks promotion");
    expect(a).toContain("`unverified`");
  });

  it("names both triggers and the skipped Production run in accessibility.md", () => {
    const a = read("docs/accessibility.md").replace(/\s+/g, " ");
    expect(a).toContain("`deployment_status`");
    expect(a).toContain("`workflow_dispatch`");
    expect(a).toContain(
      "`Production` `deployment_status` run shown as skipped is not an audit",
    );
  });

  it("no longer says in either header comment that only Previews are audited", () => {
    const ciHeader = read(".github/workflows/ci.yml").split("\nname:")[0];
    expect(ciHeader).toContain("workflow_dispatch");
    expect(ciHeader).not.toMatch(/triggered once Vercel's\s+# Preview/);
    const accHeader = raw.split("\nname:")[0];
    expect(accHeader).toContain("workflow_dispatch");
    expect(accHeader).not.toMatch(
      /against the Vercel\s+# Preview deployment\./,
    );
  });
});

describe("docs for the CI annex and the staged home page", () => {
  it("links the CI and deploy annex from architecture.md section 7, and the file exists", () => {
    const a = read("docs/architecture.md");
    const sec7 = a.slice(a.indexOf("## 7."), a.indexOf("## 8."));
    expect(sec7).toContain("docs/architecture/ci-and-deploy.md");
    expect(() => read("docs/architecture/ci-and-deploy.md")).not.toThrow();
  });

  it("says in accessibility.md that the staged deployment's home page is audited", () => {
    const a = read("docs/accessibility.md").replace(/\s+/g, " ");
    expect(a).toContain("home page (`/`)");
    expect(a).toContain("staged deployment");
  });
});
