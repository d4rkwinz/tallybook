# Codebase Analysis: storage-guards

Generated: 2026-12-30
Scope: close F1, F2, F3, F4, F7 and F9 of the PR 7 merge critique and U1 and U5 of the PR 6 merge critique before record-entry saves real entries.

## Code Facts
- [Direct] `main` holds PR 7 at `8cba3e9`, and this branch starts there — ran: `git log --oneline -5`; ran: `orpus team brief dev` (prints `commit 8cba3e9... origin/main`)
- [Direct] The runner ends a failed `BEGIN IMMEDIATE` as `not-committed` but does not check that a resolved one opened a transaction — `src/data/sqlite/runner.ts:61-65`
- [Direct] A resolved `BEGIN` that opened no transaction lets the inserts run in autocommit and stores an entry without a receipt: 29 violations in 150 seeded runs with the runner of `main`; 0 in 150 and 0 in 300 (seed 7) with the check — ran: `npx jest --maxWorkers=1 src/data/sqlite/runner.silentFaults.node.test.ts` in a scratch copy outside the repository, Node 24.24.0
- [Direct] With the check, exactly three tests fail: "runs overlapping jobs one after another on the one connection", "rolls back only a transaction it began and keeps the first error" and "a subscriber that throws changes neither the result of a save nor the state of the opener"; after 4 changed lines all 51 `src/data` tests pass — ran: `npx jest --maxWorkers=1 src/data` in the scratch copy
- [Direct] With the check, migration 1 under a silent `BEGIN` leaves version 0 and no table, the opener is `failed`, and `retry()` reaches `ready` — ran: scratch test in `src/data`
- [Direct] Migration 1 has no `CHECK` on `localDate` — `src/data/migrations.ts:10-30`
- [Direct] Month reads use `localDate BETWEEN 'YYYY-MM-01' AND 'YYYY-MM-31'` for `listMonth`, `monthTotals` and the overflow check of `createEntry` — `src/data/entryRepository.ts:101`, `src/data/entryRepository.ts:167`, `src/data/entryRepository.ts:255`, `src/data/entryRepository.ts:277`
- [Direct] `monthTotals` checks amount and kind only; `listMonth` rejects a non-VND currency and an invalid date through `decodeEntry` — `src/data/entryRepository.ts:271-296`, `src/data/decodeEntry.ts:53-60`
- [Direct] `GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]' AND date(localDate) IS localDate` refuses 2027-05-32, 2027-02-29, 2027-05-00, 2027-13-01, 2027-5-19, 19/05/2027 and a leading space, and accepts 2028-02-29; `quick_check` reports a bypassed row as `CHECK constraint failed in entry` with no ID — ran: an uncommitted `node:sqlite` script in a temporary directory outside the repository (SQLite 3.54.1)
- [Direct] With 10,000 rows: prefix month read 0.18 ms and `BETWEEN` 0.20 ms, both `SEARCH entry USING INDEX entry_month_order`; full scan for bad dates 4.4 ms (SQL) or 13.5 ms (JS parse); `quick_check` 8.4 ms, all on a laptop — ran: the same script
- [Direct] expo-sqlite 57.0.6 vendors SQLite 3.50.3 — ran: `grep "define SQLITE_VERSION " node_modules/expo-sqlite/vendor/sqlite3/sqlite3.h` in the scratch install
- [Direct] `createEntry` awaits the hash before it takes its queue slot, so a resolve sent after it can run first — `src/data/entryRepository.ts:188-196`; ran: scratch test (resolve `not-committed`, then create `committed`)
- [Direct] A pending-create map in the repository makes that resolve answer `committed`, and all 53 `src/data` tests pass — ran: scratch edit of `src/data/entryRepository.ts` (revision 1; revision 2 uses the hash inside the queue slot instead, lead decision 2)
- [Supported] With the hash inside the queue slot and no map, a resolve directly after a create answers `committed`, after a refused create `not-committed`, and `listMonth` after a create sees the entry; a hash that never settles then stops all storage — the critique of this proposal, S1 (`.team/critiques/storage-guards.md` in the main checkout, not in the repository), and `src/data/entryRepository.ts:188-196`
- [Supported] A file made with the old migration 1 opens `ready`, `listMonth('2027-05')` hides a row dated `19/05/2027`, and a row dated `2027-13-40` is accepted; `checkSchema` with `instr(sql, 'date(localDate)')` refuses it — the critique, M1, and `src/data/migrations.ts:61-78`
- [Direct] `DATA_MODEL.md` says dates are rules, not `CHECK`s — `DATA_MODEL.md:25`
- [Direct] The decision log in `docs/context.md` marks defaults that are not owner decisions in its first column, and says the app never wipes data — `docs/context.md:35-37`
- [Direct] `DEVICE_ONLY_CASES` feeds the expected total of the Node run of the device suite — `src/data/testing/storageSuite.ts:19`, `src/data/testing/deviceSuite.test.ts:79`
- [Direct] `docs/setup.md` steps 1 to 6 hold the one device procedure, with Metro started by `EXPO_PUBLIC_STORAGE_SUITE=1 npx expo start --clear` — `docs/setup.md:107-121`
- [Supported] A silent `CREATE TABLE mutation` or `PRAGMA user_version = 1` inside migration 1 commits a file that never opens, and a silent `CREATE INDEX` gives `ready` without the index — the critique, S6, and `src/data/migrations.ts:82-105`
- [Supported] Metro's dependency collector bundles `(require as any)(...)`, `(require)(...)`, `require!(...)`, `require.context`, `require.unstable_importMaybeSync` and `require.resolveWeak`, which the revision 1 scanner missed — the critique, S3
- [Direct] Only `src/testing/indexStorageImports.test.ts` names `ledgerDatabase` outside `src/data`, so no build opens `tallybook.db` — searched: `grep -rln ledgerDatabase src --include=*.ts --include=*.tsx`
- [Direct] The shared suite wraps every store driver in a fault factory, so a broken-connection case can run on the device — `src/data/testing/storageSuite.ts:53-72`
- [Direct] The device suite has three phases and two kills, and the host script handles every `PAUSE` line the same way — `src/data/testing/deviceSuite.ts:1-20`, `scripts/device-storage-suite.sh:132-165`
- [Direct] The opener passes `migrationHooks` to `migrate`, which accepts write hooks — `src/data/openDatabase.ts:112`, `src/data/migrations.ts:82`
- [Direct] On `node:sqlite` with `cache_size = 1`, a transaction that updates 300 rows of 1,000 bytes and inserts 1,000 more grows the file from 319,488 to 1,339,392 bytes before `COMMIT`, a second reader is refused with `database is locked`, and after SIGKILL the reopened file has the 300 committed rows, no new entry and `integrity_check` ok; with `cache_size = 2000` the file does not grow — ran: an uncommitted `node:sqlite` script that starts a child process and kills it with SIGKILL at the pause
- [Direct] `checkDescription` checks only the length — `src/shared/rules/entry.ts:49-54`
- [Direct] A loop over UTF-16 code units finds a lone surrogate in a cut emoji at either end and in reversed halves, and none in whole emoji, NFD text or an empty text — ran: `node -e` probe in the scratch copy
- [Direct] The scanner masks strings and comments by hand and matches three patterns — `src/testing/storageImports.ts:46-111`
- [Direct] A syntax-tree scanner with `ts.createSourceFile` passes all 91 tests of `src/testing`, `src/app` and `src/shared` unedited and the 21 new probes; the scanner of `main` fails 17 of the 21 probes — ran: `npx jest --maxWorkers=1 src/testing src/app src/shared` and the probe file in the scratch copy
- [Direct] `typescript` ~6.0.3 is a dev dependency — `package.json:41`
- [Direct] `useLocalToday` calls `scheduleNextMinute()` before `refresh()` in the tick — `src/platform/useLocalToday.ts:20-23`
- [Direct] A new test with `readToday` mocked to throw once passes, and fails alone when the two calls are swapped while the 19 other platform tests pass — ran: `npx jest --maxWorkers=1 src/platform` in the scratch copy, before and after the swap
- [Direct] `.dev/project.md` lists `data` among the planned boundaries — `.dev/project.md:44`

## Execution Flow
1. **Entry**: `src/data/entryRepository.ts:createEntry`: hashes the command, then `jobs.write(...)`
2. **Step**: `src/data/openDatabase.ts:write`: queues the job and calls `writeJob`
3. **Step**: `src/data/sqlite/runner.ts:writeJob`: `BEGIN IMMEDIATE`, the work, `COMMIT`; on `broken` the opener replaces the connection in the same slot
4. **Step**: `src/data/entryRepository.ts:listMonth` / `monthTotals`: read a month range and decode rows
5. **Step**: `src/data/migrations.ts:migrate`: migration 1 in one write job at open

## Affected Files
| File | Why |
|------|-----|
| `src/data/sqlite/runner.ts` | F1 check |
| `src/data/migrations.ts` | F3 date `CHECK` |
| `src/data/entryRepository.ts` | F3 month range and `monthTotals`; F2 guard; F7 reason |
| `src/shared/rules/entry.ts` | F7 rule |
| `src/data/testing/storageSuite.ts`, `deviceSuite.ts` | F4 cases and plumbing |
| `scripts/device-storage-suite.sh` | F4 size check |
| `src/testing/storageImports.ts` | U1 |
| `docs/setup.md`, `.dev/project.md` | F4 procedure, F9 |
| `DATA_MODEL.md`, `docs/context.md` | M2: date check and the decision-log row |
| `src/data/testing/faultDriver.ts` | S4: fired-fault counts and a close fault |

## Conventions to Follow
- Tests sit next to their code as `*.test.ts(x)`; `node:sqlite` tests end in `.node.test.ts` (`src/data/kill.node.test.ts`)
- Out-of-range values are written as SQL literals, never JavaScript numbers (`src/data/testing/storageSuite.ts`)
- Reasons come from the code path, never from error messages (`src/data/entryRepository.ts` header)
- Each device pass line names its case exactly as its Jest test (`docs/setup.md`, "Storage suite on Android")

## Tests Covering the Flow
- `src/data/sqlite/runner.test.ts`: queue, rollback, unknown after `COMMIT`, broken connection replaced
- `src/data/openDatabase.test.ts`, `openDatabase.subscribers.test.ts`: opener states and subscribers
- `src/data/migrations.test.ts`: migration 1 and schema checks
- `src/data/storageSuite.node.test.ts`: the shared cases on Node
- `src/data/kill.node.test.ts`: kills before and after `COMMIT` and during migration 1, on Node
- `src/data/testing/deviceSuite.test.ts`, `scripts/device-storage-suite.test.ts`: device phases on Node and the host script on a fake adb
- `src/testing/storageImports.test.ts`, `indexStorageImports.test.ts`, `src/app/App.test.tsx`: the boundary
- `src/platform/useLocalToday*.test.tsx`: the clock hook
