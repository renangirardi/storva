import { readFileSync } from "node:fs";
import { join } from "node:path";

export interface CiCommand {
  /** A fixed shell command, written exactly as `ci.yml` writes it. */
  command: string;
  /** Output lines to show even when the command passes. */
  highlight?: RegExp;
}

/** The `ci.yml` jobs whose commands `check:ci` runs. */
export const RUN_JOBS: readonly string[] = ["checks", "build"];

/** What CI also blocks on; `job` names it when it is a `ci.yml` job. */
export const NOT_RUN: readonly { job?: string; what: string }[] = [
  { job: "branch-name", what: "branch name (pre-push hook)" },
  { job: "commit-messages", what: "commit messages (commit-msg hook)" },
  { job: "secret-scan", what: "secret scan (CI only)" },
  { what: "Lighthouse accessibility audit (CI only)" },
];

export function ciCommands(cliVersion: string): CiCommand[] {
  const guildhall = `npx --yes github:renangirardi/guildhall#v${cliVersion}`;
  return [
    { command: "npm run lint" },
    { command: "npm run lint:deps" },
    { command: `${guildhall} check .` },
    { command: "npm run format:check" },
    { command: "npm run typecheck" },
    { command: "npm audit --audit-level=high" },
    {
      command: "npm run test:coverage",
      highlight: /^\s*(Test Files|Tests)\s+\d/,
    },
    { command: "npm run build" },
  ];
}

export function readCliVersion(root: string): string {
  const lock = readFileSync(join(root, ".guildhall-lock.json"), "utf8");
  const { cliVersion } = JSON.parse(lock) as { cliVersion?: unknown };
  // The version goes into a shell command: accept nothing but a version.
  if (typeof cliVersion !== "string" || !/^\d+\.\d+\.\d+$/.test(cliVersion)) {
    throw new Error(".guildhall-lock.json has no valid cliVersion");
  }
  return cliVersion;
}
