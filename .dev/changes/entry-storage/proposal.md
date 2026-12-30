# Proposal: Store income and expense entries without losing or doubling one

**Status**: approved

## Summary

Add the `data` layer: one expo-sqlite connection behind a small driver interface, reached through one opener per JavaScript context; one queue; an own `BEGIN IMMEDIATE` runner with three results that replaces a broken connection; migration 1 (`entry`, `mutation`); the create command with hashed operation-ID receipts; checked month reads. One shared storage suite runs on `node:sqlite` in Jest and on expo-sqlite in the Android debug app through a dev-only entry point that the release APK does not contain. No screen changes.

## Motivation

AC-04 asks that an interrupted save, a retry after an uncertain commit and a double tap leave one durable result (`docs/spec.md:12`), and AC-01 and AC-02 need stored entries, their order and the checked aggregate (`docs/spec.md:9-10`). The app has no storage yet. The M1 critique (M2 to M6, S3 to S5) shows that both transaction helpers of expo-sqlite are unsafe as they stand (expo-sqlite 57.0.7 `src/SQLiteDatabase.ts:140-149`; `withExclusiveTransactionAsync` opens a second connection with no busy timeout). The entry-storage critique (M1 to M8, S1 to S11) adds what happens after a second failure, expo-sqlite's cached handles, the receipt of a deleted entry, and durability in journal mode DELETE. `TECHSTACK.md:21` still recommends the exclusive helper, so this change records the deviation there and in the decision log.

## Requirements

### Problem Statement
The app cannot store an entry, and the obvious expo-sqlite transaction helpers can lose a save or report a stored save as failed.

### Target Users
The owner recording spending on one Android phone; record-entry, edit-delete-entry and later features that build on the repository; the tester who must prove AC-04 on a device.

### User Stories
1. As the owner, I want a saved entry to be stored exactly once even if the app dies, I tap Save twice or I retry after an error, so that my ledger has no lost or doubled amounts.
2. As the owner, I want the app to refuse an amount, date, category or description that breaks the settled rules, and a save that would overflow a month total, so that every stored amount is a valid whole-đồng integer.
3. As the owner, I want a database from a newer app version, or one that cannot be opened, to be kept as it is and reported, so that the app never wipes my records.
4. As the record-entry builder, I want one opener with clear states, a create command and a resolve with three results, and checked month reads, so that the Ledger can show loading, error and data honestly.
5. As the tester, I want one storage suite that runs in Jest and on the emulator with one build, including process kills and real engine failures, so that the Android half of AC-04 can be proved.

### Success Criteria
- [ ] Two overlapping creates with different operation IDs store two entries; with the same ID and payload they store one, and both calls return it; two references to the ledger database share one opener and one queue.
- [ ] A process killed before `COMMIT` leaves no entry or receipt; one killed after `COMMIT` leaves one entry, and the retry returns it with no duplicate, on Node and on Android.
- [ ] An error from `COMMIT` or later gives `unknown`; `resolveOperation` gives `committed`, `not-committed` only after a successful receipt read that found nothing, or `unknown`.
- [ ] A broken connection (failed `ROLLBACK`, failed or wrong `inTransaction`) is closed and replaced before the next job; a failed reopen leaves the opener `failed`.
- [ ] The receipt lookup runs before validation; a reused ID with another payload is refused; a matching receipt answers `committed` even when its entry changed or was deleted.
- [ ] The receipt stores a SHA-256 of a stable digest string and the command type, not the command content.
- [ ] Amount, date (today read at save time), category pairing, description limit and month-total overflow are checked inside the write job; a refused save writes nothing; clock and ID failures give `device-error`.
- [ ] Migration 1 runs DDL and `user_version` in one transaction, can run again after an interruption, refuses unknown versions without writing, and the opener never deletes or recreates a file.
- [ ] `listMonth` orders by local date then creation sequence, both descending; `monthTotals` returns checked sums; an out-of-range stored amount is reported, not shown.
- [ ] 1,234,567 VND and a Vietnamese description with an emoji read back unchanged after reopening, on Node and on Android.
- [ ] The release APK holds no storage suite, proved by `verify-apk.sh` in CI; the device half runs in one emulator session with one build, no second application ID and no new permission, and touches only `storage-suite-` files.
- [ ] `TECHSTACK.md` and the decision log in `docs/context.md` record the deviation and the `EXTRA` choice; `DATA_MODEL.md`, `docs/setup.md` and `.dev/project.md` describe what is built.

### Constraints
- Binding: brief items 1 to 9, M1-critique items M2 to M6 and S3 to S5, and every item of the entry-storage critique, with the lead's decisions of 2026-12-30 (synchronous `EXTRA` with DELETE; hashed digest with `commandType`; CI as the release check; draft in memory only; expo-crypto). Where a design text and a criterion disagree, the criterion wins
- Build on the money-date-rules names, checked at PR 5 heads 2ea3ccd and 4578fba: `checkAmount`, `DEFAULT_AMOUNT_CEILING`, `AmountValueError`, `checkedAdd`, `checkedSum`, `checkEntryKind`, `checkCategoryForKind`, `checkDescription`, `DESCRIPTION_MAX_CHARACTERS` (100), `ENTRY_KINDS`, `CATEGORY_CODES`, `INCOME_CATEGORY`, `parseLocalDate`, `parseLocalMonth`, `checkEntryDate`, `monthOf`, `LocalDate`, `LocalMonth`, `EntryKind`, `CategoryCode`, `formatAmountDigits`, and `localToday()` from `src/platform/clock.ts`. PR 5 merges first; this branch rebases on it before any code
- One connection, opened with expo-sqlite `openDatabaseAsync('tallybook.db')` in the default directory, which `plugins/withNoBackupOrTransfer.ts` already excludes from backup and transfer; reached only through `ledgerDatabase()`
- No `withTransactionAsync`, `withExclusiveTransactionAsync` or `useNewConnection`; work functions use the driver, never the repository; reasons never come from parsing error messages (expo-sqlite appends the code as a character, `convertSqlLiteErrorToSTLString`)
- `synchronous = EXTRA`, journal mode `DELETE`, both read back. Kill tests prove process death only; power loss rests on SQLite's documented behavior
- `node:sqlite` enables foreign keys by default, so the Node driver opens with `enableForeignKeyConstraints: false`; the Node fake factory used by opener tests returns the same handle for a name that is still open, like expo-sqlite
- The digest hash is computed before the job with an injected function (expo-crypto `digestStringAsync(SHA256)` on the device, `node:crypto` in Jest), lowercase hex
- The suite opens only names that start with `storage-suite-`; its phase lives in `storage-suite-state.db`
- A draft lives only while its form is open (decision log on PR 5, "Default set by the coordinating agent")
- New dependencies pinned to Expo SDK 57's `bundledNativeModules.json`: `expo-sqlite ~57.0.6`, `expo-crypto ~57.0.4`, installed with `npx expo install`
- No visible screen change; `App.tsx` does not import `data` in this change
- Tests first; at most 2 Jest workers on the shared Mac; Node 24.24.0
- Money and schema change: the contract is proposed with `--owner-review --risk money --risk schema --risk data-migration`
- The dev runs no Gradle and no emulator; the two device criteria wait for the tester's machine slot and use one build in one session

### Open Questions
- None. The three earlier questions are settled: a draft lives in memory only (decision log); expo-crypto stays and the informational crypto line is dropped (the oracle found no `randomUUID` in `libhermesvm.so` of hermes-android 250829098.0.17); the kill method was measured by the lead on Pixel_API_36 (`run-as … kill -9` exits 0, the process is gone 3 s later, Android did not restart the app; `monkey` launched nothing, `am start` did). No criterion depends on the kill method.

## Scope

### In Scope

- `src/data/sqlite/driver.ts`, `expoDriver.ts`, `queue.ts`, `runner.ts`, `connection.ts`
- `src/data/migrations.ts` (migration 1), `src/data/openDatabase.ts` (`createDatabaseOpener`, `ledgerDatabase`)
- `src/data/entryRepository.ts` (`createEntry`, `resolveOperation`, `listMonth`, `monthTotals`), `src/data/commandDigest.ts`, `src/data/decodeEntry.ts`
- `src/platform/operationId.ts` (`newOperationId`) and `src/platform/sha256.ts` (`sha256Hex`), both over expo-crypto
- Test-only: `src/data/testing/nodeDriver.ts`, `cachedFactory.ts`, `faultDriver.ts`, `storageSuite.ts`, `deviceSuiteEntry.tsx`, `killChild.fixture.ts`; `index.ts` dev-only gate
- Tests in new files: `src/data/sqlite/connection.test.ts`, `runner.test.ts`, `src/data/migrations.test.ts`, `openDatabase.test.ts`, `commandDigest.test.ts`, `decodeEntry.test.ts`, `storageSuite.node.test.ts`, `kill.node.test.ts`, `src/platform/operationId.test.ts`, `scripts/verify-apk.suite.test.ts`
- `scripts/verify-apk.sh`: the release bundle must be readable, non-empty and free of `tallybook-storage-suite`
- `scripts/device-storage-suite.sh`: host driver for the device half
- `package.json` and `package-lock.json`: `expo-sqlite`, `expo-crypto`
- Docs: `TECHSTACK.md` (deviation), `docs/context.md` (two decision-log rows), `DATA_MODEL.md` (built schema), `docs/setup.md` (dependencies, device procedure), `.dev/project.md` (state, directories)

### Brief and critique items to spec requirements and criteria

| Item | Spec requirement | Criteria |
|------|------------------|----------|
| Brief 1: connection, queue, runner | One owned connection; One queue and an own transaction runner; Broken connection replaced | `connection-pragmas-read-back`, `queue-serializes-overlapping-jobs`, `runner-rollback-first-error`, `runner-broken-connection-replaced`, `reasons-not-from-messages`, `suite-locked-database` |
| Brief 2: three results | Three save results | `runner-commit-error-unknown`, `suite-commit-error-resolved-from-receipt`, `suite-resolve-failure-stays-unknown`, `suite-real-engine-failures` |
| Brief 3: migration 1 | Migration 1 | `migration-interrupted-runs-again`, `migration-newer-refused-without-writing`, `migration-checks-kind-and-range-only`, `node-kill-during-migration` |
| Brief 4: create command | Create an entry once per operation ID; A receipt outlives its entry | `suite-identical-retry`, `suite-receipt-before-date-check`, `suite-reused-id-refused`, `digest-stable-and-complete`, `suite-invalid-commands-write-nothing`, `suite-month-overflow-seeded`, `suite-overlapping-saves`, `suite-receipt-outlives-entry`, `suite-receipt-and-entry-columns`, `suite-description-as-typed`, `suite-device-failures` |
| Brief 5: reads | Month reads | `suite-month-reads`, `suite-round-trip-after-reopen`, `suite-out-of-range-reported` |
| Brief 6: opener | Database opener states; One opener per process | `opener-states-and-retry`, `opener-empty-and-missing-file`, `one-opener-per-process` |
| Brief 7: tests, kills, device | Durable through process death; Shared storage suite | `suite-opener-refuses-ledger`, `node-kill-before-commit`, `node-kill-after-commit`, `verify-apk-fails-on-suite-marker`, `ci-android-debug-build`, `device-shared-suite`, `device-kill-cases` |
| Brief 8: ID source and pins | Operation ID source | `operation-id-uuid-v4`, `dependency-pins-follow-sdk-57` |
| Brief 9: docs | — | `docs-and-scope` |
| Guard | — | `ci-typecheck-and-test` |

Device criteria, one emulator session with one build: `device-shared-suite`, `device-kill-cases`. 42 criteria in all.

Not tested in this change, and stated so in the contract: that work functions use the driver only; a native call that never settles; death while queued before `BEGIN`; a dev bundle without the variable; power loss; the record-entry behaviour of `design.md` (resolve before a locked form ends, the "earlier version was saved" notice).

### Entry-storage critique: where each point went

| Point | Where |
|---|---|
| M1 broken connection | Spec "Broken connection replaced"; `design.md` runner; failure rows; criteria `runner-broken-connection-replaced`, extended `runner-commit-error-unknown` |
| M2 cached handle on retry | Spec "Database opener states"; `cachedFactory.ts`; failure rows corrected; `opener-states-and-retry` replaced; `migration-interrupted-runs-again` extended |
| M3 two openers | Spec "One opener per process" (`ledgerDatabase()` on `globalThis`); failure rows; `one-opener-per-process` |
| M4 resolve failure | Spec "Three save results"; blueprint types; `suite-resolve-failure-stays-unknown` |
| M5 receipt without entry | Spec "A receipt outlives its entry"; `committed` carries `entry \| null` with a reason; `suite-receipt-outlives-entry` |
| M6 EXTRA | Spec "One owned connection"; WAL reason corrected; `connection-pragmas-read-back` replaced |
| M7 criteria that cannot fail | `digest-stable-and-complete` with the literal; `operation-id-uuid-v4` replaced; device cases for both |
| M8 decision log | `docs/context.md` in scope; `docs-and-scope` |
| S1 real engine failures | Shared case and `suite-real-engine-failures` (runs on Node and the device) |
| S2 failure table | Rows added below; record-entry contract in `design.md` |
| S3 unexpected files | Spec "Migration 1"; `migration-newer-refused-without-writing` extended |
| S4 cleanly closed | Same criterion and spec scenario say "cleanly closed" |
| S5 receipt content | SHA-256 digest with injected hash; `commandType` column; `DATA_MODEL.md` |
| S6 CI release check | `ci-android-debug-build`; `entry-point-dropped-in-production` and `release-apk-lacks-suite` removed; build steps in `device-shared-suite` |
| S7 marker check control | `verify-apk.sh` fails on a missing or empty bundle, no pipe; control string `No transactions.` in the tester's step (lead measured on PR 4's release APK: control 1, marker 0) |
| S8 suite away from `tallybook.db` | Prefix rule, `storage-suite-state.db`, host script deletes only `files/SQLite/storage-suite-*`; listing in `device-shared-suite` |
| S9 kill evidence | Journal listing at each pause; wait for the next phase line and a changed process ID; `device-kill-cases` |
| S10 text round trip | `suite-round-trip-after-reopen` with "Lương tháng 5 🎉" |
| S11 codes from messages | Runner requirement and Constraints; `reasons-not-from-messages` (tester item 24) |

### Tester check of the criteria: where each item went

| Item | Where |
|---|---|
| 1 stale logcat | `design.md` step 5 (`adb logcat -c`, first line `tallybook-storage-suite start`, then phase 1); both device `how` texts |
| 2 cleanup glob | `design.md` step 5 (`run-as … sh -c "rm -f files/SQLite/storage-suite-*"`, then `ls -l`); `device-shared-suite` |
| 3 listings | `design.md` step 6 and phases; `device-shared-suite` (non-empty, no error text, `storage-suite-state.db`); `device-kill-cases` (after-commit file size above 0, no `-journal`) |
| 4 boot wait | `design.md` step 3 (bounded `sys.boot_completed` loop); `device-shared-suite` |
| 5 named cases | `device-shared-suite` lists every case name; pass lines use the Jest test names; `design.md` |
| 6 export for the build | `design.md` step 1 (with the reason); `device-shared-suite`; `docs-and-scope` and task 6.1 require `docs/setup.md` to say why and that a normal build never sets it (lead) |
| 7 | Tester note; no text |
| 8 SQL literals | `migration-checks-kind-and-range-only`, `suite-out-of-range-reported` (new ending), `suite-receipt-outlives-entry`; spec |
| 9 release check | `verify-apk-fails-on-suite-marker` with the exact text; spec; task 5.2 |
| 10 month reads | `suite-month-reads` with the exact text; spec |
| 11 reasons pinned | `suite-invalid-commands-write-nothing`; spec |
| 12 broken triggers | `runner-broken-connection-replaced` appended; spec scenario "Other broken states" |
| 13 migration via the opener | `migration-interrupted-runs-again` with the exact ending |
| 14 pragma failures | `connection-pragmas-read-back` appended |
| 15 | `suite-opener-refuses-ledger`; spec |
| 16 | `suite-receipt-and-entry-columns`; spec "Stored columns" |
| 17 | `suite-description-as-typed`; spec |
| 18 | `suite-device-failures`; spec "Hash and ID failures" |
| 19 | `suite-locked-database` (Node only); `nodeDriver.ts` writes `timeout: 0`; spec "Locked database" |
| 20 | `suite-receipt-outlives-entry` step with `stored-value-problem`; spec |
| 21 | `suite-resolve-failure-stays-unknown` appended; spec "A failing month read" |
| 22 | `opener-empty-and-missing-file`; spec "Missing, empty and current files" |
| 23 | `queue-serializes-overlapping-jobs` appended; spec "Close waits in the queue" |
| 24 | `reasons-not-from-messages`; spec |
| 25 | `docs-and-scope` (no `app.json`, `plugins/`, `android/`; `uses-permission` count 0 for both packages; exact `--diff-filter=MRD` check; `docs/setup.md` and `DATA_MODEL.md` points); "Not tested" list above |
| 26 operation-reused | `design.md` record-entry row replaced, with the lead's notice of the earlier version; failure table row |
| 27 unknown and leaving | `design.md` unknown row; not tested here |
| 28 | Tester note; no text |

One correction to item 9's reason, measured: under bash 3.2.57, a here-string version also finds the marker in the 3 MiB NUL fixture and writes nothing to stderr (bash 3.2 drops NUL bytes silently). Only the pipe version fails there (`unzip` gets SIGPIPE, `PIPESTATUS` 141 0, so the marker reads as absent). On the bash 5 of `ubuntu-latest`, a here-string prints "ignored null byte" on stderr, so the stderr condition catches it in CI. That is bash 4.4+ behaviour as documented, not replayed here: no bash 5 is installed on the Mac. The criterion text stands as given.

### Out of Scope

- Separate change (record-entry): forms, the draft, connecting `ledgerDatabase()` to `App.tsx`, loading and error states, the "still saving" text
- Separate change (edit-delete-entry): update and delete commands; the schema and runner fit them without a migration (`design.md`)
- Separate change (tooling): other gaps of `scripts/verify-apk.sh`
- Budget, plans, search, navigation, any visible screen change
- `.github/`, `prototype/`, `docs/spec.md`, `docs/prd.md`
- The permanent signing key (M1-critique S3): a condition of the first build that holds real data; owner decision
- WAL, encryption, export, iOS

## Affected Areas

| Area | Impact |
|------|--------|
| `src/data/` | New layer: driver, queue, runner, migrations, opener, repository |
| `src/platform/operationId.ts`, `sha256.ts` | New adapters over expo-crypto |
| `index.ts` | Dev-only gate to the suite entry; production path unchanged after folding |
| `scripts/verify-apk.sh`, `scripts/device-storage-suite.sh` | One new release check; new device driver |
| `package.json`, `package-lock.json` | Two native dependencies |
| `TECHSTACK.md`, `docs/context.md`, `DATA_MODEL.md`, `docs/setup.md`, `.dev/project.md` | Deviation, decision log, schema, procedure, state (`docs/context.md` is owner-review) |

## Dependencies

- PR 5 (`feat/money-date-rules`) merges first; this branch rebases on it before code
- The tester ACKs the contract before any code
- The tester's machine slot (Gradle, Pixel_API_36) for the two device criteria
- The owner reviews the PR (money, schema, data-migration; `docs/context.md`)

## Risks

| Risk | Mitigation |
|------|------------|
| The Node half cannot find faults in expo-sqlite's native async layer | The same suite, with its fault driver and real engine failures, runs on Android; device criteria are hard thresholds |
| expo-sqlite returns 64-bit integers as `Long` (`NativeStatementBinding.cpp:138-139`), so a value above 2^53 would lose precision | SQL returns an amount only when it is an integer in range; others are reported by ID; totals are folded with `checkedAdd` |
| A JavaScript reload during a transaction leaves the old native handle open and locked (`removeAllCachedDatabases` closes nothing) | Saves are refused honestly (`database is locked` → `not-committed`) until the process restarts; failure row below |
| A wrong stored amount blocks every save of that kind in that month | Intended; the refusal names the entry IDs, and record-entry must show them |
| A native call that never settles blocks the queue | No timeout reports `not-committed`; record-entry shows "still saving"; after a restart the Ledger shows the truth |
| Overflow check reads all amounts of one month and kind per save | M1 months hold tens of rows; the index on `(localDate, seq)` serves the range |
| Android may restart the app after a kill on another image | The host script waits for the next phase line and a changed process ID, never counts launches |
| `EXPO_PUBLIC_STORAGE_SUITE` read from a stale Metro cache | Metro starts with `--clear`; the suite prints its marker first |
| Migration 1 freezes the schema | Edit, delete, budget and plans fit without a rebuild; freeze before the first real entry (`DATA_MODEL.md:3`) |

### Failure table

Retry means the same operation ID with the same values unless stated. "Replaced" means the broken-connection rule: close, open a new connection with the opener's checks, before any other job.

| Point where the process dies or a call fails | What is stored | What the caller sees | What a retry does |
|---|---|---|---|
| Open: file missing or empty | New database after migration | `opening` then `ready` | — |
| Open: file unreadable or not a database | Nothing; file kept | `failed`; connection closed | `retry()` opens again |
| Open: a pragma does not read back | Nothing (per-connection pragmas) | `failed`; connection closed | `retry()` opens a new connection, because the old one was closed (expo-sqlite reuses an open handle for the same name) |
| Open: `user_version` above 1 | Nothing | `too-new`; connection closed | No retry |
| Open: negative version, version 0 with a table, version 1 without both tables | Nothing | `failed`; connection closed | `retry()` gives the same until the file changes |
| Migration: error or death before `COMMIT` | `user_version` 0, no tables | `failed`, or nothing (process gone) | Next open migrates again |
| Migration: `COMMIT` and `ROLLBACK` both throw | Version 0 on disk | `failed`; connection closed, so the open transaction is discarded | `retry()` reads 0 from the file and migrates |
| Second opener in one JavaScript context | — | `ledgerDatabase()` returns the same opener | — |
| JavaScript reload during a transaction | Old handle keeps its lock; data of that transaction not committed | Saves `not-committed` (`storage-error`), reads work | Saves succeed after the process restarts |
| `retry()` in `opening`, `ready` or `too-new` | — | Nothing happens | — |
| Create: death while queued, before `BEGIN` | Nothing | Nothing (process gone) | Draft gone with the form; the user enters it again |
| Create: hash or clock or ID source throws | Nothing | `not-committed` with `device-error`; with an existing receipt, `unknown` | Runs again; `resolveOperation` needs no hash |
| Create: `BEGIN IMMEDIATE` fails (`SQLITE_BUSY` cannot occur with one connection) | Nothing | `not-committed`; replaced if a transaction is reported open | Runs again |
| Create: validation or overflow | Nothing | `not-committed` with the rule's reason | Same reason until the draft changes; an edited draft takes a new ID |
| Create: reused ID with another payload | Nothing new (the earlier entry stays) | `not-committed` with `operation-reused` | Resolve, not a new ID: `resolveOperation` with the draft ID gives `committed`, the form closes and says an earlier version was saved |
| Create: another connection holds a write lock | Nothing | `not-committed` with `storage-error`; no `ROLLBACK`, connection kept | Same ID commits once the lock is gone |
| Create: wrong stored amount in the month | Nothing | `not-committed` with `stored-value-problem` and the IDs | Same until the row is fixed |
| Create: disk full on insert or `COMMIT` | Nothing (SQLite rolled back; no `ROLLBACK` sent) | `not-committed` with `storage-error`, or `unknown` if at `COMMIT` | Commits once space is free |
| Create: SQL or I/O error before `COMMIT` | Nothing (rolled back; first error kept) | `not-committed` | Runs again |
| Create: `ROLLBACK` throws | Nothing on disk | `not-committed` (first error); replaced | Runs again on the new connection |
| Create: `inTransaction()` throws or stays true after `ROLLBACK` | Nothing on disk | Result as decided; replaced | Runs again on the new connection |
| Create: death after inserts, before `COMMIT` | Nothing (journal rollback on next open) | Nothing (process gone) | Draft gone; the user enters it again |
| Create: `COMMIT` throws, data not stored | Nothing | `unknown`; form locked | `resolveOperation` gives `not-committed`; the save may run again with the same ID |
| Create: `COMMIT` and `ROLLBACK` both throw | Nothing on disk | `unknown`; replaced | `resolveOperation` on the new connection gives `not-committed` |
| Create: `COMMIT` resolves but a transaction is still open | Unknown | `unknown`; replaced | `resolveOperation` settles it |
| Create: `COMMIT` stored, then an error | Entry and receipt | `unknown`; form locked | `resolveOperation` gives `committed`; no second write |
| Create: death after `COMMIT`, before the result | Entry and receipt | Nothing (process gone); Ledger shows the entry after relaunch | Same ID returns `committed` with the stored entry |
| Create: receipt found, entry read fails | Unchanged | `unknown` | `resolveOperation` settles it |
| Create or resolve: receipt found, entry changed or deleted | Unchanged | `committed` with the entry as it is, or `null` with `deleted` or `stored-value-problem` | Same answer; nothing written |
| Resolve: receipt read fails or opener not ready | Unchanged | `unknown` | Resolve again later |
| A native call never settles | Whatever SQLite did | The save stays pending; no timeout turns it into `not-committed` | After a restart the Ledger shows the truth |
| Close while a job runs | — | Close waits in the queue | — |
| Read: stored amount out of range or wrong type | Unchanged | Problem with the entry IDs, no number | Same; no write replayed |
| Read: I/O error | Unchanged | Read error | Read again; no write replayed |

### Replay on node:sqlite

Run on Node 24.24.0 (SQLite 3.54.1) in temporary directories outside the repository, with the DDL, runner, queue and create rules of this design written as plain scripts and an expo-like driver factory that returns the same handle for a name that is still open. expo-sqlite 57.0.7 bundles SQLite 3.50.3; the design uses no feature newer than 3.37 (`STRICT`).

Round 1 (first draft):

| Claim | Result |
|---|---|
| `PRAGMA foreign_keys = ON` inside a transaction is a no-op | Reads 0 inside, 1 when set outside (with Node's default turned off). Node's default is on |
| Overlapping creates with the queue | Different IDs: 2 entries, 2 receipts. Same ID: 1 entry, second call a replay |
| Without the queue (mutant) | Second save fails `cannot start a transaction within a transaction` |
| `SIGKILL` before / after `COMMIT`, DELETE and WAL | 0 rows / 1 row (integer 1234567), `integrity_check` ok |
| `SIGKILL` during migration 1 | `user_version` 0, 0 tables; rerun migrates |
| Newer `user_version` 2, cleanly closed | `too-new`; file bytes unchanged |
| Seeded month total 2^53−1−5, then +6 / +5 | `overflow` / commits |
| Raw read of 2^53+1 | node:sqlite throws `ERR_OUT_OF_RANGE`; the guarded `CASE` read returns `null` |

Round 2 (this revision):

| Point | Old behavior | Revised behavior |
|---|---|---|
| M1: `COMMIT` and `ROLLBACK` both throw | Save `unknown`, resolve `committed` (read inside the open transaction), next save `cannot start a transaction within a transaction`, disk 0 | Save `unknown`, connection replaced, resolve `not-committed`, next save commits, disk 1 entry 1 receipt |
| M1: `inTransaction` throws after a work error | — | `not-committed` (first error), connection replaced, next save commits |
| M2: migration `COMMIT` and `ROLLBACK` throw, retry without closing | Same handle; retry reads `user_version` 1 while the disk has 0 | Close before `failed`; retry gets a new handle; `ready`, disk version 1; two more retries in `ready` open nothing |
| M3: two openers on one cached handle, save paused inside its transaction | The other opener's resolve returns `committed`; the save then fails; disk 0 | One opener, two references: resolve waits in the queue and returns `not-committed`; disk 0 |
| M5: row changed to 50,000, then deleted | — | `committed` with amount 50,000; then `committed`, entry `null`, reason `deleted`; retries are replays; 1 receipt |
| S1: deferred foreign key at `COMMIT` | — | `unknown` (`FOREIGN KEY constraint failed`), not broken, resolve `not-committed`, next save commits |
| S1: `max_page_count` reached | — | 18 saves stored, the 19th `not-committed` (`database or disk is full`); SQLite had ended the transaction, so no `ROLLBACK` was sent; 18 entries = 18 receipts; the same ID commits after raising the limit |
| M6: `synchronous = EXTRA` | — | Reads back 3; `journal_mode` reads `delete` |
| S5: digest literal | — | `["create-entry",1,null,null,"expense",45000,"VND","food","2027-05-19","Cà phê"]` → SHA-256 `c50431df035eb24d0e1568f5b5c54b59f19ed2f444b7c438d402fda57ea2660b`; the NFD description gives the same after NFC normalization, while the raw strings differ |

Round 3 (tester items):

| Item | Result |
|---|---|
| 9: 3 MiB bundle with NUL bytes, marker in the first bytes, under `/bin/bash` 3.2.57 with `pipefail` | Read into a temporary file, `grep -q -a -F` on the file: found. `unzip -p \| grep -q`: not found, `PIPESTATUS` 141 0 (false pass). Here-string: found, stderr empty |
| 12: `COMMIT` resolves while the transaction stays open | `unknown`, connection replaced and the old one closed, next save commits |
| 12: `BEGIN IMMEDIATE` throws after opening a transaction | `not-committed`, no `ROLLBACK` for the failed `BEGIN`, connection replaced, next save commits |
| 12: `BEGIN IMMEDIATE` throws and `inTransaction` throws | `not-committed`, connection replaced, next save commits |
| 12: `inTransaction` throws after `COMMIT` | `unknown` (the data is stored), connection replaced |
| 19: node:sqlite default | `PRAGMA busy_timeout` reads 0; a second `BEGIN IMMEDIATE` fails `database is locked` after 1 ms |
| 19: save while another connection holds the lock | `not-committed` (`database is locked`) after 0 ms, no `ROLLBACK` sent, same connection kept, a read works during the lock, the same ID commits after release |
| 22: missing file, zero-byte file, reopened version 1 | `ready`, `ready`, `ready` with version 1; the row stored in the zero-byte file is kept after reopening |

Only Android can prove: expo-sqlite's async layer under overlap and its cached handles, a real app-process kill and reopen, `isInTransactionAsync` after a real failed `COMMIT`, the number and text round trip through JNI, expo-crypto's UUID and SHA-256 output, and the absence of the suite in the built release bundle (CI).

## Decision Rationale (WHY)

### Why an own runner on one connection, a dev-only suite entry and expo-crypto?

**Context:** Both expo-sqlite transaction helpers can lose or misreport a save; expo-sqlite caches open handles; AC-04 must hold on Android, where CI has no emulator; operation IDs and receipt digests need a source.
**Decision:**
- One opener per JavaScript context, one connection, one FIFO queue for reads and writes, `BEGIN IMMEDIATE` / work / `COMMIT`, guarded `ROLLBACK`, first error kept, three results, a broken connection closed and replaced in the same queue slot, receipt-based resolution with its own `unknown`.
- `synchronous = EXTRA` with journal mode DELETE.
- Receipt lookup before validation; a matching receipt always answers `committed`; the receipt keeps the command type and a SHA-256 of the digest string.
- Totals folded with `checkedAdd` over guarded integer reads, not SQL `SUM`.
- Shared suite with a driver interface; Node via `node:sqlite`, Android via the debug APK and Metro with `EXPO_PUBLIC_STORAGE_SUITE=1`; the gate `__DEV__ && …` is folded away in production; `verify-apk.sh` in CI checks the release bundle.
- `expo-crypto` `randomUUID()` for IDs and `digestStringAsync(SHA256)` for the digest.
**Alternatives:**
- `withTransactionAsync`: a failed second `BEGIN` sends `ROLLBACK` and cancels the first save.
- `withExclusiveTransactionAsync`: a second connection with no busy timeout; `database is locked` under overlap; a `closeAsync` failure after `COMMIT` is reported as an error.
- `synchronous = FULL` with DELETE: the journal removal that commits is not synced to the directory, so the last save can roll back after power loss.
- WAL: durable with FULL, and it can be set after the version check, but one connection gains no concurrency and the data would span three files.
- The full command as the receipt digest: keeps amounts and notes of deleted entries on the phone.
- SQL `SUM` for totals: becomes a float or raises `integer overflow`, and returns a lossy number above 2^53.
- A separate build flavor or application ID for the suite: a second app and build.
- A Jest test of Metro's private plugins for the release gate: Expo bundles with its own worker, so the CI check of the real APK is the better proof.
- Hermes `crypto.randomUUID`: absent in `libhermesvm.so` of hermes-android 250829098.0.17 (oracle search).
- SQLite `randomblob(16)`: couples ID creation to an open database.
**Trade-offs:** One more native dependency (`expo-crypto`), so the next APK needs a rebuild; a queue serializes reads behind writes; one directory sync per save; a hash per save; the device half needs the tester's machine slot; a dev-only branch lives in `index.ts`.
