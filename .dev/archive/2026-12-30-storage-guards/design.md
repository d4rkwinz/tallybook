# Design: storage-guards

**Type**: Fix · **Change-id**: storage-guards · **Size**: Large · **Path**: Bounded (one package; the only schema change is in place, with no real data, and an older version 1 file is refused)

## Overview

Eight follow-ups of the PR 7 and PR 6 merge critiques, plus the critique of revision 1 of this proposal, across `src/data`, `src/shared/rules`, `src/testing`, `src/platform`, the device script and four documents. They ship as one change (lead decision 6) because record-entry relies on all of them, and the device cases need one emulator session.

## Components and decisions

1. **Runner (F1).** After a resolved `BEGIN IMMEDIATE`, `readOpen()`; anything but `true` returns `not-committed`, `broken: true`, before the work. Broken makes the opener replace the connection in the same queue slot, as for the other broken states, because a `BEGIN` that silently did nothing says the handle cannot be trusted. Alternative considered: retry `BEGIN` once on the same handle, not chosen because it hides a failing handle and the replacement path already exists and is tested.
2. **Migration 1 (F3, S2, S6, M1).** One `CHECK` that is complete for the form, the calendar and the year (`GLOB`, `date(x) IS x`, `>= '0001'`). Changed in place; `SCHEMA_VERSION` stays 1. `migrate` reads back `user_version`, both tables and `entry_month_order` before `COMMIT`, so a silent statement rolls back. `checkSchema` refuses a version 1 file whose `entry` has no `date(localDate)` in its `sql`; the file is never changed. Alternative considered: compare the whole `sqlite_master` text, not chosen because one fragment at version 1 suffices and later migrations need not keep exact text.
3. **Month reads (F3, S5).** Range by month prefix in all three month queries, so a bad day of the month is read, decoded into a problem with its ID, and counted in the overflow check of a save. `monthTotals` reads `localDate` and `currency` and applies the same date and currency rule as `decodeEntry`. Alternative considered: a scan at open, not chosen (cost on every open, no state to report it in, and lead decision 5).
4. **Call order (F2, S1, lead decision 2).** `createEntry` calls `jobs.write` at once and computes the digest inside the work, before the receipt lookup; a hash that throws keeps today's results (`device-error` without a receipt, `unknown` with one). Jobs then run in call order, so a resolve or month read sent after a create sees its result. **Cost:** the hash runs inside the write job, after `BEGIN IMMEDIATE`, so a hash that never settles holds the queue and every later read and write waits, until the app restarts. On the device the hash is `expo-crypto`'s native SHA-256 of a short text, with no network or user wait, so this is accepted. Alternative considered: a map of pending creates per operation ID (revision 1), not chosen because it adds state, needs removal of settled entries, and only covers resolve, not month reads.
5. **Description rule (F7).** UTF-16 loop in `checkDescription`, reason `lone-surrogate`, before the length check.
6. **Device suite (F4, S7).** `GUARD_CASES` in a new module, run by a new Node test file and in device phase 1. Phases 3 and 4 add the two kills, and their names join `DEVICE_ONLY_CASES`. The raw driver of phase 4 closes before the opener starts. The host script gets one generic size check for a `PAUSE` line that carries `grow-past` and `file`.
7. **Scanner (U1, S3).** `ts.createSourceFile` walk; static nodes always, calls outside static-only mode; unwrap parentheses, `as`, `satisfies`, type assertions and `!` on the callee and on the argument; `import`, `require` and the three `require.*` calls Metro bundles.
8. **Clock (U5).** A test only.

## Data flow

Save: form → `createEntry` → queue slot → `writeJob` (`BEGIN IMMEDIATE` → `inTransaction()` → hash → receipt lookup → validate → insert → `COMMIT` → `inTransaction()`) → result; on broken the opener replaces the connection. Resolve: `resolveOperation` → queued read, after every job queued before it. Month: `listMonth`/`monthTotals` → prefix range on `entry_month_order` → decode → entries or problem IDs. Open: `checkSchema` (version, tables, date-check fragment at version 1) → `migrate` when new (DDL → read-back → checks → `COMMIT`).

## Testing

| Behavior | Test file | Level | Trigger |
|---|---|---|---|
| Silent `BEGIN` | `src/data/sqlite/runner.beginCheck.test.ts` | integration, `node:sqlite` | `failOn('BEGIN', 'noop', 1)`; `inTransactionFault('throw', 1)` after a real `BEGIN` |
| No duplicate under silent statements | `src/data/sqlite/runner.silentFaults.node.test.ts` | randomized, seed 20271230, at least 150 runs | noop on `BEGIN`/`COMMIT`/`ROLLBACK`, throws on inserts, `COMMIT` and `inTransaction()`, failed open and close; checked by a separate `DatabaseSync`; minimum fired counts |
| Existing call lists | `runner.test.ts`, `openDatabase.subscribers.test.ts` | existing | judged diff |
| Silent statement in migration 1 | `src/data/migrations.silentStatements.test.ts` | integration | `factory.onOpen` arms one noop per run |
| Date `CHECK` | `src/data/migrations.dateCheck.test.ts` | integration | SQL inserts |
| Old migration 1 file | `src/data/migrations.oldSchema.test.ts` | integration | a file built from the literal text of the old migration 1; bytes compared |
| Bad day, currency, overflow | `src/data/storageGuards.node.test.ts` (also on the device) | integration | `ignore_check_constraints` inserts |
| Broken connection replaced | same file (also on the device) | integration | `failOn('COMMIT')`, `failOn('ROLLBACK')` on the store's driver |
| Half an emoji on create | same file (also on the device) | integration | description sliced inside 🎉 |
| Call order | `src/data/entryRepository.callOrder.test.ts` | integration | create, then resolve or `listMonth` without awaiting |
| `lone-surrogate` rule | `src/shared/rules/description.surrogate.test.ts` | unit | literal strings |
| Five phases on Node | `src/data/testing/deviceSuite.test.ts` | integration | simulated kills, as today |
| Host size check | `scripts/device-storage-suite.spill.test.ts` | script on fake adb | fake `stat` sizes below and above `grow-past`, empty journal |
| Scanner forms | `src/testing/storageImports.syntax.test.ts` | unit | source strings |
| Tick order | `src/platform/useLocalToday.tickOrder.test.tsx` | unit, fake timers | `readToday` throws once |
| Documents | command criterion `documents-match-schema` | text | `grep` |
| Device run | manual, one emulator session | device | `docs/setup.md` steps 1 to 6 |

Only checkable by hand: the device run (criteria `device-suite-run` and `device-spill-observed`). Not tested anywhere: a hash that never settles (its cost is accepted above, not guarded).
