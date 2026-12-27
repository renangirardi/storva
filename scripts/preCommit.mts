// The pre-commit hook: ESLint and Prettier on the staged content. It only
// reads: no file, index entry or stash is changed.
import { describeFailure } from "./describeFailure.mts";
import { formatStaged } from "./formatStaged.mts";
import { lintStaged } from "./lintStaged.mts";
import { listStagedFiles } from "./listStagedFiles.mts";

const files = listStagedFiles();
const lint = lintStaged(files);
const format = formatStaged(files);
if (!lint.ok || !format.ok) {
  process.stderr.write(describeFailure(lint, format));
  process.exitCode = 1;
}
