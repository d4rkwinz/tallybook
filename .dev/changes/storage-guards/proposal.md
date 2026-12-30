# Proposal: Close the storage gaps before a screen saves real entries

**Status**: approved

## Summary

Close the follow-ups of the PR 7 and PR 6 merge critiques that must be right before record-entry connects Save: a `BEGIN` that resolves without a transaction, a date `CHECK` in migration 1 with honest month reads and a refusal of older version 1 files, a create that hashes inside its queue slot so calls run in order, a checked migration 1, three recovery paths proven on Android, a lone surrogate in a description, and an import scanner that reads the syntax tree.

Revision 2 takes the critique of this proposal (M1 to M3, S1 to S7) and the lead's decisions on it. Every point and where it is recorded is listed under "Critique and lead decisions".

## Motivation

PR 7 stores entries; no screen uses it yet (`src/testing/indexStorageImports.test.ts` is the only file outside `src/data` that names `ledgerDatabase`). Its merge critique (F1) stored an entry twice when `BEGIN IMMEDIATE` resolves without opening a transaction: the inserts then run in autocommit, a failing receipt insert leaves an entry without a receipt, and the retry stores a second one. The replay for this proposal reproduced it: 29 violations in 150 seeded runs on `node:sqlite` with the runner of `main`, 0 with the check after `BEGIN` (also 0 in 300 runs with seed 7). The critique confirmed it with its own driver: 15 violating runs in 400 on `main`, 0 with the check.

Migration 1 accepts any text as `localDate`; a row dated `2027-05-32` is left out of every month read without a word (F3). `monthTotals` ignores the currency, while `listMonth` reports it. `resolveOperation(X)` sent while `createEntry(X)` is pending answers `not-committed` and the create then commits (F2, reproduced). A statement of migration 1 that silently does nothing can leave a file that never opens (critique S6). Three recovery paths ran only on Node (F4). A description ending in half an emoji commits and reads back with U+FFFD (F7). The import scanner of `src/testing/storageImports.ts` masks strings and comments by hand and misses 7 forms that main's old pattern caught and 8 more literal forms (U1), plus 6 call forms that Metro bundles (critique S3). The tick order of `useLocalToday` has no test (U5). `.dev/project.md` still lists `data` as planned (F9).

## Requirements

### Problem Statement
Before record-entry connects Save, the storage layer must never store an entry twice, never open a file whose rows it cannot vouch for, and never leave a stored row out of a month without a word; the guard that keeps storage out of the screens must read every literal import form Metro bundles.

### Target Users
The record-entry developer and tester, who build on these guarantees, and the user of the first build with real data, whose entries must be stored once and shown or reported.

### User Stories
1. As the record-entry developer, I want the runner to refuse a job when `BEGIN` opened no transaction so that a save can never be stored twice.
2. As the record-entry developer, I want a resolve or a month read sent after a create to run after it so that its answer is never older than the save.
3. As a user, I want every stored row of a month to be shown or reported by its entry ID, and a file made before the date check to be refused, so that no entry is missing without a word.
4. As the tester, I want the three Node-only recovery paths proven on Android in the same emulator session as the other device cases so that the device evidence covers them.
5. As the record-entry developer, I want a description with half an emoji refused with its own reason so that the form can tell the user and the text is stored as typed.
6. As the reviewer, I want the import scanner to read the syntax tree so that a storage import in a screen is found in every literal form that Metro bundles.

### Success Criteria
- [ ] With `BEGIN IMMEDIATE` resolving without a transaction, the work never runs, the save is `not-committed`, and the connection is replaced
- [ ] A seeded fault run with silent `BEGIN`, `COMMIT` and `ROLLBACK`, throwing `inTransaction()`, failed opens and failed closes ends with 0 violations and proves that each kind of fault fired
- [ ] The three existing tests change only by the added `inTransaction` call and one fault count, named in Constraints
- [ ] A statement of migration 1 that silently does nothing leaves version 0, and `retry()` migrates
- [ ] Migration 1 refuses every date that is not a real `YYYY-MM-DD` date from year 0001; a version 1 file made before that check is refused at open and left unchanged
- [ ] Month reads report a stored day that does not exist and another currency by entry ID, and the overflow check of a save counts such a row
- [ ] A resolve or month read sent directly after a create sees its result
- [ ] The device suite passes five phases across four kills with the three new recovery cases, and the host script checks that the spilled database file grew
- [ ] `checkDescription` returns `lone-surrogate`; a create with it stores nothing
- [ ] The syntax-tree scanner finds the 25 literal forms; existing boundary tests pass unedited
- [ ] A test keeps `scheduleNextMinute()` before `refresh()`
- [ ] `DATA_MODEL.md`, the decision log in `docs/context.md` and `.dev/project.md` match the schema and the code

### Constraints
- Runner (F1): directly after the `try/catch` around `BEGIN IMMEDIATE` in `src/data/sqlite/runner.ts:61-65`, read `inTransaction()`; anything but `true` returns `not-committed` with `broken: true` and no `ROLLBACK`. Ran in the replay, and confirmed by the critique: exactly three existing tests fail with this change and pass after these edits only:
  - `src/data/sqlite/runner.test.ts`, "runs overlapping jobs one after another on the one connection": two added lines `'inTransaction',`, one after each `'BEGIN IMMEDIATE',` line of the call list;
  - the same file, "rolls back only a transaction it began and keeps the first error": one replaced line, the first call list, in which `'inTransaction'` is inserted after `'BEGIN IMMEDIATE'`; the locked and shared-handle lists stay `['BEGIN IMMEDIATE', 'inTransaction']` because `BEGIN` throws there;
  - `src/data/openDatabase.subscribers.test.ts`, "a subscriber that throws changes neither the result of a save nor the state of the opener": `inTransactionFault(true, 1)` becomes `inTransactionFault(true, 2)`. The first armed answer is now consumed by the new reading after `BEGIN`, where `true` is also the real answer, so the second one still makes the reading after `COMMIT` report an open transaction. Every expectation of the test is unchanged.
  Nothing else in these files changes (criterion `runner-existing-tests-only-gain-the-check`).
- The check cannot tell this job's transaction from another one open on a shared native handle; only the suite shares handles, because `ledgerDatabase()` keeps one opener per process (`src/data/ledgerDatabase.ts`). The critique's run with a silent `BEGIN` and an `inTransaction()` that wrongly says true at once gave 1 violating run in 200; it needs two failures together and was accepted.
- Fault run (critique S4): besides 0 violations, the test asserts minimum counts of faults that actually fired: at least 20 each of silent `BEGIN`, `COMMIT` and `ROLLBACK`, and at least 5 each of a throwing `inTransaction()`, a failed open and a failed close. A fault counts as fired when the fault driver consumed it, so the test driver `src/data/testing/faultDriver.ts` gains a count of consumed faults per kind and a close fault. The seed is fixed at 20271230; if that seed fires fewer, the test runs more runs (at least 150, inside the 30 s timeout), never fewer minimums.
- Migration 1 (F3, critique S2 and S6, lead decisions 3 and 4): the date check is `localDate GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]' AND date(localDate) IS localDate AND localDate >= '0001'`. Ran on `node:sqlite` (SQLite 3.54.1): without the last term it refuses `2027-05-32`, `2027-02-29`, `2027-05-00`, `2027-13-01`, `2027-5-19`, `19/05/2027` and ` 2027-05-19` and accepts `2028-02-29`; the critique ran the last term: `0000-05-19` refused, `0001-01-01` accepted. expo-sqlite 57.0.6 compiles its own SQLite 3.50.3, where `date()` of a column is allowed in a `CHECK`; only the device suite proves the expo build enforces it. Before `COMMIT`, `migrate` reads back `user_version` 1, both tables and the index `entry_month_order`, after `quick_check` and `foreign_key_check`, and throws `MigrationError` if one is missing, so a silent statement rolls back and `retry()` works (lead decision 4).
- Old migration 1 files (critique M1, lead decision 1, a lead default, not an owner decision): for version 1 with both tables, `checkSchema` (`src/data/migrations.ts:61-78`) also reads `SELECT instr(sql, 'date(localDate)') > 0 AS ok FROM sqlite_master WHERE name = 'entry'`; if it is not 1, the state is `failed` with the reason `version 1 made before the date check`. The app never changes or wipes the file (`docs/context.md:37`: the app never wipes data); a tester removes it by uninstalling the app. The critique showed that without this an old file opens ready, `listMonth` returns no entries for a row dated `19/05/2027`, and a new row dated `2027-13-40` is accepted. The check looks for one fragment only at version 1, so later migrations need not keep exact text.
- Month reads (F3): month reads select `localDate >= 'YYYY-MM-' AND localDate < 'YYYY-MM.'` instead of `BETWEEN 'YYYY-MM-01' AND 'YYYY-MM-31'`, in `listMonth`, `monthTotals` and `checkMonthTotal` of `createEntry` (`src/data/entryRepository.ts:101`). It is the cheapest honest place: ran with 10,000 rows, the query plan stays `SEARCH entry USING INDEX entry_month_order`, and a month read took 0.18 ms against 0.20 ms with `BETWEEN`, so a correct file pays nothing. The alternatives cost more on every open: a full scan for bad dates took 4.4 ms in SQL and 13.5 ms with the JavaScript parser, and `PRAGMA quick_check` took 8.4 ms and reports `CHECK constraint failed in entry` without an entry ID (all on Node on a laptop; a phone is slower). `monthTotals` also reads `localDate` and `currency` and reports a bad one by ID, as `listMonth` does through `decodeEntry`. A stored row of a month whose day does not exist is counted in the overflow check of a save in that month (critique S5). The forms that no month read reaches are named in the spec (critique S2); with the `CHECK` and the old-file refusal they can exist only in a damaged file or one written with checks off. No full scan for them (lead decision 5).
- Call order (F2, critique S1, lead decision 2, a lead default, not an owner decision): `createEntry` takes its queue slot when it is called and hashes inside its write job, before the receipt lookup; the map of pending creates of revision 1 is dropped. Jobs then run in call order, so a resolve or month read sent after a create runs after it. The caller rule stays in the spec. Cost, recorded in `design.md`: a hash that never settles holds the queue, so every later read and write waits; on the device the hash is `expo-crypto`'s native digest. The critique ran this: a resolve sent directly after the create answers `committed`, after a refused create `not-committed`, and a `listMonth` sent after the create sees the entry; only the three known F1 tests failed.
- Lone surrogate (F7, lead decision 5 keeps the name): `checkDescription` returns `lone-surrogate` before the length check, read by a loop over UTF-16 code units (no `\p{...}` or `isWellFormed`, so Hermes support does not matter). `CreateRefusal` gains `lone-surrogate`; record-entry gives it copy in both languages. The rules are shared by the form and the repository, so this is the one place that both use.
- Scanner (U1, critique S3): `ts.createSourceFile` with the script kind from the extension; `typescript` ~6.0.3 is already a dev dependency (`package.json`). The same wrappers (parentheses, `as`, `satisfies`, type assertions, `!`) are removed from the callee as from the argument, and `require.context`, `require.unstable_importMaybeSync` and `require.resolveWeak` count as calls, because Metro's dependency collector bundles them and Expo's Metro config turns `require.context` on. `ts.preProcessFile` is not used: the PR 6 critique measured it missing 7 of 19 forms. The scanner stays test-only and is never bundled.
- Device (F4, critique S7): the broken connection case is in a new shared guard module that both Node and the device suite run; the two kill cases are device phases 3 and 4 in `src/data/testing/deviceSuite.ts`, and their names join `DEVICE_ONLY_CASES` (`src/data/testing/storageSuite.ts:19`), which feeds the expected total in `src/data/testing/deviceSuite.test.ts:79`. The raw driver that phase 4 opens to read version 0 closes before the opener starts, because expo-sqlite shares one handle per name. The host script gains one generic check for a `PAUSE` line that carries a size. Everything fits one build and one emulator session.
- Currency (lead decision 5): no `CHECK` on `currency`; VND-only is a product rule in `docs/context.md`, and the month reads now report another currency.
- Documents (critique M2, lead decision 6): `DATA_MODEL.md` "Built in migration 1" names the date check; `docs/context.md` gets one decision-log row, marked "Lead default, not an owner decision", that migration 1 changed in place before real data, and that an older version 1 file is refused at open and removed by uninstalling.
- Out of the scope of the brief: F5, F6, F8, U6, any screen, new packages, `.github/`, `prototype/`, `docs/spec.md`, `docs/prd.md`.

### Open Questions
- None. The four questions of revision 1 were decided by the lead (lead defaults, not owner decisions): no full scan for rows whose month part is not a month; no `CHECK` on `currency`; old-schema version 1 files are detected and refused; the reason name `lone-surrogate` stays.

## Critique and lead decisions

| Point | What changed | Recorded in | Criterion |
|---|---|---|---|
| M1 old migration 1 file | `checkSchema` refuses version 1 without the date check; false sentences corrected; merge order | ledger-storage "Migration 1" and "Month reads"; Constraints; Dependencies; `docs/context.md` row (task 7.1) | `old-schema-version-1-failed` |
| M2 documents | `DATA_MODEL.md` bullet and a decision-log row | Scope; task 7.1 | `documents-match-schema` |
| M3 judged steps | Diff wording corrected; the device steps point to `docs/setup.md` steps 1 to 6 | `criteria.draft.json` | `runner-existing-tests-only-gain-the-check`, `device-suite-run` |
| S1 call order | Hash inside the queue slot, no map; three call-order cases | ledger-storage "Three save results" and "Create an entry once per operation ID"; `design.md` item 4 with its cost | `create-runs-in-call-order`, `spec-states-resolve-rule` |
| S2 year 0000 and hidden forms | `localDate >= '0001'`; every unread form named | ledger-storage "Migration 1" and "Month reads" | `migration-1-date-check` |
| S3 Metro call forms | Callee wrappers removed; three `require.*` calls; six probes | android-app "Storage import scanner reads the syntax tree" | `scanner-literal-forms` |
| S4 fault run proves itself | Minimum fired counts; faults on `inTransaction()`, open and close | ledger-storage "Broken connection replaced"; Constraints | `runner-silent-fault-run` |
| S5 overflow range | Overflow case with a bad-day row | ledger-storage "Month reads" | `guard-bad-day-and-currency-reported` |
| S6 silent statement in migration 1 | Version, tables and index read back before `COMMIT` | ledger-storage "Migration 1" | `migration-silent-statements` |
| S7 device gaps | `DEVICE_ONLY_CASES`, raw driver closed, migration journal in the listing | task 5.2; ledger-storage "Shared storage suite on Node and Android" | `device-suite-five-phases-on-node`, `device-suite-run` |

## Scope

### In Scope

- F1: the check after `BEGIN IMMEDIATE` in `src/data/sqlite/runner.ts`, a new runner test file, a seeded fault run that counts fired faults, and the three named test edits
- F3: the date `CHECK` in migration 1 from year 0001; refusal of an older version 1 file; month reads by month prefix, also in the overflow check; `monthTotals` reports a bad date or currency by ID
- S6: `migrate` reads back version, tables and index before `COMMIT`
- F2: the caller rule in the ledger-storage spec, and the hash inside the queue slot of `createEntry`
- F4: a shared guard case for the broken connection, device phases for a kill inside migration 1 and a kill before `COMMIT` with spilled pages, the size check in `scripts/device-storage-suite.sh`, and `docs/setup.md`
- F7: `lone-surrogate` in `checkDescription` and in `CreateRefusal`
- U1: the syntax-tree scanner in `src/testing/storageImports.ts` with the Metro call forms, probes in a new test file
- U5: a new test for the tick order of `useLocalToday`
- F9 and M2: `.dev/project.md`, `DATA_MODEL.md` and one row in `docs/context.md`

### Out of Scope

- F5 (text for a repeated `storage-error`), F6 (receipts of other command types), F8 (the sentence in "Database opener states"; record-entry-ledger deletes it), U6 (the zone check at the M1 exit)
- Any screen or composition-root change, new packages, `.github/`, `prototype/`, `docs/spec.md`, `docs/prd.md`
- Detection of a `BEGIN` failure on a native handle shared with another open transaction
- A full scan for stored rows that no month read reaches

## Affected Areas

| Area | Impact |
|------|--------|
| `src/data/sqlite/runner.ts` | Reads `inTransaction()` after a resolved `BEGIN IMMEDIATE` |
| `src/data/migrations.ts` | Date `CHECK` in `MIGRATION_1`; read-back before `COMMIT`; refusal of an older version 1 file |
| `src/data/entryRepository.ts` | Hash inside the queue slot; month range by prefix; bad date and currency in `monthTotals`; `lone-surrogate` |
| `src/shared/rules/entry.ts` | `checkDescription` returns `lone-surrogate` |
| `src/testing/storageImports.ts` | Syntax-tree scanner |
| `src/data/testing/` | Guard cases, two device phases, `DEVICE_ONLY_CASES`, suite plumbing for migration hooks and the spill job, fired-fault counts and a close fault in the fault driver |
| `scripts/device-storage-suite.sh` | Size check at a `PAUSE` line that carries one |
| `docs/setup.md`, `DATA_MODEL.md`, `docs/context.md`, `.dev/project.md` | Device procedure; date check; decision-log row; planned boundaries |
| Existing tests | `runner.test.ts`, `openDatabase.subscribers.test.ts` (F1 lines only), `deviceSuite.test.ts` (five phases) |

## Dependencies

- `main` at `8cba3e9` (PR 7 merged), checked with `git log`
- Merge order (lead decision 1): this change merges before any `record-entry-ledger` build runs on a device, because that contract opens `tallybook.db` on `Pixel_API_36` and a file made there with the old migration 1 would stay through `adb install -r`. A device that ran an earlier build has its app uninstalled by hand; with this change such a file is refused at open with `version 1 made before the date check`, not used.
- The contract is proposed with `--owner-review --risk money --risk schema --risk data-migration`, after the lead approves this revision; the dry run of revision 2 is clean

## Risks

| Risk | Mitigation |
|------|------------|
| The contract pins existing test files (`runner.test.ts`, `openDatabase.subscribers.test.ts`, `deviceSuite.test.ts`), so the PR is owner-review (ADR-0016) on top of the schema tier | Criteria use new files where possible; the existing edits are named line by line in Constraints and judged in `runner-existing-tests-only-gain-the-check` |
| Orpus risk `schema`: migration 1 changes in place | No real data yet; an older version 1 file is refused at open, never used; decision-log row |
| Orpus risk `money`: a wrong month range drops or adds rows to a total | The prefix range keeps the existing month tests unedited, adds the bad-day and overflow cases, and was checked with 10,000 rows for the plan and cost |
| Orpus risk `data-migration`: a `record-entry-ledger` build runs on a device before this merges | Merge order in Dependencies; the file is refused, not used, and removed by uninstalling |
| A hash that never settles holds the queue | Recorded in `design.md`; the hash is a native digest with no network or user wait; the caller rule stays |
| The fault run becomes slow, flaky or vacuous | Fixed seed, no timers, minimum fired counts, about 4 s locally, 30 s timeout |
| The spill case does not spill on the device | The host script fails the run unless the database file grew past the logged size and the journal is not empty; on Node the file grew from 319,488 to 1,339,392 bytes with `cache_size = 1` and stayed at 319,488 with 2,000 |
| The date `CHECK` is not enforced by the expo build of SQLite | The guard case that inserts `2027-05-32` runs in the device suite |
| A later migration meets a row that breaks a `CHECK` | Noted for the next migration: `ALTER TABLE entry ADD COLUMN` fails on such a row (critique), so it should look for such rows first and name them |

## Decision Rationale (WHY)

### Why a check after BEGIN, a prefix range, an old-file refusal and the hash in the slot?

**Context:** see Motivation.
**Decision:** read `inTransaction()` after `BEGIN IMMEDIATE` and stop before the work; a complete date `CHECK` plus month reads by prefix; refuse a version 1 file without the date check; read back migration 1 before `COMMIT`; hash inside the queue slot; recovery cases in the existing device suite phases; a syntax-tree scanner.
**Alternatives:** for F3, a full scan at open (4.4 ms per open for 10,000 rows, and no good place to report it) or `quick_check` (8.4 ms, no entry ID); for old files, using them as is (bad rows hidden, new bad rows accepted, shown by the critique) or wiping them (the app never wipes data); for F2, a map of pending creates (revision 1: more state, and finished saves had to be removed from it) or the caller rule alone (one wrong caller gives a duplicate); for U1, `ts.preProcessFile` (misses 7 of 19 forms); for F7, cutting in the form only (the repository would still store a broken text from another caller).
**Trade-offs:** a hash that never settles holds the queue; rows that no month read reaches stay unreported in a damaged file; the scanner still misses an aliased `require` and native modules loaded by name; the change touches three existing test files.
