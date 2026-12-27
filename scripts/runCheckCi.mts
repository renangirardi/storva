// `npm run check:ci`: every command CI blocks on that can run locally.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { runChecks } from "./runChecks.mts";
import { ciCommands, readCliVersion } from "./ciCommands.mts";

const root = fileURLToPath(new URL("..", import.meta.url));
const { exitCode } = runChecks(ciCommands(readCliVersion(root)), {
  cwd: root,
  logDir: mkdtempSync(join(tmpdir(), "check-ci-")),
  write: (text) => process.stdout.write(text),
});
process.exitCode = exitCode;
