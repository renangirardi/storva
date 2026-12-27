import { NOT_RUN, RUN_JOBS } from "./ciCommands.mts";
import type { CiCommand } from "./ciCommands.mts";

/** The parts of a parsed workflow file that the comparison reads. */
export interface Workflow {
  jobs: Record<string, WorkflowJob>;
}

interface WorkflowJob {
  steps?: { run?: string }[];
  strategy?: { matrix?: { include?: { command?: string }[] } };
}

// Installing dependencies is setup: a local checkout already has them.
const SETUP_COMMANDS = ["npm ci"];
const MATRIX_COMMAND = "${{ matrix.command }}";
const GUILDHALL_VERSION = /guildhall#v(\S+)/;

function jobCommands(job: WorkflowJob): string[] {
  const include = job.strategy?.matrix?.include ?? [];
  return (job.steps ?? [])
    .flatMap(({ run }) => {
      if (run === undefined) return [];
      if (run.trim() !== MATRIX_COMMAND) return [run.trim()];
      return include.map((entry) => (entry.command ?? "").trim());
    })
    .filter((command) => !SETUP_COMMANDS.includes(command));
}

function commandDrift(ci: string[], local: string[]): string[] {
  return [
    ...ci
      .filter((command) => !local.includes(command))
      .map((command) => `in ci.yml but not in check:ci: ${command}`),
    ...local
      .filter((command) => !ci.includes(command))
      .map((command) => `in check:ci but not in ci.yml: ${command}`),
  ];
}

function jobDrift(jobs: string[]): string[] {
  const known = [...RUN_JOBS, ...NOT_RUN.map(({ job }) => job)];
  return jobs
    .filter((job) => !known.includes(job))
    .map((job) => `ci.yml job neither run nor named as not run: ${job}`);
}

function versionDrift(ci: string[], cliVersion: string): string[] {
  return ci.flatMap((command) => {
    const version = GUILDHALL_VERSION.exec(command)?.[1];
    if (version === undefined || version === cliVersion) return [];
    return [`guildhall is ${version} in ci.yml, cliVersion is ${cliVersion}`];
  });
}

/** Returns one line per difference; an empty list means they are in step. */
export function findCiDrift(
  workflow: Workflow,
  commands: readonly CiCommand[],
  cliVersion: string,
): string[] {
  const ci = RUN_JOBS.flatMap((name) => jobCommands(workflow.jobs[name] ?? {}));
  const local = commands.map(({ command }) => command);
  return [
    ...commandDrift(ci, local),
    ...jobDrift(Object.keys(workflow.jobs)),
    ...versionDrift(ci, cliVersion),
  ];
}
