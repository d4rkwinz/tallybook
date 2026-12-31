# Codebase Analysis: edit-delete-commands

Read at main `398d87b`.

## Code Facts

- `src/data/entryRepository.ts`: `EntryRepository` (`:77-83`) has `createEntry`, `resolveOperation`, `listMonth` and `monthTotals`. `createEntry` (`:193-239`) hashes, reads the receipt, then checks the clock, validates, checks the month total (`checkMonthTotal`, `:162`), then inserts the entry and the receipt. `readOutcome` (`:99`) answers `deleted` for a missing row. `resolveOperation` (`:241`) reads the receipt and the outcome.
- `src/data/commandDigest.ts`: the layout of type, version, target ID, expected revision and user fields. Create fills the target and the revision with `null`.
- `src/data/migrations.ts`: `entry.revision` (`CHECK` integer ≥ 1), `mutation` with free-text `commandType` and no foreign key. `SCHEMA_VERSION = 1`.
- `src/data/decodeEntry.ts`: `ENTRY_COLUMNS` guards `revision`, and `StoredEntry` has it.
- `src/data/sqlite/driver.ts`: `run` returns `{ changes, lastInsertRowId }`.
- `src/data/testing/faultDriver.ts`: `failOn(match, 'before' | 'after' | 'noop', times)` and the `calls` log.
- `src/data/testing/storageSuite.ts`: `SHARED_CASES` (`:201`) run in `storageSuite.node.test.ts:37` and on the device. `deviceSuite.test.ts` derives its expected lines from `SHARED_CASES`, so new cases need no edit there.
- `src/data/testing/killChild.fixture.ts`: kill point by `TALLYBOOK_KILL_AT`, file and operation ID by environment.
- `src/data/sqlite/runner.silentFaults.node.test.ts`: the existing silent `BEGIN`, `COMMIT` and `ROLLBACK` check, the model for the silent write.
- `DATA_MODEL.md:26`: "`create-entry` now; update, delete … later".

## Conventions to Follow

- Tests first. Storage cases in `SHARED_CASES`. A new test file where an existing one would change.
- Reasons are typed and never come from error messages.
- One Jest worker. Node 24.24.0.

## Tests Covering the Flow

`storageSuite.node.test.ts`, `entryRepository.callOrder.test.ts`, `commandDigest.test.ts`, `kill.node.test.ts`, `sqlite/runner*.test.ts`, `testing/deviceSuite.test.ts`. None changes.
