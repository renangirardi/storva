// @vitest-environment node
import {
  chmodSync,
  cpSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";

import { isolatedEnv, run } from "@/testing/hookRepo";

// Starts Node and eight shells: slow under a loaded suite.
vi.setConfig({ testTimeout: 30_000 });

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "run-check-ci-"));
  const scripts = fileURLToPath(new URL(".", import.meta.url));
  cpSync(scripts, join(dir, "scripts"), { recursive: true });
  writeFileSync(join(dir, ".guildhall-lock.json"), '{ "cliVersion": "1.2.3" }');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

// Stands in for `npm` and `npx` (no network, no real build): `lint:deps` exits
// with `status`, everything else passes.
function standIns(status: number) {
  for (const name of ["npm", "npx"]) {
    const shell = `#!/bin/sh\n[ "$*" = "run lint:deps" ] && exit ${status}\nexit 0\n`;
    writeFileSync(join(dir, name), shell);
    chmodSync(join(dir, name), 0o755);
    writeFileSync(
      join(dir, `${name}.cmd`),
      `@if "%*"=="run lint:deps" exit /b ${status}\r\n@exit /b 0\r\n`,
    );
  }
}

async function checkCi() {
  const env = isolatedEnv(dir);
  const path = Object.keys(env).find((n) => n.toUpperCase() === "PATH")!;
  env[path] = `${dir}${delimiter}${env[path]}`;
  env.TMPDIR = env.TEMP = env.TMP = dir;
  const script = join(dir, "scripts", "runCheckCi.mts");
  return run(process.execPath, [script], tmpdir(), env);
}

describe("criterion 5: the check:ci entry point", () => {
  it("exits non-zero when one command fails, after running them all", async () => {
    standIns(7);
    const { status, output } = await checkCi();
    expect(status).toBe(1);
    expect(output).toContain("  7  npm run lint:deps\n");
    expect(output).toContain("  0  npm run build\n");
    expect(output).toContain("guildhall#v1.2.3 check .");
    const logs = readdirSync(dir).find((n) => n.startsWith("check-ci-"))!;
    expect(readdirSync(join(dir, logs))).toHaveLength(8);
  });

  it("exits 0 when every command passes", async () => {
    standIns(0);
    expect((await checkCi()).status).toBe(0);
  });
});
