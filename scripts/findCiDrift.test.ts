// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { load } from "js-yaml";

import { ciCommands, readCliVersion } from "./ciCommands.mts";
import { findCiDrift } from "./findCiDrift.mts";
import type { Workflow } from "./findCiDrift.mts";

const root = fileURLToPath(new URL("..", import.meta.url));
const ciYml = readFileSync(`${root}/.github/workflows/ci.yml`, "utf8");
const cliVersion = readCliVersion(root);
const commands = ciCommands(cliVersion);

function drift(yaml: string, local = commands) {
  return findCiDrift(load(yaml) as Workflow, local, cliVersion);
}

// A copy of the real `ci.yml` with one change; fails if the change misses.
function altered(from: string | RegExp, to: string): string {
  const copy = ciYml.replace(from, to);
  expect(copy).not.toBe(ciYml);
  return copy;
}

describe("criterion 6: in step with CI", () => {
  it("finds no drift between check:ci and the real ci.yml", () => {
    expect(drift(ciYml)).toEqual([]);
  });

  it("fails when the checks matrix gains a command", () => {
    const copy = altered(
      "        include:\n",
      "        include:\n          - name: New\n            command: npm run new\n",
    );
    expect(drift(copy)).toEqual(["in ci.yml but not in check:ci: npm run new"]);
  });

  it("fails when the build job gains a command", () => {
    const copy = altered(
      "      - run: npm run build\n",
      "      - run: npm run build\n      - run: npm run postbuild\n",
    );
    expect(drift(copy)).toEqual([
      "in ci.yml but not in check:ci: npm run postbuild",
    ]);
  });

  it("fails when ci.yml drops a command check:ci runs", () => {
    const copy = altered("command: npm run typecheck", "command: npm run tsc");
    expect(drift(copy)).toContain(
      "in check:ci but not in ci.yml: npm run typecheck",
    );
  });

  it("fails when check:ci lacks a command of ci.yml", () => {
    const fewer = commands.filter((c) => c.command !== "npm run build");
    expect(drift(ciYml, fewer)).toEqual([
      "in ci.yml but not in check:ci: npm run build",
    ]);
  });

  it("fails when ci.yml gains a job neither run nor named as not run", () => {
    const copy = altered(
      "\njobs:\n",
      "\njobs:\n  e2e:\n    steps:\n      - run: npm run e2e\n",
    );
    expect(drift(copy)).toEqual([
      "ci.yml job neither run nor named as not run: e2e",
    ]);
  });

  it("fails when the guildhall version differs from cliVersion", () => {
    const copy = altered(/guildhall#v\S+/, "guildhall#v0.0.0");
    expect(drift(copy)).toContain(
      `guildhall is 0.0.0 in ci.yml, cliVersion is ${cliVersion}`,
    );
  });

  it("reports every command for a workflow without jobs", () => {
    expect(drift("jobs: {}\n")).toHaveLength(commands.length);
  });
});
