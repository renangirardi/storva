import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { load } from "js-yaml";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll } from "vitest";

// Shared by accessibility-workflow*.test.ts: the workflow read as data, and a
// bash runner for the steps extracted from it.

export interface Step {
  name?: string;
  id?: string;
  if?: string;
  uses?: string;
  run?: string;
  env?: Record<string, string>;
  with?: Record<string, string>;
}
export interface Job {
  name: string;
  if?: string;
  steps: Step[];
}
interface Workflow {
  "run-name": string;
  on: {
    deployment_status: unknown;
    workflow_dispatch: {
      inputs: Record<string, { required: boolean; type?: string }>;
    };
  };
  jobs: Record<string, Job>;
}

export const root = path.resolve(__dirname, "..");
export const require_ = createRequire(import.meta.url);

export const read = (p: string) => readFileSync(path.join(root, p), "utf8");
export const raw = read(".github/workflows/accessibility.yml");
export const wf = load(raw) as Workflow;
export const staged = wf.jobs["lighthouse-staged"];
export const preview = wf.jobs["lighthouse"];
export const SECRET = "VERCEL_AUTOMATION_BYPASS_SECRET";

export const scratch = mkdtempSync(path.join(tmpdir(), "a11y-wf-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

export const bash = (
  script: string,
  env: Record<string, string>,
  cwd = scratch,
) =>
  spawnSync("bash", ["-c", script], {
    cwd,
    env: { ...process.env, ...env },
    encoding: "utf8",
  });

export const checkInputs = staged.steps.find(
  (s) => s.name === "Check the inputs",
)!;
