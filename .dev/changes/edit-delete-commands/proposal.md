# Proposal: Edit and delete commands in storage

**Status**: approved

## Summary

This change adds two storage commands next to `createEntry`. `updateEntry` changes the amount, category, date or note of a stored entry. `deleteEntry` removes it for good. A third method, `resolveCommand`, settles a result that came back `unknown`. Both commands run as one transaction on the one queue and runner. Each checks an expected revision and writes one receipt. Under a double call, a retry after an unknown commit, a process kill, or a fault in `BEGIN`, `UPDATE`/`DELETE`, the receipt or `COMMIT`, each ends in either the state before or the state after, never anything in between (AC-04).

A retry after `unknown` is settled from the receipt's digest, for create, update and delete, not from the entry as it is now. No screen calls these commands yet; edit-delete-screens adds them. This is PR 1 of the old edit-delete-entry proposal. It stands on main at `398d87b`, and needs nothing from PR 15, 3a or 3b: `git diff 398d87b 909212e -- src/data` is empty.

## Motivation

AC-03 and the M1 check in `docs/delivery.md` move the 45,000 VND expense to April and then delete it. Storage has no command for either today. The M1 breakdown critique (M4) asks for update and delete with an expected revision, a receipt written with the change, one transaction, and tests for a stale revision, a double delete, a retry of a delete after commit, and an interruption before commit.

The PR 15 merge critique found a second gap. After `unknown`, `resolveOperation` returns the entry as it is now, and the form compares it with the first command. An entry changed or deleted in between then gives a false answer. The digest stored in the receipt is what identifies the command, so this change compares against it.

## Requirements

### Problem Statement
Storage cannot change or remove an entry, and it cannot say whether a receipt belongs to a given command.

### Target Users
The edit form of edit-delete-screens. Through it, a person who records spending in VND on Android.

### User Stories
1. As the edit form, I want one call that changes an entry once per operation ID, so that a retry never applies a change twice and never overwrites a change the form did not see.
2. As the edit form, I want one call that deletes an entry once per operation ID, so that a second press or a retry is harmless.
3. As the form, after `unknown`, I want to know whether this command was committed, so that I never invite a second entry.

### Success Criteria
- [ ] Moving the 45,000 Food expense of F1 from 2027-05-19 to 2027-04-30 and Shopping commits once: revision 2, the same `seq` and `createdAt`, May 125,000 and April 45,000 spent. The driver log of the write holds one `UPDATE entry`, no `DELETE` and no `INSERT INTO entry` (`update-move-month`).
- [ ] An old revision answers `stale` and a missing row answers `gone`. Neither writes (`update-stale-gone`).
- [ ] The future check runs only on a changed date (`update-future-rule`).
- [ ] An edit that stays in its month at the limit commits, because the entry's old amount is not counted too. A move past the limit answers `overflow` (`update-overflow-self`).
- [ ] A delete commits once, and a retry with the same ID succeeds. A delete with a new ID of a row already gone answers `gone` with no receipt (`delete-once`).
- [ ] A resolve with the command answers `sameCommand` from the receipt's digest, for create, update and delete, after the entry was changed or deleted in SQL (`resolve-digest`).
- [ ] Faults in `BEGIN`, the write, the receipt and `COMMIT` end in one of the three allowed states. A silent write never commits (`edit-faults`).
- [ ] A kill before or after `COMMIT` leaves the state before or after (`edit-kills`).
- [ ] No migration (`no-migration`). No existing test changes (`existing-tests-unchanged`, `test-integrity`). Faults 1 to 6 are caught (`money-mutants`).

### Constraints
- Settled by the owner (`docs/context.md:19`): VND only, at most 9,999,999,999 VND per entry, no future-dated entries, device-only storage.
- Provisional default set by the coordinating agent (`docs/context.md:42`): the kind of a saved entry cannot change. The commands carry no kind.
- Given as fixed by the coordinating agent in its brief of 2026-12-31, not an owner decision: an entry whose date became a future day through a zone change can still have its amount corrected. The future check applies only when the date changes. PR 1 records this in `docs/context.md` with that source.
- Existing rules kept from entry storage (`docs/context.md:49-51`, `.dev/specs/ledger-storage/spec.md`): the receipt is read before every check, writes go through the one queue and runner, and the digest is a hash only.
- No existing test changes. New cases go in `src/data/testing/storageSuite.ts` (`SHARED_CASES`, which run on node:sqlite and on the device) and in new test files.

## Scope

### In Scope
- `src/data/commandDigest.ts`: the digest texts of update and delete.
- `src/data/entryRepository.ts`: `updateEntry`, `deleteEntry`, `resolveCommand`, and an optional command for `resolveOperation`.
- `src/data/testing/storageSuite.ts` cases. New `src/data/entryRepository.editFaults.node.test.ts`. New `src/data/kill.edit.node.test.ts`, with a command mode in `src/data/testing/killChild.fixture.ts`.
- `DATA_MODEL.md` (receipts of update and delete, delete for good, the M3 rule), `docs/context.md` (the rows named below), `README.md` and `.dev/project.md` (storage state).

### Out of Scope
- Every screen, the phase table and the store (edit-delete-screens). An entry that cannot be read: a change of its own if the owner wants it.

## Copy

None. Storage gives reasons, never texts.

## Affected Areas

| Area | Files |
| --- | --- |
| Storage | `src/data/entryRepository.ts`, `src/data/commandDigest.ts` |
| Tests | `src/data/testing/storageSuite.ts`, `src/data/testing/killChild.fixture.ts`, new `src/data/entryRepository.editFaults.node.test.ts`, new `src/data/kill.edit.node.test.ts`, new `src/data/commandDigest.edit.test.ts` |
| Docs | `DATA_MODEL.md`, `docs/context.md`, `README.md`, `.dev/project.md` |

## Dependencies
- main at `398d87b`. Nothing else. A budget change that adds its own table (migration 2) can run beside this one: this change leaves `src/data/migrations.ts` as it is, and the two meet only in the case list of `storageSuite.ts`, where a conflict is textual.

## Risks

| Risk | Mitigation |
| --- | --- |
| A move between months counts the entry twice or loses it | One `UPDATE` in one transaction. Criterion `update-move-month` reads the driver log |
| A total check that counts the entry itself refuses a correct edit | `id <> ?`. Criterion `update-overflow-self` uses an edit that stays in its month (critique M2: a move cannot show the fault) |
| A write that resolves without running gives "committed" with a receipt | The row count comes from `driver.run`, not from `SELECT changes()`. Criterion `edit-faults` (critique S1) |
| A stale form overwrites a change | Expected revision in the `WHERE` and before it. Criterion `update-stale-gone` |
| A retry after `unknown` reads a changed entry | `resolveCommand`, whose result always has `sameCommand`. Criterion `resolve-digest` |

## Decision Rationale (WHY)

### Why one `UPDATE` and not delete plus insert?
The entry keeps its ID and `seq`, and M3's settlement can point at it. No state exists in which it is stored twice or not at all.

### Why delete for good?
The receipt has no foreign key, so that it outlives a deleted row (`DATA_MODEL.md:12`). M3's settlement key refuses the delete of a linked entry, which a tombstone row would not. A tombstone would also need migration 2, a filter on every read, and would keep the amount and the note on the phone.

### Why the digest for a retry?
The receipt is the only record of what was committed under an ID. The entry can change later.
