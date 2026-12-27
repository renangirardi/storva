// The pre-commit hook: ESLint and Prettier on the staged content. It only
// reads: no file, index entry or stash is changed.
import { describeFailure } from "./describeFailure.mts";
import { describeUnstagedConfig } from "./describeUnstagedConfig.mts";
import { findMovedEntries } from "./findMovedEntries.mts";
import { formatStaged } from "./formatStaged.mts";
import { lintStaged } from "./lintStaged.mts";
import { listStagedFiles } from "./listStagedFiles.mts";

const files = listStagedFiles();
const lint = lintStaged(files);
const format = formatStaged(files);
if (files.length > 0) process.stderr.write(describeUnstagedConfig());
if (!lint.ok || !format.ok) {
  const moved = findMovedEntries(lint.problems);
  process.stderr.write(describeFailure(lint, format, moved));
  process.exitCode = 1;
}
