# Ledger Storage Specification

## Purpose

How the app keeps ledger entries on the device in SQLite: one connection with checked settings, one queue and an own transaction runner, migration 1, the database opener, and a create command that stores each entry once per operation ID and answers committed, not-committed or unknown. It also covers the month reads and the storage suite that runs on Node and on Android.

## Requirements

### Requirement: One owned connection with checked settings
The system SHALL keep exactly one SQLite connection to the ledger database, owned by `data`. Before any transaction it SHALL run `PRAGMA foreign_keys = ON` and `PRAGMA synchronous = EXTRA`, and read back `foreign_keys` 1, `synchronous` 3 and `journal_mode` `delete`; any other value SHALL fail the open. The journal mode stays SQLite's default `DELETE`: with one connection WAL gives no concurrency, and DELETE keeps the data in one file. `EXTRA` is required because in DELETE mode the commit point is the removal of the journal, which SQLite syncs to the directory only at `EXTRA`.

#### Scenario: Pragmas set outside a transaction and read back
- WHEN the connection is opened on a driver whose foreign keys start off
- THEN `foreign_keys` reads 1, `synchronous` reads 3 and `journal_mode` reads `delete` before the first `BEGIN`

#### Scenario: A setting that does not read back fails the open
- WHEN the driver reports `foreign_keys` 0, `synchronous` 2 or `journal_mode` `wal` after the pragmas
- THEN the opener state is `failed` and the connection is closed

### Requirement: One opener per process
The system SHALL expose the ledger database through one accessor, `ledgerDatabase()`, that creates the opener once per JavaScript context and returns the same opener afterwards, also after its module is evaluated again (Fast Refresh), by holding it on a key of `globalThis`. `ledgerDatabase()` lives in its own module, `src/data/ledgerDatabase.ts`, which builds the opener with the expo-sqlite driver on `tallybook.db`, `readToday`, `newOperationId` and `sha256Hex`; `src/data/openDatabase.ts` imports no expo package. `createDatabaseOpener` stays available for tests only.

#### Scenario: Two references share one opener and one queue
- WHEN `ledgerDatabase()` is called twice, also after the module is evaluated again in the same context
- THEN both calls return the same opener, the driver is opened once, and two overlapping saves sent through the two references run one after another and both commit

### Requirement: One queue and an own transaction runner
The system SHALL run all reads and writes on the connection through one in-process FIFO queue, one job at a time. A write job SHALL run `BEGIN IMMEDIATE`, its work, then `COMMIT`. On an error before `COMMIT` the runner SHALL send `ROLLBACK` only when this job's `BEGIN IMMEDIATE` succeeded and `inTransaction()` reports an open transaction, and SHALL report the first error. The code SHALL NOT call `withTransactionAsync` or `withExclusiveTransactionAsync` of expo-sqlite, and a work function SHALL use the driver only, never the repository or the queue. Result reasons SHALL come from the code path, never from parsing an error message.

#### Scenario: Overlapping jobs run one after another
- WHEN two write jobs are submitted without waiting, on a driver that yields between statements
- THEN the second job's `BEGIN IMMEDIATE` runs after the first job's `COMMIT`, and both jobs commit

#### Scenario: Close waits in the queue
- WHEN a close is submitted while a write job runs
- THEN it runs as a queued job after that job's `COMMIT`

#### Scenario: Reasons never come from messages
- WHEN a work error's message reads `operation-reused`, `overflow` or `database or disk is full`
- THEN the result is `not-committed` with `storage-error`, never that reason

#### Scenario: Locked database
- WHEN a second connection holds a write lock on the file (Node only; the busy timeout is 0 on both platforms)
- THEN a save gives `not-committed` with `storage-error`, no `ROLLBACK` is sent, the connection is kept, reads still work, and the same operation ID commits after the lock is released

#### Scenario: Rollback only of an own open transaction, first error kept
- WHEN the work of a job throws error A and the following `ROLLBACK` throws error B
- THEN the result is `not-committed` with error A
- WHEN `BEGIN IMMEDIATE` fails, or SQLite has already ended the transaction
- THEN no `ROLLBACK` is sent and the result is `not-committed`

### Requirement: Broken connection replaced
The system SHALL treat the connection as broken when `ROLLBACK` throws, when `inTransaction()` throws, when it still reports an open transaction after `ROLLBACK`, after a resolved `COMMIT` or after a failed `BEGIN`. In the same queue slot, before any other job, the runner SHALL close the connection and open a new one with the pragmas and the `user_version` read of the opener. If that fails, the opener state becomes `failed` and every queued job ends without touching the old connection. The result already decided for the save does not change.

#### Scenario: COMMIT and ROLLBACK both throw
- WHEN `COMMIT` throws without committing and the following `ROLLBACK` throws
- THEN the save is `unknown`, the connection is closed before any other job runs, the next job runs on a new connection, `resolveOperation` returns `not-committed`, a separate connection sees no entry and no receipt, and a new save commits

#### Scenario: Other broken states
- WHEN `COMMIT` resolves and `inTransaction()` then reports true, or `inTransaction()` throws after `COMMIT`
- THEN the save is `unknown` and the connection is replaced before the next job
- WHEN `BEGIN IMMEDIATE` throws while `inTransaction()` reports true or throws, or `inTransaction()` throws after a work error
- THEN no `ROLLBACK` follows the failed `BEGIN`, the save is `not-committed`, and the connection is replaced before the next job

#### Scenario: The new connection cannot be opened
- WHEN the connection is broken and the reopen fails
- THEN the opener state is `failed` and no queued job runs on the old connection

### Requirement: Three save results
The system SHALL end every write as `committed`, `not-committed` or `unknown`. An error thrown by `COMMIT`, or by anything after it in the same job, and a `COMMIT` that resolves while a transaction is still reported open, SHALL give `unknown`. `not-committed` from `createEntry` says that this attempt wrote nothing; only `not-committed` from `resolveOperation` clears an earlier `unknown`. `resolveOperation(operationId)` SHALL read the receipt through the same queue and return `committed` when it exists, `not-committed` only after a receipt read that succeeded outside any transaction and found nothing, and `unknown` when the read fails or the opener is not ready.

#### Scenario: COMMIT fails after the data is stored
- WHEN `COMMIT` succeeds in SQLite but the driver call then throws
- THEN the save result is `unknown`, and `resolveOperation` with the same ID returns `committed` with the one stored entry

#### Scenario: COMMIT fails before the data is stored
- WHEN `COMMIT` throws without committing
- THEN the save result is `unknown`, `resolveOperation` returns `not-committed`, and no entry or receipt is stored

#### Scenario: A failing resolve stays unknown
- WHEN an entry is stored and the receipt read throws
- THEN `resolveOperation` returns `unknown`, and `committed` once the driver works again
- WHEN the entry read throws after a matching receipt was found in `createEntry`
- THEN the create returns `unknown`, never `not-committed`

#### Scenario: Real engine failures
- WHEN `COMMIT` is refused by a deferred foreign key in the suite's own database
- THEN the save is `unknown`, `resolveOperation` returns `not-committed`, and the next save commits
- WHEN `max_page_count` is reached during a save
- THEN the save is `not-committed`, entries equal receipts, and the same operation ID commits after the limit is raised

### Requirement: Migration 1
The system SHALL create in migration 1 only the tables `entry` and `mutation` and set `PRAGMA user_version = 1` in one `BEGIN IMMEDIATE` transaction, after `PRAGMA quick_check` and `PRAGMA foreign_key_check` pass inside it. `entry` has `id`, a creation sequence `seq`, `kind`, `amount`, `currency`, `categoryCode`, `localDate`, `description`, `createdAt` and `revision`; `mutation` has `operationId`, `commandType`, `commandDigest`, `resultId` and `committedAt`, with no foreign key to `entry`. `CHECK` constraints SHALL cover only `kind` and the integer type and range of `amount`, `seq` and `revision`; category codes, the currency and the 9,999,999,999 ceiling are checked by the rules and the repository. Version 0 with no table SHALL be migrated, version 1 with both tables used as is; version above 1 SHALL give `too-new`; a negative version, version 0 with any table, or version 1 without both tables SHALL give `failed`; none of these writes. An empty file is a new database to SQLite and is migrated. The opener SHALL never delete, rename or recreate a database file.

#### Scenario: Interrupted migration runs again
- WHEN a statement after the DDL fails, or `COMMIT` and `ROLLBACK` of the migration both throw
- THEN `user_version` in the file is 0 and no table exists, and the retry reads version 0 from the file and migrates to version 1

#### Scenario: Unknown versions refused without writing
- WHEN a cleanly closed database has `user_version` 2
- THEN the opener state is `too-new` and the file bytes are unchanged
- WHEN a cleanly closed database has `user_version` -1, version 0 with a table, or version 1 without `mutation`
- THEN the opener state is `failed` and the file bytes are unchanged

#### Scenario: Checks cover kind and integer range only
- WHEN rows are inserted directly in SQL with kind `gift`, amount 0, amount 9,007,199,254,740,992, and category `unknown-code`
- THEN the first three are refused by a constraint and the fourth is accepted by SQL

### Requirement: Database opener states
The system SHALL expose from the opener the states `opening`, `ready`, `failed` and `too-new`, notify subscribers on each change, and offer `retry()` that runs the whole open again only from `failed`. It SHALL also offer `close()`, a queued job that closes the connection and ends in the state `closed`; `settled()`, which resolves with the state once every job queued so far has settled; `write(work, hooks)`, which runs a write job through the runner and gives `not-committed` when the state is not `ready`; and `read(work)`, which runs a read job and rejects when the state is not `ready`. Every path that ends in `failed` or `too-new` SHALL close its connection before the state changes; the first error is the one reported, and an error of that close is not kept. `closed` is final: an open queued before or after `close()`, also by `retry()`, does nothing once the state is `closed`. A subscriber that throws SHALL NOT change the result of a save or the state of the opener: each subscriber is called inside a guard, its error is reported with `console.error`, which cannot throw into the opener, and the other subscribers are still called. The opener is not connected to `App` in this change.

#### Scenario: Open, fail and retry with a cached handle
- WHEN the driver factory returns the same handle for a name that is still open, the first open fails and the retry succeeds
- THEN the states are `opening`, `failed`, `opening`, `ready`, and the failed connection is closed before the second open

#### Scenario: Retry is ignored outside failed
- WHEN `retry()` is called twice in a row from `failed`, or in `opening`, `ready` or `too-new`
- THEN the driver is opened once for the two calls, and not at all in the other states

#### Scenario: Missing, empty and current files
- WHEN the file is missing or has zero bytes
- THEN the opener ends in `ready` with `user_version` 1
- WHEN the file is a database at version 1 with both tables
- THEN it is used as is and keeps its rows

#### Scenario: A file that cannot be opened is kept
- WHEN the database file is not a SQLite database
- THEN the state is `failed`, the file bytes are unchanged and no other file is created in its place

#### Scenario: A subscriber that throws
- WHEN a subscriber throws on every state change and the connection breaks after `COMMIT` of a save
- THEN `createEntry` gives `unknown`, the opener reaches `ready` on a new connection, `resolveOperation` of the same ID gives `committed`, and the error is reported with `console.error`
- WHEN a subscriber throws on `ready` during a normal open
- THEN the opener stays `ready` on the same connection, the other subscribers are called, and a save commits

#### Scenario: Retry after close
- WHEN the opener is `failed`, and `close()` and then `retry()` are called without waiting
- THEN the opener ends in `closed` and opens no connection

### Requirement: Create an entry once per operation ID
The system SHALL let the create command take an operation ID, kind, amount, category code, local date and description, and SHALL compute before the job the SHA-256 (lowercase hex, injected hash function) of the digest string `["create-entry",1,null,null,kind,amount,"VND",categoryCode,localDate,description in NFC]`. Inside one write job it SHALL, in this order: look up the receipt of the operation ID; with the same digest return `committed` and write nothing; with another digest return `not-committed` with `operation-reused`; if the hash could not be computed, return `unknown` when a receipt exists and `not-committed` with `device-error` when none exists; else validate with `checkEntryKind`, `checkAmount`, `parseLocalDate`, `checkEntryDate` against a today read inside the job, `checkCategoryForKind` and `checkDescription`, check that the month total of that kind plus the amount is a safe integer, generate the entry ID, and insert the entry with the next `seq` (the stored maximum plus one; a stored `seq` that is not a safe integer, or whose successor would not be one, gives `not-committed` with `stored-value-problem` naming those entries), `revision` 1, currency VND and the description as typed, and the receipt with `commandType` `create-entry`. A clock or ID source that throws gives `not-committed` with `device-error`. In the app the clock SHALL be `readToday()` of `src/platform/today.ts`, read inside the job at each save, so the device zone of that moment decides the future-date check. A zone reading that fails SHALL fall back to the default zone of `Intl` inside `readToday()` and does not refuse the save; `device-error` remains for a clock that gives no supported date, which `readToday()` reports by throwing.

#### Scenario: Zone change between two saves
- WHEN the instant is 2027-05-19T20:00:00Z, a command for 2027-05-20 is saved through `ledgerDatabase()` while the device zone reads America/Los_Angeles, and the same command with a new operation ID is saved while it reads Asia/Ho_Chi_Minh
- THEN the first save is `not-committed` with `future`, the second commits, and the zone is read once per save

#### Scenario: Identical retry returns the stored entry
- WHEN a create with operation ID X commits and the same command is sent again with X
- THEN the second call returns `committed` with the same entry ID, and one entry and one receipt exist

#### Scenario: Receipt lookup comes before the date check
- WHEN a create for 2027-05-21 commits and the same command is retried while today reads 2027-05-20
- THEN the retry returns `committed` with the stored entry, not a future-date refusal

#### Scenario: Reused ID with another payload
- WHEN operation ID X committed for 45,000 VND and a command with X and 46,000 VND is sent
- THEN the result is `not-committed` with `operation-reused` and the stored data is unchanged

#### Scenario: Stable and complete digest
- WHEN the digest of the fixed command expense, 45000, food, 2027-05-19, "Cà phê" is computed
- THEN it equals `c50431df035eb24d0e1568f5b5c54b59f19ed2f444b7c438d402fda57ea2660b`, also with the description in NFD and with the command's properties in another order, and it differs when any user field changes

#### Scenario: Invalid commands write nothing
- WHEN a command has amount 0, amount 10,000,000,000, a date after today, 2027-02-29, category `income` for an expense, an unknown category, kind `gift`, a description of 101 characters, or a clock that throws
- THEN the results are `not-committed` with `zero`, `too-large`, `future`, `invalid-date`, `category-kind-mismatch`, `unknown-category`, `unknown-kind`, `too-long` and `device-error` in that order, and no entry or receipt is stored

#### Scenario: Hash and ID failures
- WHEN the hash function throws and no receipt exists
- THEN the result is `not-committed` with `device-error` and nothing is stored; with the receipt already stored the result is `unknown` and `resolveOperation` gives `committed`
- WHEN the ID source throws and no receipt exists
- THEN the result is `not-committed` with `device-error` and nothing is stored; with the receipt already stored the same create returns `committed`

#### Scenario: Stored columns
- WHEN the fixed command (expense, 45,000, food, 2027-05-19, "Cà phê") commits
- THEN the receipt has `commandType` `create-entry`, the digest literal and `resultId` equal to the entry ID, and no column holds 45000 or "Cà phê"; the entry has currency VND, revision 1 and seq 1, and a second entry has seq 2

#### Scenario: Unsafe stored seq
- WHEN the stored entries hold a `seq` of 9,007,199,254,740,991, or one of 9,007,199,254,740,992
- THEN a create gives `not-committed` with `stored-value-problem` naming that entry and writes nothing; `listMonth` reports the second as a problem naming that entry

#### Scenario: Description stored as typed
- WHEN a description is given in NFD, as an empty string, or with 100 characters
- THEN the NFD text reads back byte for byte, the empty one reads back as an empty string, and the 100-character one commits

#### Scenario: Month total overflow
- WHEN the May 2027 expenses total 9,007,199,254,740,986 VND, seeded directly, and an expense of 6 VND is created in May
- THEN the result is `not-committed` with `overflow`; an expense of 5 VND commits

#### Scenario: Two overlapping saves
- WHEN two creates with different IDs are submitted without waiting
- THEN two entries and two receipts are stored
- WHEN two creates with the same ID and payload are submitted without waiting
- THEN one entry and one receipt are stored and both calls return that entry

### Requirement: A receipt outlives its entry
The system SHALL return `committed` for a matching receipt whatever became of its entry: with the entry as it is now, or with `entry` null and the reason `deleted` or `stored-value-problem`. Nothing is written.

#### Scenario: Changed and deleted entry
- WHEN after a create commits its row is changed directly to amount 50,000 and revision 2
- THEN the same create sent again and `resolveOperation` both return `committed` with the 50,000 entry
- WHEN the row is then deleted directly
- THEN both return `committed` with no entry and the reason `deleted`, and one receipt exists
- WHEN the row is instead set out of range with `ignore_check_constraints`
- THEN both return `committed` with no entry and the reason `stored-value-problem`

### Requirement: Durable through process death
The system SHALL leave no entry and no receipt when the process is killed between `BEGIN IMMEDIATE` and `COMMIT`, and exactly one entry and its receipt when it is killed after `COMMIT` and before the result reaches the caller; a retry with the same operation ID returns that entry without a duplicate. Kill tests prove process death only; durability on power loss rests on SQLite's documented behavior with `synchronous = EXTRA`.

#### Scenario: Killed before COMMIT
- WHEN the process is killed after the entry and receipt inserts and before `COMMIT`, and the database is opened again
- THEN no entry or receipt for that ID exists, the integrity check passes, and a retry with the same ID stores one entry

#### Scenario: Killed after COMMIT
- WHEN the process is killed after `COMMIT` and before the result is returned, and the database is opened again
- THEN one entry and one receipt exist, and a retry with the same ID returns `committed` with that entry and stores nothing new

### Requirement: Month reads
The system SHALL return from `listMonth(month)` the entries of that month ordered by `localDate` descending, then `seq` descending, and from `monthTotals(month)` the expense and income totals folded with checked addition. The SQL SHALL return an amount only when its stored type is integer and its value is in 1 to 9,007,199,254,740,991; any other stored amount, or a total that is not a safe integer, SHALL be reported as a problem that names the entry IDs, never as a number.

#### Scenario: Stable order and F1 totals
- WHEN three entries share 2027-05-20 and one is dated 2027-05-21
- THEN the 2027-05-21 entry comes first, then the three in reverse order of creation, even with equal or decreasing `createdAt`, and entries dated 2027-04-30 and 2027-06-01 are not listed
- WHEN the F1 entries are created (May 18 income 900,000, May 19 Food 45,000, May 20 Household 125,000)
- THEN on a fresh database with those entries plus one on 2027-04-30 and one on 2027-06-01, `monthTotals('2027-05')` returns expense 170,000 and income 900,000

#### Scenario: Last day of a month
- WHEN entries are stored on 2027-05-31, 2027-05-01 and 2027-06-01
- THEN `listMonth('2027-05')` lists the 31 May entry and then the 1 May entry, and `monthTotals('2027-05')` includes both and not the June one

#### Scenario: Round trip after reopening
- WHEN an income of 1,234,567 VND with the description "Lương tháng 5 🎉" is created, the connection is closed and the database opened again
- THEN `typeof(amount)` is `integer`, `listMonth` returns 1234567 and the same description, and `formatAmountDigits` gives `1.234.567` in Vietnamese and `1,234,567` in English

#### Scenario: Out-of-range stored amount is reported
- WHEN a row with amount `9007199254740993`, written as an SQL literal, is stored with `ignore_check_constraints`
- THEN `listMonth` and `monthTotals` for its month report a problem naming that entry ID and return no number for it, and `createEntry` of that kind in that month gives `not-committed` with `stored-value-problem` and that ID and writes nothing
- WHEN one month holds rows of 5,000,000,000,000,000 and 4,007,199,254,740,992
- THEN `monthTotals` reports `overflow` with no number

#### Scenario: A failing month read
- WHEN the driver throws on the month read
- THEN `listMonth` and `monthTotals` return `ok: false` with `storage-error`, never an empty list or zero totals

### Requirement: Operation ID source
The system SHALL return from `newOperationId()` in `src/platform` the value of expo-crypto `randomUUID()` unchanged, once per call, and SHALL throw when that value is not a version 4 UUID. `expo-crypto` and `expo-sqlite` SHALL be pinned to the ranges that Expo SDK 57's `bundledNativeModules.json` names.

#### Scenario: Value passed through and checked
- WHEN the mocked `randomUUID` returns a version 4 UUID, and then `undefined` or a version 1 UUID
- THEN the first is returned unchanged after one call to `randomUUID`, and the others throw

#### Scenario: Pins follow Expo SDK 57
- WHEN `package.json` is compared with `expo/bundledNativeModules.json`
- THEN `expo-sqlite` and `expo-crypto` have exactly the ranges named there

### Requirement: Shared storage suite on Node and Android
The system SHALL run one suite of storage cases on `node:sqlite` in Jest and on expo-sqlite in the Android debug app, through a test-only entry point that `index.ts` reaches only when `__DEV__` is true and `EXPO_PUBLIC_STORAGE_SUITE` is `1` at bundle time. The suite's opener SHALL refuse any database name that does not start with `storage-suite-`, and it keeps its phase in `storage-suite-state.db`. `scripts/verify-apk.sh` SHALL print `mismatch release:storage-suite` and fail when the release bundle contains `tallybook-storage-suite` or cannot be read. The device run SHALL need no second application ID and no new permission. The host driver `scripts/device-storage-suite.sh` force-stops the app before it removes the suite files.

#### Scenario: Release bundle checked
- WHEN the release APK's bundle contains `tallybook-storage-suite`, also in a bundle above 1 MiB with NUL bytes and the marker in its first bytes, or the bundle is missing or empty
- THEN `verify-apk.sh` prints `mismatch release:storage-suite` (and `mismatch release:bundle` for a missing entry, as before) and exits 1; without the marker it prints nothing on stderr and exits 0; it reads the bundle into a temporary file that it removes, and no search reads from a pipe

#### Scenario: Suite stays away from the ledger
- WHEN the suite opener is asked for `tallybook.db`, or any name that does not start with `storage-suite-`
- THEN it refuses and opens no file, while a `storage-suite-` name opens; after a device run `files/SQLite` holds only `storage-suite-` names, including `storage-suite-state.db`

#### Scenario: Device run of the suite
- WHEN a tester follows the device procedure in `docs/setup.md` with one build on one emulator session
- THEN the driver prints one pass or fail line per case, including both kill cases, the operation ID case and the digest literal case, and a summary with 0 failed
