# Tasks: storage-guards

## Progress: [0/18]

## 0. Contract

- [ ] 0.1 After the lead approves this revision, propose the contract from `.dev/changes/storage-guards/criteria.draft.json` (22 criteria) with `orpus contract propose --id storage-guards --branch fix/storage-guards --file <criteria> --owner-review --risk money --risk schema --risk data-migration`, after a `--dry-run`; wait for the tester's ACCEPT. Check: `orpus contract show storage-guards` shows the ACCEPT ack

## 1. Runner (F1, tests first)

- [ ] 1.1 In `src/data/testing/faultDriver.ts` add a count of consumed faults per kind (statement match and mode, `inTransaction`, open) and a close fault (`failClose(times)`); keep every existing method and its behavior. Write `src/data/sqlite/runner.beginCheck.test.ts` (silent `BEGIN` and a throwing `inTransaction` after a resolved `BEGIN`, through the runner and through the opener) and `src/data/sqlite/runner.silentFaults.node.test.ts` (seed 20271230, mulberry32, at least 150 runs, no timers; faults: silent `BEGIN`/`COMMIT`/`ROLLBACK`, throws on the inserts and `COMMIT`, throwing `inTransaction()`, failed open, failed close; 0 violations and the minimum fired counts of the criterion); see both fail on the runner of `main` · Test: `src/data/sqlite/runner.beginCheck.test.ts`, `src/data/sqlite/runner.silentFaults.node.test.ts`, `src/data/testing/testDrivers.test.ts` unedited
- [ ] 1.2 Add the `inTransaction()` check after `BEGIN IMMEDIATE` in `src/data/sqlite/runner.ts`; update the runner header comment; make only the edits named in `proposal.md` Constraints in `src/data/sqlite/runner.test.ts` and `src/data/openDatabase.subscribers.test.ts` · Test: `src/data/sqlite/runner.test.ts`, `src/data/openDatabase.subscribers.test.ts`

## 2. Migration 1 (F3, S2, S6, M1)

- [ ] 2.1 Write `src/data/migrations.dateCheck.test.ts`, then add the date `CHECK` with `localDate >= '0001'` to `localDate` in `MIGRATION_1` (`src/data/migrations.ts`) · Test: `src/data/migrations.dateCheck.test.ts`
- [ ] 2.2 Write `src/data/migrations.silentStatements.test.ts` (one run each for a silent `BEGIN IMMEDIATE`, `CREATE TABLE mutation`, `CREATE INDEX entry_month_order` and `PRAGMA user_version = 1`), then let `migrate` read back `user_version` 1, both tables and the index before `COMMIT` and throw `MigrationError` when one is missing · Test: `src/data/migrations.silentStatements.test.ts`, `src/data/migrations.test.ts` unedited
- [ ] 2.3 Write `src/data/migrations.oldSchema.test.ts` (a file made with the `MIGRATION_1` text of `main`, written as a literal in the test, plus a row dated `19/05/2027`; bytes compared before and after), then let `checkSchema` read `instr(sql, 'date(localDate)')` of `entry` for version 1 and return `failed` with `version 1 made before the date check` · Test: `src/data/migrations.oldSchema.test.ts`; `src/data/openDatabase.test.ts` and `src/data/kill.node.test.ts` pass unedited

## 3. Month reads (F3, S5)

- [ ] 3.1 Replace `monthBounds` in `src/data/entryRepository.ts` with the prefix range for `listMonth`, `monthTotals` and `checkMonthTotal`; let `monthTotals` read `localDate` and `currency` and report a row with an invalid date or another currency by ID · Test: `src/data/storageGuards.node.test.ts` (case "a date that is no real day is refused by SQL, and a stored one or another currency is reported by entry ID", with the overflow part); existing month cases in `src/data/storageSuite.node.test.ts` pass unedited

## 4. Call order (F2, S1)

- [ ] 4.1 Write `src/data/entryRepository.callOrder.test.ts` (resolve directly after a create; after a create refused for amount 0; `listMonth` directly after a create), then move the hash of `createEntry` inside its write job, before the receipt lookup, keeping the hash failure results · Test: `src/data/entryRepository.callOrder.test.ts`; the hash failure case in `src/data/storageSuite.node.test.ts` passes unedited

## 5. Description rule (F7)

- [ ] 5.1 Write `src/shared/rules/description.surrogate.test.ts`, then add `lone-surrogate` to `DescriptionResult` and `checkDescription` in `src/shared/rules/entry.ts` (UTF-16 loop, before the length) and to `CreateRefusal` in `src/data/entryRepository.ts` · Test: `src/shared/rules/description.surrogate.test.ts`, `src/shared/rules/entry.test.ts` unedited

## 6. Guard cases and device suite (F4, S7)

- [ ] 6.1 Create `src/data/testing/storageGuardCases.ts` (`GUARD_CASES`: broken connection replaced; bad day, currency and overflow; half an emoji) and `src/data/storageGuards.node.test.ts`, which runs each as one Jest test of the same name · Test: `src/data/storageGuards.node.test.ts`
- [ ] 6.2 Let `openSuiteDatabase` in `src/data/testing/storageSuite.ts` take `migrationHooks`; add `kill-inside-migration-1` and `kill-before-commit-spilled` to `DEVICE_ONLY_CASES` (`src/data/testing/storageSuite.ts:19`), and count `GUARD_CASES` in the expected total of `src/data/testing/deviceSuite.test.ts:79`. In `src/data/testing/deviceSuite.ts` run `GUARD_CASES` in phase 1 and add phase 3 (`PAUSE inside-migration-1` from a migration `beforeCommit` hook on `storage-suite-kill-migration.db`), phase 4 (a raw driver reads version 0 and no table and is closed before the opener starts, because expo-sqlite shares one handle per name; then the spill job on `storage-suite-kill-spilled.db`: commit 300 filler rows of 1,000 bytes, `PRAGMA cache_size = 1`, then one write job that updates every filler row, inserts 1,000 rows, an entry and a receipt, and logs `PAUSE before-commit-spilled grow-past=<page_count * page_size before BEGIN> file=storage-suite-kill-spilled.db` before `COMMIT`) and phase 5 (filler rows equal the committed ones, no entry or receipt, `integrity_check` ok, summary) · Test: `src/data/testing/deviceSuite.test.ts` ("runs every case in five phases across four kills")
- [ ] 6.3 In `scripts/device-storage-suite.sh`, for a `PAUSE` line with `grow-past=<n> file=<name>`, read the size of `files/SQLite/<name>` and of its `-journal` with `run-as ... stat -c %s`, print both, and fail naming the pause unless the file is larger than `n` and the journal is not empty; other `PAUSE` lines behave as before · Test: `scripts/device-storage-suite.spill.test.ts`; `scripts/device-storage-suite.test.ts` unedited
- [ ] 6.4 Update `docs/setup.md` "Storage suite on Android": the device-only cases, five phases, four kills, the guard cases, the non-empty migration journal at `PAUSE inside-migration-1`, and the size check. Check: `grep -F kill-before-commit-spilled docs/setup.md` and a read-through against the script

## 7. Scanner and clock (U1, S3, U5)

- [ ] 7.1 Write `src/testing/storageImports.syntax.test.ts` (the 25 forms with a label each, static-only mode, the known limits), then replace the masking and patterns in `src/testing/storageImports.ts` with the `ts.createSourceFile` walk, removing wrappers from the callee and the argument and accepting `require.context`, `require.unstable_importMaybeSync` and `require.resolveWeak` · Test: `src/testing/storageImports.syntax.test.ts`; existing boundary tests unedited
- [ ] 7.2 Write `src/platform/useLocalToday.tickOrder.test.tsx` (mock `./today`; one tick throws; the next publishes); check that it fails with the two calls swapped, then restore · Test: `src/platform/useLocalToday.tickOrder.test.tsx`

## 8. Documents and handoff

- [ ] 8.1 Correct the `CHECK` bullet of `DATA_MODEL.md` "Built in migration 1" (the date check from year 0001; an older version 1 file is refused); add to the decision log in `docs/context.md` one row, status "Lead default, not an owner decision", saying that migration 1 changed in place before real data, and that a version 1 file made before the date check is refused at open with `version 1 made before the date check` and removed by uninstalling the app; remove `data` from the planned list in `.dev/project.md` Architecture. Check: criterion `documents-match-schema`
- [ ] 8.2 Run `npm run typecheck`, `npm test -- --maxWorkers=1` with Node 24.24.0, `node .github/pr-naming/standard.cjs check --branch 'fix/storage-guards' --title '<title>'`, compare `shasum -a 256 prototype/lam-dem.html` with `README.md`, and check the staged file list. Check: all exit 0
- [ ] 8.3 Device session (one build, one emulator): follow criterion `device-suite-run`; record the log name, the exit code, the five process numbers, the migration journal size and the spill sizes in the PR body. Check: criteria `device-suite-run` and `device-spill-observed`

---

## Notes

- Every replay in `proposal.md` ran in a scratch copy outside the repository with Node 24.24.0 and one Jest worker; nothing ran on Android. The critique's runs are cited as the critique's.
- Only Android can prove: that expo-sqlite's SQLite enforces the `date()` `CHECK`, that closing a broken expo connection with an open transaction and reopening works, that a kill inside migration 1 rolls back on the device file system, and that `cache_size = 1` spills pages to the main file on the device.
- Merge order: this change merges before any `record-entry-ledger` build runs on a device.
