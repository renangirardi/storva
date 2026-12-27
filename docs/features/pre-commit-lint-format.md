# Feature Brief: pre-commit-lint-format

> Status: approved by the developer at the Herald Checkpoint, 2026-12-27, with the defaults of
> questions 1-10. Amended the same day at the Warden Checkpoint: renaming a file that has an entry
> in `eslint-suppressions.json` is refused, as in CI (exception to criterion 2); the hook notes,
> without blocking, when the ESLint or Prettier config or the suppressions file is not staged; and
> on such a rename it prints how to resolve the entry instead of `--fix` (exception to criterion
> 1).

## Context
Lint and format errors reach CI because no local hook runs those checks, and other CI-blocking
commands get left out before a Checkpoint
(`process-gaps/2026-12-16-no-pre-commit-lint-or-format.md`). No change to the app: this supports
the Quest Brief by making fewer pull requests fail for avoidable reasons.

Measured 2026-12-25 on cc24e36, 4-core Linux, Node 24: whole-repo ESLint 13.6 s, Prettier 7.0 s,
typecheck 9.8 s, `lint:deps` 2.3 s, `guildhall check .` 3.1 s, `npm audit` 0.7 s, suite without
coverage 3 min 36 s. On five paths, ESLint took 1.4 s and Prettier 0.5 s. Build 15.5 s.

Touches `.husky/`, `package.json` and new repo scripts; nothing in `app/`, `components/`, `hooks/`
or `lib/`.

## Scope
1. **Pre-commit hook** (`.husky/pre-commit`). Runs ESLint and `prettier --check` on the staged
   files, with the repo's own configuration, ignore files and `eslint-suppressions.json`.
   - Either tool failing blocks the commit. Both always run, so one attempt shows every problem.
     ESLint warnings don't block, as in CI.
   - It judges the **staged content**, also when the file has further unstaged changes.
   - It only checks: it never edits, stages or stashes anything.
   - On failure it names the files and says how to fix them: `npx eslint --fix <file>`,
     `npx prettier --write <file>`, then `git add`. It adds that ESLint can't fix every error.
2. **`npm run check:ci`.** Runs these one at a time, in this order: `lint`, `lint:deps`,
   `guildhall check .`, `format:check`, `typecheck`, `npm audit --audit-level=high`,
   `test:coverage`, `build`.
   - It never stops at the first failure. It ends with one line per command, with its exit status,
     and exits 0 only if all are 0.
   - It names each command as it starts and saves its full output to a log outside the repository,
     whose path it prints. It shows the output of a failed command, and the test counts always.
   - Its last lines say what CI also blocks on and it did **not** run: branch name (`pre-push`),
     commit messages (`commit-msg`), secret scan and Lighthouse (CI only).
   - The guildhall version is read from `cliVersion` in `.guildhall-lock.json`.
3. **Drift test.** A permanent test compares the command list with `ci.yml` (criterion 6).
4. **Records.** README: a `check:ci` row in the scripts table, and the pre-commit hook next to the
   pre-push sentence. `docs/architecture/ci-and-deploy.md`: the hook and the script. The process
   gap: status resolved, file moved to `archive/`, index line removed. `docs/codemap.md` (150 of
   150 lines) may only have an existing line reworded; `docs/architecture.md` (298 of 300) is not
   edited.

## Out of scope
- Changes to `ci.yml`, `commit-msg` or `pre-push`. CI stays the gate: hooks can be skipped.
- Auto-fixing or re-staging files (question 3).
- Typecheck, tests or `guildhall check .` in the pre-commit hook; `check:ci` covers them.
- Installing gitleaks locally; running commands in parallel (tests here are sensitive to load).
- Editing `guilds/` or `.claude/`: the rule that agents run these commands already exists.
- `matching-test-files`, and any existing test: none needs to change.

## Acceptance criteria
Criteria 1-3 are tested with real commits through the hook in a temporary git repository.

1. **Blocks.** A commit is refused, and `HEAD` does not move, when a staged file has an ESLint
   error (for example `const self = this`), or is badly formatted (`const a   =  1`). With both
   errors in two files, one attempt names both. The message holds the fix commands of Scope 1.
2. **Lets through.** These commits succeed: only `.md` files; only deletions; a rename without
   edits; only files that Prettier or ESLint ignores (for example `.quest-progress.json`); a clean
   file with a space and a non-ASCII letter in its name; `--allow-empty`; a file whose only ESLint
   errors are in `eslint-suppressions.json`. Errors in a file that is not staged, tracked or not,
   don't block either.
3. **Staged content, untouched tree.** For a partly staged file: bad staged and good unstaged
   content is refused; good staged and bad unstaged content is committed. After a passing and a
   failing run, the hook itself has changed no working-tree file, index entry or stash.
4. **Speed.** On the machine above, the hook adds at most 4 s to a commit of five fully staged
   `.ts`/`.tsx` files and at most 2 s to one with only `.md` files. Measured three times each and
   reported at the Checkpoint; not a permanent test.
5. **`check:ci`.** With one command failing in the middle, the later ones still run, the list shows
   every command with its real exit status, and the script exits non-zero; with all at 0 it exits
   0. Tested with stand-in commands. One real run passes on the finished branch, and its list and
   total time are reported.
6. **In step with CI, and recorded.** The drift test fails when: a command of the `checks` matrix or
   the `build` job is not in `check:ci`, or the reverse; `ci.yml` gains a job that is neither run
   nor named as not run; or the guildhall version in `ci.yml` differs from `cliVersion`. Each is
   shown failing once on an altered copy. Scope item 4 is done.

## Edge cases
- **No file left for a tool.** That tool is skipped. As far as known, ESLint 9 without paths checks
  the whole repo, so an empty list must never reach it (to confirm).
- **Paths.** Both tools exit 2 on a missing path, so deletions and a rename's old name are left
  out. A file staged and then deleted from disk is still judged by its staged content.
- **Many files** (a merge, a mass rename): split into groups below Windows' command length limit;
  one failing group fails the hook. Paths are never joined into a shell string.
- **`git commit -a` and `git commit <path>`** use a temporary index that git names in the
  environment; the hook must read that one.
- **Tests inside a hook.** `pre-push` runs the suite, so git's `GIT_*` variables may be set. The
  temporary-repository tests clear them, or they could act on the real repository.
- **`node_modules` missing, or a tool crashes:** the commit is blocked with the tool's error, never
  passed silently.
- **Offline:** `npm audit` may fail, and `guildhall` too if not cached. They count as failed.
- **Side effects of `check:ci`:** `coverage/` and build output, as when run by hand, and
  `vitest.config.mts` if coverage passes a whole point. Not to be run while `npm run dev` is
  running: both may write to `.next/`.

## Open questions / assumptions
1. **When to check.** Default: staged files, before each commit. It is fast and stops the error
   where it is made. Alternative: the whole repo in `pre-push`, which adds about 21 s to a push and
   also catches errors in files not staged, but only after the commits exist.
2. **Own script or `lint-staged`.** Default: a short Node script, no new dependency. Fully staged
   files are checked together; a partly staged one is passed to each tool as text from the index.
   Alternative: `lint-staged` 17.7.1 (three dependencies of its own, Node >= 22.22.1): less code to
   maintain, but known for stashing unstaged changes, against criterion 3. Measured: ESLint does
   not apply `eslint-suppressions.json` to text on stdin (`ConfirmDialog.tsx` fails that way), so
   for a partly staged file the script compares the error count per rule with that file itself.
3. **Check or fix.** Default: check only, as the backlog says. Alternative: fix and re-stage, which
   saves a step but changes files during a commit.
4. **What `check:ci` runs.** Default: exactly CI's commands, coverage and build included, so a
   green run means the same as in CI. It takes at least 4 min 28 s, plus coverage overhead.
   Alternative: plain `npm test` and no build: shorter, but it misses two CI gates. The Testing/QA
   Guild wants coverage only in steps that report it; saving the output to a log keeps the per-file
   table off the screen.
5. **Stop or run all.** Default: run all, because agents report every exit status. Alternative:
   stop at the first failure, which is quicker to fix one by one.
6. **Guildhall version.** Default: the script reads the lock, `ci.yml` keeps its own copy, and the
   test compares them. Alternative: `ci.yml` reads the lock too, which leaves one copy but changes
   the gate.
7. **Drift test.** Default: yes, in the normal suite. Alternative: a comment in `ci.yml` only, which
   relies on memory.
8. **`ci.yml`.** Default: unchanged, so CI keeps separate, parallel jobs. Alternative: CI runs
   `check:ci`, giving one list but one long job.
9. **One feature or two.** The hook and `check:ci` could ship alone, a signal to split under
   "Feature size". Default: keep them together, as in the backlog entry; both are small and share
   the records. Alternative: the hook now and `check:ci` as a second slice.
10. **Windows.** CI and agents run on Linux only. Default: the developer makes one good and one bad
    commit in Git Bash and in PowerShell; until then Windows is reported as `unverified`.
