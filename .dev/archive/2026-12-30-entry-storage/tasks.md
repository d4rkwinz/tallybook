# Tasks: entry-storage

## Progress: [20/20]

## 0. Contract and base (before any code)

- [x] 0.1 Propose the contract now, before PR 5 (`feat/money-date-rules`) merges (lead decision, 2026-12-30). Before any code, wait for the lead's go, then rebase `feat/entry-storage` on `main` and check every rules name of `proposal.md` Constraints against `main`. Propose the contract from `.dev/changes/entry-storage/criteria.draft.json` (42 criteria; state in the PR body the untested items listed in `proposal.md`) with `orpus contract propose --id entry-storage --branch feat/entry-storage --file <criteria> --owner-review --risk money --risk schema --risk data-migration`, after a `--dry-run`. Wait for the tester's ACCEPT. Check: `orpus contract show entry-storage` shows the ACCEPT ack
- [x] 0.2 `npx expo install expo-sqlite expo-crypto` with Node 24.24.0; confirm `~57.0.6` and `~57.0.4`. Check: criterion `dependency-pins-follow-sdk-57`; `npm run typecheck`

## 1. Driver, queue and runner (tests first)

- [x] 1.1 `src/data/sqlite/driver.ts`; test drivers `src/data/testing/nodeDriver.ts` (FKs off at open, `timeout: 0`, `setImmediate` between calls), `cachedFactory.ts` (same handle for an open name, reference-counted close), `faultDriver.ts` (throw on a statement or `inTransaction`, before or after running it) · Test: `src/data/sqlite/runner.test.ts`
- [x] 1.2 `src/data/sqlite/queue.ts` and `runner.ts`: FIFO, `BEGIN IMMEDIATE`, `ROLLBACK` only when began and open, first error, `unknown` from `COMMIT` on and for an open transaction after `COMMIT`, `broken` flag, optional hooks · Test: `src/data/sqlite/runner.test.ts` ("runs overlapping jobs one after another on the one connection", "rolls back only a transaction it began and keeps the first error", "reports unknown when COMMIT or a later step fails"; the first one also covers a queued close)
- [x] 1.3 Broken-connection replacement in the same queue slot, opener `failed` when the reopen fails, no job on the old connection · Test: `src/data/sqlite/runner.test.ts` ("replaces a broken connection before the next job")
- [x] 1.4 `src/data/sqlite/connection.ts`: `foreign_keys` ON, `synchronous` EXTRA, read back with `journal_mode` delete, close on failure · Test: `src/data/sqlite/connection.test.ts` ("sets foreign keys and synchronous EXTRA outside a transaction, reads them and journal_mode delete back, and fails when one does not read back")
- [x] 1.5 `src/data/sqlite/expoDriver.ts`: maps the driver to expo-sqlite async calls; no transaction helper, no `useNewConnection`. Check: the device suite; `grep -rnE "withTransactionAsync|withExclusiveTransactionAsync|useNewConnection" src` finds nothing

## 2. Migration and opener (tests first)

- [x] 2.1 `src/data/migrations.ts`: `checkSchema` (versions and tables) and migration 1 with `commandType`, `quick_check` and `foreign_key_check` in one write job · Test: `src/data/migrations.test.ts` ("an interrupted migration leaves version 0 and runs again", "refuses unknown schema versions without writing", "checks kind and the integer range only")
- [x] 2.2 `src/data/openDatabase.ts`: states, subscribe, close before `failed` or `too-new`, `retry()` only from `failed`, never deletes or recreates; tested on `cachedFactory` · Test: `src/data/openDatabase.test.ts` ("moves through its states, closes before failed or too-new, and retries once from failed", "opens a missing or empty file as new and keeps a version 1 database")
- [x] 2.3 `ledgerDatabase()` on a `globalThis` key · Test: `src/data/openDatabase.test.ts` ("ledgerDatabase returns one opener per JavaScript context", re-evaluating the module with `jest.isolateModules`)

## 3. Repository (tests first, in the shared suite)

- [x] 3.1 `src/platform/operationId.ts` and `src/platform/sha256.ts` over `expo-crypto` · Test: `src/platform/operationId.test.ts` ("passes the expo-crypto UUID through and refuses one that is not version 4"; mocks `randomUUID`, because the expo-crypto Jest mock returns `undefined`)
- [x] 3.2 `src/data/commandDigest.ts` (NFC for the digest only) · Test: `src/data/commandDigest.test.ts` ("is stable for one command and changes with each user field", literal `c50431df035eb24d0e1568f5b5c54b59f19ed2f444b7c438d402fda57ea2660b` with `node:crypto`)
- [x] 3.3 `src/data/decodeEntry.ts` · Test: `src/data/decodeEntry.test.ts` ("reports a guarded or non-integer amount instead of a number")
- [x] 3.4 `src/data/testing/storageSuite.ts` with the shared cases whose names `device-shared-suite` lists (each name equal to its Jest test name), plus the device-only cases `operation-id-uuid-v4`, `digest-literal`, `kill-before-commit` and `kill-after-commit`; and `src/data/storageSuite.node.test.ts`, which runs each shared case as one Jest test of the same name on a fresh temporary directory, plus the Node-only test "a locked database refuses the save without breaking the connection". Out-of-range values are written as SQL literals, never as JavaScript numbers · Test: `src/data/storageSuite.node.test.ts`
- [x] 3.5 `src/data/entryRepository.ts`: `createEntry` (hash before the job, receipt first, `committed` with `entry | null`, `unknown` after a found receipt), `resolveOperation` (three results), `listMonth`, `monthTotals`; clock, ID source and hash injected · Test: `src/data/storageSuite.node.test.ts`

## 4. Process death on Node

- [x] 4.1 `src/data/testing/killChild.fixture.ts` (runs the real repository and `SIGKILL`s itself at a hook) and `src/data/kill.node.test.ts`, which runs it in a child Jest process with `--runInBand` and checks the database after the kill · Test: `src/data/kill.node.test.ts` ("a process killed before COMMIT stores nothing and the retry stores one entry", "a process killed after COMMIT keeps one entry and the retry returns it", "a process killed during migration 1 leaves version 0 and the next open migrates")

## 5. Device half

- [x] 5.1 `src/data/testing/deviceSuiteEntry.tsx` (runs the cases on `openExpoDriver` with names prefixed `storage-suite-`, logs `tallybook-storage-suite` lines, three phases in `storage-suite-state.db`) and the gate in `index.ts` (`if (__DEV__ && process.env.EXPO_PUBLIC_STORAGE_SUITE === '1')`, with `require` so nothing is hoisted). Check: `ci-android-debug-build` and `device-shared-suite`
- [x] 5.2 `scripts/verify-apk.sh`: release bundle must be present, non-empty and free of `tallybook-storage-suite`, read into a temporary file that the script removes, no search from a pipe and no `| grep` text anywhere (`mismatch release:storage-suite`; a missing entry still prints `mismatch release:bundle`); empty stderr on success. `scripts/verify-apk.test.ts` stays unchanged and green · Test: `scripts/verify-apk.suite.test.ts` ("fails when the release bundle holds the storage suite or cannot be read", with a bundle above 1 MiB holding NUL bytes and the marker in its first bytes; timeout of 60 s or more)
- [x] 5.3 `scripts/device-storage-suite.sh` (bash 3.2): `run-as … sh -c "rm -f files/SQLite/storage-suite-*"` then `ls -l`, `adb logcat -c`, `am start`, require `tallybook-storage-suite start` then phase 1, listing and `run-as … kill -9` (fallback `am force-stop`) at each `PAUSE`, wait for the next phase line and a changed process ID, summary, log file. Check: `bash -n` and the tester's device run

## 6. Docs

- [x] 6.1 `TECHSTACK.md` deviation from `withExclusiveTransactionAsync` and why; `docs/context.md` two decision-log rows (own runner; `synchronous` EXTRA with DELETE); `DATA_MODEL.md` built schema (`seq`, `STRICT`, `CHECK` for kind and amount range only, category codes not `CHECK`s, description `NOT NULL`, `commandType`, SHA-256 digest, receipts without a foreign key); `docs/setup.md`: dependency versions equal to `npm ls expo-sqlite expo-crypto`, the intro line and the `android:verify` paragraph (`mismatch release:storage-suite`) updated, the device procedure of `design.md` (boot loop, `logcat -c`, `am start`), and why the tester exports `EXPO_PUBLIC_STORAGE_SUITE=1` for the release build (to prove the `__DEV__` gate) while a normal build never sets it; `.dev/project.md` state and `src/data`. Check: relative links resolve; `shasum -a 256 prototype/lam-dem.html` equals the README digest

---

## Notes

- Done in code; the device criteria (`device-shared-suite`, `device-kill-cases`) and the CI checks wait for the tester. Tasks 3.4 and 3.5 share one commit, because the suite is the repository's test. `ledgerDatabase()` lives in `src/data/ledgerDatabase.ts`, so `openDatabase.ts` imports nothing from expo.
- Gates before `[PR ready]`: `npm run typecheck`, `npx jest --maxWorkers=2`, `node .github/pr-naming/standard.cjs check --branch 'feat/entry-storage' --title 'feat(data): store entries in SQLite without loss or duplicates'`.
- The dev runs no Gradle and no emulator; the two device criteria wait for the tester's machine slot.
- After PR 6 merged: the save clock is `readToday` (a failing zone reading falls back to the default zone; `device-error` stays for no supported date), and `src/testing/indexStorageImports.test.ts` lets `index.ts` reach storage only through the suite gate. Fault probes in the worktree, one at a time and restored: a clock read once fails `reads today in the device zone at each save`; an unconditional `require`, an `import x = require` or an `import()` of `./src/data/ledgerDatabase` added to `index.ts` each fails `index.ts reaches storage only through the device suite gate`. The runner, queue and opener did not change after the earlier fault runs.

Verified: Complete e5aba42 `npm test -- --maxWorkers=2`
