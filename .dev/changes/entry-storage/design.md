# Design: entry-storage

## Overview

`data` owns one SQLite connection, reached through one opener per JavaScript context. Every call goes through one FIFO queue. Writes use an own runner that replaces a broken connection before the next job. Migration 1 creates `entry` and `mutation`. The repository offers create, resolve and two month reads. A shared suite proves the same cases on `node:sqlite` and on expo-sqlite.

## Components

| Module | Responsibility |
|---|---|
| `src/data/sqlite/driver.ts` | `SqlDriver`: `exec(sql)`, `run(sql, params)`, `get(sql, params)`, `all(sql, params)`, `inTransaction()`, `close()`, all async. No expo or Node import |
| `src/data/sqlite/expoDriver.ts` | `openExpoDriver(name)`: `openDatabaseAsync(name)`, mapped to `execAsync`, `runAsync`, `getFirstAsync`, `getAllAsync`, `isInTransactionAsync`, `closeAsync`. No transaction helper, no `useNewConnection` |
| `src/data/sqlite/queue.ts` | `createQueue()`: FIFO; a job starts after the previous one settles, whatever its result. Close is a queued job |
| `src/data/sqlite/runner.ts` | `writeJob(driver, work, hooks?)` → `{ status: 'committed', value } \| { status: 'not-committed', error } \| { status: 'unknown', error }`, plus `broken: boolean`; a not-committed or unknown result may carry `details` (a ROLLBACK or close error after the first one). `hooks` (`beforeCommit`, `afterCommit`) exist for the kill cases only and default to none |
| `src/data/sqlite/connection.ts` | `openConnection(openDriver)`: pragmas outside a transaction and their read-back; closes the driver on any failure |
| `src/data/migrations.ts` | `checkSchema` and `migrate`: reads `user_version` and the table list; 0 with no table → migration 1 in one write job with `quick_check` and `foreign_key_check`; 1 with both tables → ready; above 1 → too new; anything else → failed. Writes nothing in the refusing cases |
| `src/data/openDatabase.ts` | `createDatabaseOpener(openDriver, options)` → `{ getState(), subscribe(listener), retry(), settled(), write(work, hooks?), read(work), close(), repository }` with states `opening \| ready \| failed (error) \| too-new (version) \| closed`. `write` gives `not-committed` (`OpenerNotReadyError`) outside `ready` and replaces a broken connection in the same queue slot; `read` rejects outside `ready`; `close()` is a queued job that ends in `closed`; `settled()` resolves with the state after every job queued so far. Imports no expo package, so Jest can load it without the expo-sqlite mock |
| `src/data/ledgerDatabase.ts` | `ledgerDatabase()` creates the opener once per JavaScript context on `globalThis.__tallybookLedgerDatabase` with `openExpoDriver('tallybook.db')`, `readToday`, `newOperationId` and `sha256Hex`. A separate module because expo-sqlite imports `expo-asset`, which Jest cannot resolve (it is nested under `expo`); tests that load it mock `./sqlite/expoDriver` |
| `src/data/commandDigest.ts` | `createEntryDigestText(command)` = `JSON.stringify(['create-entry', 1, null, null, kind, amount, 'VND', categoryCode, localDate, description.normalize('NFC')])` — command type, version, target ID, expected revision, user fields |
| `src/data/decodeEntry.ts` | Pure row decoder: `amount === null` (failed SQL guard) is a problem, never a number |
| `src/data/entryRepository.ts` | `createEntry`, `resolveOperation`, `listMonth`, `monthTotals` |
| `src/platform/operationId.ts` | `newOperationId()` = expo-crypto `randomUUID()`, checked against the version 4 form |
| `src/platform/sha256.ts` | `sha256Hex(text)` = expo-crypto `digestStringAsync(CryptoDigestAlgorithm.SHA256, text)` (lowercase hex by default; Android `CryptoModule.kt` hashes the UTF-8 bytes) |
| `src/data/testing/*` | `nodeDriver.ts` (`node:sqlite`, `enableForeignKeyConstraints: false`, `timeout: 0` written out although it is the default (replay: `PRAGMA busy_timeout` reads 0 and a locked `BEGIN IMMEDIATE` fails within 1 ms), so it matches expo-sqlite, which sets no busy timeout; yields with `setImmediate`), `cachedFactory.ts` (returns the same handle for a name that is still open, reference-counted close, like expo-sqlite), `faultDriver.ts` (throws on a chosen statement or `inTransaction`, before or after running it), `storageSuite.ts`, `deviceSuiteEntry.tsx`, `killChild.fixture.ts` |

## Schema (migration 1)

```sql
CREATE TABLE entry (
  id TEXT PRIMARY KEY NOT NULL,
  seq INTEGER NOT NULL UNIQUE CHECK (typeof(seq) = 'integer' AND seq >= 1),
  kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
  amount INTEGER NOT NULL CHECK (typeof(amount) = 'integer' AND amount BETWEEN 1 AND 9007199254740991),
  currency TEXT NOT NULL,
  categoryCode TEXT NOT NULL,
  localDate TEXT NOT NULL,
  description TEXT NOT NULL,
  createdAt INTEGER NOT NULL,
  revision INTEGER NOT NULL CHECK (typeof(revision) = 'integer' AND revision >= 1)
) STRICT;
CREATE INDEX entry_month_order ON entry (localDate DESC, seq DESC);
CREATE TABLE mutation (
  operationId TEXT PRIMARY KEY NOT NULL,
  commandType TEXT NOT NULL,
  commandDigest TEXT NOT NULL,
  resultId TEXT NOT NULL,
  committedAt INTEGER NOT NULL
) STRICT;
PRAGMA user_version = 1;
```

- `seq` = `max(seq) + 1` inside the write job; reuse after deleting the newest row cannot reorder live rows.
- `id` = a version 4 UUID from `newOperationId()`, generated inside the job after the receipt lookup.
- `description` is stored as typed, `''` when empty (decision log); only the digest uses NFC.
- `commandDigest` = SHA-256 of the digest text, so the receipt keeps no amount or note.
- `commandType` = `create-entry`; later `update-entry`, `delete-entry`, budget and plan commands.
- `createdAt` is wall-clock milliseconds, for information only; order uses `seq`.
- `STRICT` refuses a value of another type; `CHECK` covers kind and ranges only.

## Connection settings

`PRAGMA foreign_keys = ON`, `PRAGMA synchronous = EXTRA`, then read back `foreign_keys` 1, `synchronous` 3, `journal_mode` `delete`. In DELETE mode the commit point is the removal of the journal; SQLite syncs the directory after that removal only at `EXTRA` (vendored `sqlite3.c`, `sqlite3OsDelete(..., pPager->extraSync)`). The opener sets no pragma that writes the file before the version is read.

## Runner

1. `BEGIN IMMEDIATE`. If it throws: read `inTransaction()`; true or a throw → broken. Result `not-committed`.
2. Work, then `beforeCommit` hook. If either throws (error A): read `inTransaction()`; a throw → broken. If false (SQLite already ended it, as on disk full), send no `ROLLBACK`. If true, `ROLLBACK`; if it throws, or `inTransaction()` is still true or throws → broken. Result `not-committed` with A.
3. `COMMIT`. If it throws: read `inTransaction()`; a throw → broken; if true, `ROLLBACK` and recheck as in 2. Result `unknown`.
4. After a resolved `COMMIT`: `inTransaction()` true or a throw → broken, result `unknown`. Then `afterCommit` hook and the result mapping; a throw there → `unknown`.
5. Broken: in the same queue slot, close the driver (a close error is kept as extra information), open a new one through `openConnection` and `checkSchema`. Success → `ready` on the new connection. Failure → opener `failed`; queued jobs end with `not-committed` (`storage-error`) for writes and `unknown` for resolves, without touching the old connection. The save's result stays as decided.

Reasons come only from this code path (`storage-error`, `device-error`, rule reasons); error messages are kept for logs, never parsed.

## Data flow: create

1. Caller calls `repo.createEntry({ operationId, kind, amount, categoryCode, localDate, description })`.
2. Outside the queue: `digest = await sha256Hex(createEntryDigestText(command))`; a throw leaves `digest` undefined.
3. The queue starts the write job. `BEGIN IMMEDIATE`.
4. `SELECT commandType, commandDigest, resultId FROM mutation WHERE operationId = ?`.
   - Found and `digest` undefined → `unknown`.
   - Found, same type and digest → read the entry with the guarded `CASE`: row → `committed` with it; no row → `committed`, `entry: null`, `deleted`; guard fails → `committed`, `entry: null`, `stored-value-problem`; the read throws → `unknown`. Nothing written.
   - Found, other digest or type → `not-committed`, `operation-reused`.
   - Not found and `digest` undefined → `not-committed`, `device-error`.
5. `today = clock()` (a throw → `device-error`). Validate: `checkEntryKind`, `checkAmount`, `parseLocalDate`, `checkEntryDate(date, { today })`, `checkCategoryForKind`, `checkDescription`.
6. Read the month's amounts of that kind with the guarded `CASE`; any `null` → `stored-value-problem` with the IDs; fold with `checkedSum`, then `checkedAdd` the new amount; not ok → `overflow`.
7. `id = newOperationId()` (a throw → `device-error`). Insert entry and receipt. `COMMIT` per the runner.

`resolveOperation(operationId)` is a queued read outside any transaction: a receipt → `committed` with the entry, or `entry: null` with the reason; a successful read without a receipt → `not-committed`; a throw or an opener that is not `ready` → `unknown`.

## Interface to record-entry

The app composition root calls `ledgerDatabase()`. The Ledger shows `opening` as loading, `failed` as an error with retry, `too-new` as an error without retry, and data only in `ready`. A draft and its operation ID live only while the form is open, in a store outside the form component, so a remount does not lose them. The ID is created with `newOperationId()` when the draft opens, never on tap or render, and Save is blocked while a write runs.

| Result | What record-entry does |
|---|---|
| `committed` with an entry | Close the form; show the Ledger of `monthOf(entry.localDate)`, reloading `listMonth` and `monthTotals` |
| `committed` with `entry: null`, `deleted` | Close the form; show the Ledger. The operation is done; never offer to save it again |
| `committed` with `entry: null`, `stored-value-problem` | Close the form; show the Ledger, which reports the problem with the entry ID |
| `not-committed` with a rule reason, `overflow` or `stored-value-problem` | Keep the form and draft, show the inline error, unlock; an edited draft takes a new ID |
| `not-committed` with `operation-reused` | A bug in the caller. Lock the form, call resolveOperation with the draft ID, close the form on committed (the stored entry shows in the Ledger) and never mint a new ID before that. A new draft, with a new ID, starts from the Ledger. When the form closes this way, tell the user that an earlier version was saved and show that entry, so that a changed amount is not lost without a word |
| `not-committed` with `storage-error` or `device-error` | Keep the draft and ID, show a retryable error; retry sends the same ID and values |
| `unknown` | Lock the fields, show "not sure it was saved" and offer only "try again", which calls `resolveOperation`. If the user leaves the locked form, the form calls resolveOperation once before it ends, and the Ledger reloads from storage on close (record-entry scope; not tested in this change) |
| `resolveOperation` → `committed` | As for `committed` above |
| `resolveOperation` → `not-committed` | Unlock; "try again" may send `createEntry` with the same ID and values |
| `resolveOperation` → `unknown` | Stay locked and keep offering "try again"; if the opener is `failed`, show its error and retry the opener first |
| A save that never settles | Show "still saving" and keep the form locked; no timeout turns it into `not-committed`. If the user leaves, the draft ends with the form; after a restart the Ledger shows the truth |
| Opener not `ready` | Save is disabled |

## How edit and delete fit without a migration

- `revision` exists from migration 1; update and delete take an expected revision and compare inside the job.
- Receipts are per operation with `commandType` and the digest slots for target ID and expected revision; `mutation` has no foreign key to `entry`, so a delete's receipt survives the row and answers `committed` with `deleted`.
- The runner takes any work function; a date edit runs the overflow fold on the destination month excluding the moved row and keeps its `seq`.
- A column can be added to a `STRICT` table, and new tables can reference `entry(id)`.

## Device procedure (tester, one emulator session, one build)

From a clean clone of the PR head, Node 24.24.0, `ANDROID_HOME` set:

1. In one shell: `export EXPO_PUBLIC_STORAGE_SUITE=1`, then `npm ci && npm run android:prebuild && npm run android:build && npm run android:verify`, recording both verified lines. The variable is exported for the build so that the release bundle is made with it set: the marker check then proves that the `__DEV__` gate, not a missing variable, keeps the suite out. The debug APK embeds no bundle, so nothing else changes. A normal build never sets it; `docs/setup.md` says so.
2. Control and marker in the release bundle: `unzip -p android/app/build/outputs/apk/release/app-release.apk assets/index.android.bundle > <tmp>/bundle`; `LC_ALL=C grep -a -c -F 'No transactions.' <tmp>/bundle` prints 1 or more; `LC_ALL=C grep -a -c -F tallybook-storage-suite <tmp>/bundle` prints 0.
3. `$ANDROID_HOME/emulator/emulator -avd Pixel_API_36 &`, then a bounded loop (for example 120 tries, 2 s apart) until `adb shell getprop sys.boot_completed` prints 1 (`adb wait-for-device` does not wait for boot), then `adb install -r android/app/build/outputs/apk/debug/app-debug.apk` and `adb reverse tcp:8081 tcp:8081`.
4. Second terminal: `EXPO_PUBLIC_STORAGE_SUITE=1 npx expo start --clear`.
5. `scripts/device-storage-suite.sh`. It:
   - runs `adb shell am force-stop com.kobiqx.tallybook` first, so no running copy of the app holds a suite database open while the files are removed;
   - runs `adb shell run-as com.kobiqx.tallybook sh -c "rm -f files/SQLite/storage-suite-*"` (the glob must expand inside `run-as`; a plain `run-as … rm -f files/SQLite/storage-suite-*` expands it in the outer shell as the shell user, does nothing and exits 0), then prints `ls -l files/SQLite`, so an aborted run leaves no phase behind;
   - runs `adb logcat -c` before the first launch, so no old pass or summary line can be read;
   - launches with `adb shell am start -n com.kobiqx.tallybook/.MainActivity` (the lead found that `monkey` launches nothing on this image);
   - follows `adb logcat -s ReactNativeJS` for `tallybook-storage-suite` lines and fails unless the first one is `tallybook-storage-suite start` and the first phase line is phase 1;
   - at each `PAUSE <phase>` line lists `files/SQLite` with sizes, reads the process ID with `pidof`, kills it with `adb shell run-as com.kobiqx.tallybook kill -9 <pid>`, falling back to `adb shell am force-stop com.kobiqx.tallybook`, prints the method, and starts the app again with `am start` unless Android already did;
   - waits for the next phase line and a process ID different from the old one, never counting launches;
   - exits 0 only after `tallybook-storage-suite summary: <n> passed, 0 failed`, and writes the full log to a file it names.
6. `adb shell run-as com.kobiqx.tallybook ls files/SQLite` prints a non-empty list without error text that includes `storage-suite-state.db`, and every name starts with `storage-suite-`.

Each pass line names its case exactly as the Jest test name of the shared case, or `operation-id-uuid-v4`, `digest-literal`, `kill-before-commit` and `kill-after-commit` for the device-only cases. `device-shared-suite` lists every required name.

The suite runs in three phases kept in `storage-suite-state.db`: phase 1 runs every shared case, then starts the kill-before-commit save and pauses before `COMMIT` (the listing shows a non-empty `-journal`); phase 2 checks it, then starts the kill-after-commit save and pauses after `COMMIT` (the suite database has a size above 0 and no `-journal`); phase 3 checks it and prints the summary. The suite's opener refuses any name that does not start with `storage-suite-`.

Measured by the lead on Pixel_API_36 (Android 16, Google Play image, release-keys) with a debug APK: `run-as … kill -9 <pid>` exits 0, `pidof` is empty 3 s later and Android did not restart the app, in two runs. `am force-stop` was not measured. No criterion depends on the method.

## Key decisions

See `proposal.md`, Decision Rationale, the failure table and the replays.
