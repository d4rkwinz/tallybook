# Tasks: storage-guards

## Progress: [17/18]

## 0. Contract

- [x] 0.1 After the lead approves this revision, propose the contract from `.dev/changes/storage-guards/criteria.draft.json` (22 criteria in rev 1; 28 in rev 2 and rev 3 after the tester's CHANGES) with `orpus contract propose --id storage-guards --branch fix/storage-guards --file <criteria> --owner-review --risk money --risk schema --risk data-migration`, after a `--dry-run`; wait for the tester's ACCEPT. Check: `orpus contract show storage-guards` shows the ACCEPT ack

## 1. Runner (F1, tests first)

- [x] 1.1 In `src/data/testing/faultDriver.ts` add a count of consumed faults per kind (statement match and mode, `inTransaction`, open) and a close fault (`failClose(times)`); keep every existing method and its behavior. Write `src/data/sqlite/runner.beginCheck.test.ts` (silent `BEGIN` and a throwing `inTransaction` after a resolved `BEGIN`, through the runner and through the opener) and `src/data/sqlite/runner.silentFaults.node.test.ts` (seed 20271230, mulberry32, at least 150 runs, no timers; faults: silent `BEGIN`/`COMMIT`/`ROLLBACK`, throws on the inserts and `COMMIT`, throwing `inTransaction()`, failed open, failed close; 0 violations and the minimum fired counts of the criterion; a `DatabaseSync` opened on each file, never through the opener, counts at least 100 entries and as many receipts in total and at least 20 operation IDs answered `not-committed` or `unknown` once and committed later); see both fail on the runner of `main`. Measured for rev 2 with a temporary version of this test and the check applied (both removed): seed 20271230, 150 runs, 0 violations, 352 entries and 352 receipts, 191 IDs committed after an earlier failure, fired 75 silent `BEGIN`, 23 silent `COMMIT`, 54 silent `ROLLBACK`, 62 throwing `inTransaction()`, 66 failed opens and 85 failed closes, 4.4 s; with the runner of `main` 17 violations. Silent `COMMIT` is closest to its minimum of 20: raise the run count (300 runs gave 43 in 8.8 s) rather than lower a minimum · Test: `src/data/sqlite/runner.beginCheck.test.ts`, `src/data/sqlite/runner.silentFaults.node.test.ts`, `src/data/testing/testDrivers.test.ts` unedited
- [x] 1.2 Add the `inTransaction()` check after `BEGIN IMMEDIATE` in `src/data/sqlite/runner.ts`; update the runner header comment; make only the edits named in `proposal.md` Constraints in `src/data/sqlite/runner.test.ts` and `src/data/openDatabase.subscribers.test.ts` · Test: `src/data/sqlite/runner.test.ts`, `src/data/openDatabase.subscribers.test.ts`

## 2. Migration 1 (F3, S2, S6, M1)

- [x] 2.1 Write `src/data/migrations.dateCheck.test.ts`, then add the date `CHECK` with `localDate >= '0001'` to `localDate` in `MIGRATION_1` (`src/data/migrations.ts`) · Test: `src/data/migrations.dateCheck.test.ts`
- [x] 2.2 Write `src/data/migrations.silentStatements.test.ts` (one run each for a silent `BEGIN IMMEDIATE`, `CREATE TABLE mutation`, `CREATE INDEX entry_month_order` and `PRAGMA user_version = 1`), then let `migrate` read back `user_version` 1, both tables and the index before `COMMIT` and throw `MigrationError` when one is missing · Test: `src/data/migrations.silentStatements.test.ts`, `src/data/migrations.test.ts` unedited
- [x] 2.3 Write `src/data/migrations.oldSchema.test.ts` (a file made with the `MIGRATION_1` text of `main`, written as a literal in the test, plus a row dated `19/05/2027`; bytes compared before and after), then let `checkSchema` read `instr(sql, 'date(localDate)')` of `entry` for version 1 and return `failed` with `version 1 made before the date check` · Test: `src/data/migrations.oldSchema.test.ts`; `src/data/openDatabase.test.ts` and `src/data/kill.node.test.ts` pass unedited

## 3. Month reads (F3, S5)

- [x] 3.1 Replace `monthBounds` in `src/data/entryRepository.ts` with the prefix range for `listMonth`, `monthTotals` and `checkMonthTotal`; let `monthTotals` read `localDate` and `currency` and report a row with an invalid date or another currency by ID · Test: `src/data/storageGuards.node.test.ts` (case "a date that is no real day is refused by SQL, and a stored one or another currency is reported by entry ID", with the overflow part); existing month cases in `src/data/storageSuite.node.test.ts` pass unedited

## 4. Call order (F2, S1)

- [x] 4.1 Write `src/data/entryRepository.callOrder.test.ts` (resolve directly after a create; after a create refused for amount 0; `listMonth` directly after a create), then move the hash of `createEntry` inside its write job, before the receipt lookup, keeping the hash failure results · Test: `src/data/entryRepository.callOrder.test.ts`; the hash failure case in `src/data/storageSuite.node.test.ts` passes unedited

## 5. Description rule (F7)

- [x] 5.1 Write `src/shared/rules/description.surrogate.test.ts`, then add `lone-surrogate` to `DescriptionResult` and `checkDescription` in `src/shared/rules/entry.ts` (UTF-16 loop, before the length) and to `CreateRefusal` in `src/data/entryRepository.ts` · Test: `src/shared/rules/description.surrogate.test.ts`, `src/shared/rules/entry.test.ts` unedited

## 6. Guard cases and device suite (F4, S7)

- [x] 6.1 Create `src/data/testing/storageGuardCases.ts` (`GUARD_CASES`, four cases: broken connection replaced; bad day, text after the day, currency and overflow; half an emoji; "a version 1 file made before the date check is refused on the device", where a raw driver runs the `MIGRATION_1` text of 8cba3e9 and `PRAGMA user_version = 1` on a `storage-suite-` name and is closed before the opener starts, the opener is `failed` with `version 1 made before the date check`, and a raw read afterwards shows version 1 and the same `sqlite_master` text) and `src/data/storageGuards.node.test.ts`, which runs each as one Jest test of the same name · Test: `src/data/storageGuards.node.test.ts`
- [x] 6.2 Let `openSuiteDatabase` in `src/data/testing/storageSuite.ts` take `migrationHooks`; add `kill-inside-migration-1` and `kill-before-commit-spilled` to `DEVICE_ONLY_CASES` (`src/data/testing/storageSuite.ts:19`), and count `GUARD_CASES` in the expected total of `src/data/testing/deviceSuite.test.ts:79`. In `src/data/testing/deviceSuite.ts` print `tallybook-storage-suite sqlite <sqlite_version()>` and run `GUARD_CASES` in phase 1, and add phase 3 (`PAUSE inside-migration-1` from a migration `beforeCommit` hook on `storage-suite-kill-migration.db`), phase 4 (a raw driver reads version 0 and no table and is closed before the opener starts, because expo-sqlite shares one handle per name; then the spill job on `storage-suite-kill-spilled.db`: commit 300 filler rows of 1,000 bytes, `PRAGMA cache_size = 1`, then one write job that updates every filler row, inserts 1,000 rows, an entry and a receipt, and logs `PAUSE before-commit-spilled grow-past=<page_count * page_size before BEGIN> file=storage-suite-kill-spilled.db` before `COMMIT`) and phase 5 (filler rows equal the committed ones, no entry or receipt, `integrity_check` ok, summary). The Node test asserts the full line list of each phase with `toEqual`, the non-empty migration journal at `PAUSE inside-migration-1`, and at `PAUSE before-commit-spilled` a file larger than the logged size with a non-empty journal; every check it has on main stays as strong (criterion `suite-files-not-loosened`) · Test: `src/data/testing/deviceSuite.test.ts` ("runs every case in five phases across four kills")
- [x] 6.3 In `scripts/device-storage-suite.sh`, for a `PAUSE` line with `grow-past=<n> file=<name>`, read the size of `files/SQLite/<name>` and of its `-journal` with `run-as ... stat -c %s`, print both, and fail naming the pause unless the file is larger than `n` and the journal is not empty, and also when `stat` exits non-zero or prints something that is not a number; on success print `spill-check <file> size=<size> grow-past=<n> journal=<journal> ok`; other `PAUSE` lines behave as before · Test: `scripts/device-storage-suite.spill.test.ts`; `scripts/device-storage-suite.test.ts` unedited
- [x] 6.4 Update `docs/setup.md` "Storage suite on Android": the device-only cases, five phases, four kills, the guard cases, the non-empty migration journal at `PAUSE inside-migration-1`, the size check and its `spill-check` line, and the `sqlite` version line; remove the phrases "three phases" and "four device-only cases". Check: criterion `setup-doc-names-the-device-cases` and a read-through against the script

## 7. Scanner and clock (U1, S3, U5)

- [x] 7.1 Write `src/testing/storageImports.syntax.test.ts` (the 25 forms with a label each, static-only mode, the known limits), then replace the masking and patterns in `src/testing/storageImports.ts` with the `ts.createSourceFile` walk, removing wrappers from the callee and the argument and accepting `require.context`, `require.unstable_importMaybeSync` and `require.resolveWeak` · Test: `src/testing/storageImports.syntax.test.ts`; existing boundary tests unedited
- [x] 7.2 Write `src/platform/useLocalToday.tickOrder.test.tsx` (mock `./today`; one tick throws; the next publishes); check that it fails with the two calls swapped, then restore · Test: `src/platform/useLocalToday.tickOrder.test.tsx`

## 8. Documents and handoff

- [x] 8.1 Correct the `CHECK` bullet of `DATA_MODEL.md` "Built in migration 1" (the date check from year 0001; an older version 1 file is refused); add to the decision log in `docs/context.md` one row, status "Lead default, not an owner decision", saying that migration 1 changed in place before real data, and that a version 1 file made before the date check is refused at open with `version 1 made before the date check` and removed by uninstalling the app; remove `data` from the planned list in `.dev/project.md` Architecture. Check: criterion `documents-match-schema`
- [x] 8.2 Run `npm run typecheck`, `npm test -- --maxWorkers=1` with Node 24.24.0, `node .github/pr-naming/standard.cjs check --branch 'fix/storage-guards' --title '<title>'`, compare `shasum -a 256 prototype/lam-dem.html` with `README.md`, and check the staged file list. Check: all exit 0
- [ ] 8.3 Device session (one build, one emulator): follow criterion `device-suite-run`; record the log file name (not its directory), the exit code, the five process numbers, the `sqlite` version line, both `verified` lines, the two grep counts of step 2, the migration journal size, the `spill-check` line, and the exit 0 of a second run of the script in the same session without reinstalling, in the PR body. Check: criteria `device-suite-run` and `device-spill-observed`

---

## Notes

- Every replay in `proposal.md` ran in a scratch copy outside the repository with Node 24.24.0 and one Jest worker; nothing ran on Android. The critique's runs are cited as the critique's.
- Only Android can prove: that expo-sqlite's SQLite enforces the `date()` `CHECK`, that closing a broken expo connection with an open transaction and reopening works, that a kill inside migration 1 rolls back on the device file system, and that `cache_size = 1` spills pages to the main file on the device.
- Merge order: this change merges before any `record-entry-ledger` build runs on a device.
- Command criteria of rev 2 run on macOS (bash) on this branch before any code: pass now: `existing-tests-unchanged`, `lone-surrogate-needs-no-engine-feature`, `spec-states-resolve-rule`, `scanner-existing-callers-unchanged` (29 tests), `scope-untouched`; fail until the work is done: `setup-doc-names-the-device-cases` (exit 1), `documents-match-schema` (exit 1), `device-suite-five-phases-on-node` (exit 0, but the test is skipped, so the `✓` line is missing). The criteria that pass now are guards: they fail when a later edit breaks them.
- A run "with <file> of main" (rev 3) happens in a scratch copy of the head outside the repository: a new empty directory D, `git archive HEAD | tar -x -C D`, an installed `node_modules` linked at `D/node_modules`, `git show 8cba3e9:<file> > D/<file>`, the same jest command with `--maxWorkers=1` inside D, then D deleted; the tester's worktree is not edited, because a tester may write only under `.orpus/reports/`.
- Apply base: d2b45da7a7ed7c1f68d2c76ae97de173f00b0470
- Mode: tdd
- Test command: npm test -- --maxWorkers=1
- Review: external (the Orpus tester and reviewer judge the PR against contract storage-guards rev 3)
- Divergence: task 1.2 leaves the runner header comment as it is: it stays true with the check, and the comment rule of dev-workflow forbids rewording a comment.
- Task 1.2: the seeded run of 150 runs measured 194 silent `BEGIN`, 67 silent `COMMIT`, 162 silent `ROLLBACK`, 168 throwing `inTransaction()`, 145 failed opens, 138 failed closes, 198 entries, 128 IDs committed later; it took 26 s on a machine with load average 82 and is I/O bound (`synchronous = EXTRA`), so the 30 s limit of the criterion is tight only on a loaded machine.
- Probe 2.1: `src/data/migrations.ts:18`: removed `AND date(localDate) IS localDate` -> `migration 1 stores only a real calendar date in YYYY-MM-DD from year 0001` fails
- Probe 2.2: `src/data/migrations.ts:114`: skipped the read-back call -> `a statement of migration 1 that silently does nothing leaves version 0 and the retry migrates` fails
- Probe 2.3: `src/data/migrations.ts:66`: the date-check reading always true -> `a version 1 file made before the date check is refused at open and left unchanged` fails
- Divergence: task 2.3 keeps the `MIGRATION_1` text of 8cba3e9 in `src/data/testing/migration1BeforeDateCheck.ts` (array body identical to `git show 8cba3e9:src/data/migrations.ts` lines 11 to 32), imported by the test and by the guard case of task 6.1, instead of one literal in each file.
- Probe 3.1: `src/data/entryRepository.ts:185`: dropped the currency test of `monthTotals` -> `a date that is no real day is refused by SQL, and a stored one or another currency is reported by entry ID` fails
- Task 3.1 created `src/data/testing/storageGuardCases.ts` and `src/data/storageGuards.node.test.ts` with the first guard case; task 6.1 adds the other three. The helpers of `storageSuite.ts` are not exported, and exporting them would change shared-suite lines (criterion `suite-files-not-loosened`), so the guard module has its own small helpers.
- Probe 4.1: `src/data/entryRepository.ts:193`: one event-loop turn before the write job is queued -> `a resolve or month read sent directly after a create runs after it` fails
- Task 4.1 deleted the header comment of `src/data/entryRepository.ts`: it said the hash runs before the job, which is no longer true, and the comment rule says delete, not reword.
- Probe 5.1: `src/shared/rules/entry.ts:66`: the surrogate test never runs -> `checkDescription refuses a lone surrogate and keeps whole emoji` fails
- Task 6.1: the three added guard cases passed on their first run, as planned: tasks 1.2, 2.3 and 5.1 built the behavior, and the cases carry the same checks to the device. The fault runs of the handoff show that they fail with the files of main. No probe: the task changes only test code under `src/data/testing`.
- Task 6.2 deleted the header comment of `src/data/testing/deviceSuite.ts` (it described three phases); `docs/setup.md` describes the phases (task 6.4). No probe: the task changes only test code under `src/data/testing`.
- Probe 6.3: `scripts/device-storage-suite.sh:101`: the size comparison never fails -> `fails a spill pause when the database file did not grow and goes on when it did` fails
- Task 6.3: after RED, one line of the fake adb in the new test changed (it took the file name from the last argument instead of a pattern on `$*`, which did not work); no assertion changed.
- Probe 7.1: `src/testing/storageImports.ts:56`: the non-null mark is no longer removed -> `require!('expo-sqlite')` fails
- Task 7.2: with the two calls of the tick swapped in `src/platform/useLocalToday.ts`, the new test fails (expected `2027-05-22`, received `2027-05-21`); the file was restored with `git checkout --`. The task adds a test only, so it has no probe of its own.
- Companion skills: loaded none; not installed react-native-skills, react-patterns (task 7.2 is one hook test, written to the patterns of `src/platform/useLocalToday.test.tsx`)
### Reconciliation: Phase 6 (2026-12-30)
**Planned tasks**: 4
**Completed**: 4
**Discovered tasks**: None
**Risks identified**: the spill and the migration kill are proven on Node only until the tester's device session
**Plan adjustments**: None
### Reconciliation: Phase 7 (2026-12-30)
**Planned tasks**: 2
**Completed**: 2
**Discovered tasks**: None
**Risks identified**: None
**Plan adjustments**: None
### Reconciliation: Phase 5 (2026-12-30)
**Planned tasks**: 1
**Completed**: 1
**Discovered tasks**: None
**Risks identified**: None
**Plan adjustments**: None
### Reconciliation: Phase 4 (2026-12-30)
**Planned tasks**: 1
**Completed**: 1
**Discovered tasks**: None
**Risks identified**: a hash that never settles now holds the queue (accepted in design.md item 4)
**Plan adjustments**: None
### Reconciliation: Phase 3 (2026-12-30)
**Planned tasks**: 1
**Completed**: 1
**Discovered tasks**: None
**Risks identified**: None
**Plan adjustments**: None
### Reconciliation: Phase 2 (2026-12-30)
**Planned tasks**: 3
**Completed**: 3
**Discovered tasks**: None
**Risks identified**: None
**Plan adjustments**: None
### Reconciliation: Phase 1 (2026-12-30)
**Planned tasks**: 2
**Completed**: 2
**Discovered tasks**: None
**Risks identified**: the seeded run is I/O bound and near its 30 s limit on a heavily loaded machine
**Plan adjustments**: None
- Contract storage-guards rev 3 was accepted by the tester (28 criteria, digest 7db776c699e173a53b1da0e2f05fdac1b36c2346f32c36a448e3d5a06edb6f84).
- Task 8.2 on d706d93 with Node 24.24.0: `npm run typecheck` exit 0; `npm test -- --maxWorkers=1` 64 suites, 204 tests passed, the three zone runs passed, exit 0 (the seeded run took 6 s); `dev-spec validate storage-guards` 3 specs passed; the naming check passed for `fix/storage-guards` and `fix(data): close the storage gaps before entries are saved`; the prototype digest equals the README; no change under `prototype/` or `.github/`. Command criteria: `existing-tests-unchanged`, `lone-surrogate-needs-no-engine-feature`, `spec-states-resolve-rule`, `scanner-existing-callers-unchanged` (57 tests), `setup-doc-names-the-device-cases`, `documents-match-schema`, `device-suite-five-phases-on-node` (the ✓ line) and `scope-untouched` pass.
- Task 8.3 stays open: the device session belongs to the tester (criteria `device-suite-run` and `device-spill-observed`); no Gradle build or emulator ran here.
### Reconciliation: Phase 8 (2026-12-30)
**Planned tasks**: 3
**Completed**: 2
**Discovered tasks**: None
**Risks identified**: the device criteria are untested until the tester's session
**Plan adjustments**: None
- Fault runs on the committed head, one at a time, each restored with `git checkout --` and followed by an empty `git status --short`: the runner of main fails the 3 tests of `runner.beginCheck.test.ts` and the seeded run (97 violations); the repository of main fails `a resolve or month read sent directly after a create runs after it` (and the bad-day guard case); the migrations of main fail the date check, silent statement and old schema tests; the scanner of main fails 23 of the 28 tests of `storageImports.syntax.test.ts`; the swapped tick order fails `schedules the next minute before it reads today, so a tick whose reading throws does not stop the timer`.
- Archived with `--force` on the coordinator's instruction while task 8.3, the tester's device session, is still open.
- Verified: Incomplete d706d93 `npm test -- --maxWorkers=1` - every test passed; task 8.3 (the device session for `device-suite-run` and `device-spill-observed`) waits for the tester
