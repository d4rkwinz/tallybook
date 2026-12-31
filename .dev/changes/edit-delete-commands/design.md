# Design: edit-delete-commands

Read at main `398d87b`. Line numbers are those of that commit.

## Overview

Two commands and one resolve, added to `createEntryRepository` (`src/data/entryRepository.ts`) next to `createEntry`. They use the same pieces: `readReceipt`, `readOutcome` (`:99`), the decoder `ENTRY_COLUMNS`/`decodeEntry`, the `Answer` class, and the runner's three results. No migration.

## Commands

### Types

```ts
type UpdateEntryCommand = { operationId; entryId; expectedRevision: number; amount: number; categoryCode; localDate; description };
type DeleteEntryCommand = { operationId; entryId; expectedRevision: number };
type EditRefusal = CreateRefusal | 'stale' | 'gone';
type EditResult =
  | ({ status: 'committed'; replayed: boolean } & EntryOutcome)
  | { status: 'not-committed'; reason: EditRefusal | 'storage-error' | 'device-error'; ids?: string[] }
  | { status: 'unknown' };
type CommandResolve =
  | ({ status: 'committed'; sameCommand: boolean } & EntryOutcome)
  | { status: 'not-committed' }
  | { status: 'unknown' };
```

`stale` and `gone` are added to the storage type `EditRefusal`, not to `CreateRefusal`. So `createEntry` keeps its reasons, and the 17 messages that `src/features/entry` pins on the form branch do not change when that branch merges.

### `updateEntry`

The digest text is `['update-entry', 1, entryId, expectedRevision, amount, 'VND', categoryCode, localDate, description NFC]`. This is the layout that the comment in `commandDigest.ts` already names: type, version, target ID, expected revision, then the user fields. The command has no kind, because the kind cannot change.

These steps run in one write job:

1. Hash the digest text and read the receipt, exactly as `createEntry` does (`:196-213`). With a receipt: a failed hash gives `unknown`; another type or digest gives `operation-reused`; otherwise the result is `committed`, `replayed: true`, with `readOutcome(resultId)`. With no receipt and a failed hash, the result is `device-error`.
2. Read the row through `ENTRY_COLUMNS`. No row gives `gone`. A row that does not decode gives `stored-value-problem` with `[entryId]`. A revision other than `expectedRevision` gives `stale`.
3. Validate with the rules of create: `checkAmount`, `parseLocalDate`, `checkCategoryForKind(storedKind, …)` and `checkDescription`. `checkEntryDate` against `clock()` runs only when the date differs from the stored date.
4. Month total of the stored kind in the target month, `id <> ?`. A row that cannot be read gives `stored-value-problem` with its IDs. If the sum plus the new amount is not a safe integer, the result is `overflow`.
5. A stored revision of 9,007,199,254,740,991 gives `stored-value-problem`.
6. `UPDATE entry SET amount = ?, categoryCode = ?, localDate = ?, description = ?, revision = revision + 1 WHERE id = ? AND revision = ?`. The `changes` that `driver.run` returns must be 1. Otherwise the job throws, the runner rolls back, and the result is `storage-error`. `SELECT changes()` is not used (critique S1, proof 3).
7. `INSERT INTO mutation (…) VALUES (operationId, 'update-entry', digest, entryId, now())`.
8. `seq`, `createdAt`, `kind` and `currency` stay. The result is `committed` with the new entry.

### `deleteEntry`

The digest text is `['delete-entry', 1, entryId, expectedRevision]`. Steps 1 and 2 are those of update. Then `DELETE FROM entry WHERE id = ? AND revision = ?`, whose `driver.run` `changes` must be 1. Then the receipt `'delete-entry'`, with `resultId` = `entryId`. The result is `committed`, `entry: null, reason: 'deleted'`. There is no clock and no total check.

### Stale, gone, and a second delete

- The same ID again finds the receipt and answers `committed`, `replayed: true`. A retried delete is a success.
- A new ID on a row already gone answers `gone` and writes no receipt, because no row was removed by that operation.
- `stale` and `gone` carry no entry data.

### Overlap, replays after a delete, an unchanged update and NFD (rev 2)

Run on the stand-in (Node 24.24.0, one worker), each as the criteria ask:

- Two commands for one entry at revision 1, started together with different operation IDs (an update and a delete, or two updates): the queue runs them one after the other, the first commits, the second reads revision 2 and answers `stale`. One receipt of those operations.
- Two updates with the same operation ID started together: the first commits with `replayed: false`, the second finds its receipt and answers `replayed: true`. One receipt.
- After a delete, the earlier update command sent again to `updateEntry`, and the create command sent again to `createEntry`, find their receipts and answer `committed`, `replayed: true`, `entry: null`, `reason: 'deleted'`, and write nothing.
- **An update whose amount, category, date and note equal the stored ones commits: revision plus 1 and one receipt.** The command is an operation with its own receipt, so it is not skipped; whether to send it is the form's choice (edit-delete-screens). Settled here as a lead default; design step 6 already raised the revision on every update.
- A note in NFD is stored as typed. The digest text uses NFC, so the same command with the NFC text under the same operation ID answers `replayed: true` with the NFD entry.

### No cast for the decided results (rev 2)

The stand-in reused `Answer` for edits and needed a cast in `createEntry`. The code uses `class Answer<R> { constructor(readonly result: R) {} }` with two subclasses: `CreateAnswer extends Answer<SaveResult>`, thrown by `createEntry` and by the helpers it shares (`device`, `nextSeq`, the total check), and `EditAnswer extends Answer<EditResult>`, thrown by the edit steps. `createEntry` accepts only `CreateAnswer`; the edits accept both, since every `SaveResult` refusal is an `EditResult` one. No cast.

### The suite and the type check (rev 2)

- New shared cases are appended after the last case of `SHARED_CASES`, so that `shared-cases-kept` sees no removed line and no line added inside the existing cases.
- `update-move-month` uses the F1 of `docs/delivery.md` (no April entry), not the F1 of the listing case, which has 7,000 in April.
- `src/data/commandResolve.types.test.ts` holds a `// @ts-expect-error` above a committed `CommandResolve` without `sameCommand`. `npm run typecheck` judges it (fault 7 of `money-mutants`): on the stand-in it exits 0 with the field required and 2 (TS2578) with `sameCommand?:`. The file also has one Jest test, so that Jest accepts it.

### `resolveCommand` and `resolveOperation(operationId, command?)`

`resolveCommand(command)` takes an update or a delete command. It hashes the command and reads the receipt in a read job. It answers `not-committed` without a receipt. With a receipt it answers `committed` with `sameCommand: receipt.commandType === type && receipt.commandDigest === digest`, plus `readOutcome(resultId)`. A hash or read failure answers `unknown`. Its result type `CommandResolve` makes `sameCommand` required (critique S8).

`resolveOperation(operationId, command?)` (`:241`) adds the same field when a create command is given. Without one it answers as today, so every existing fake and test still fits. That the form passes the command is a criterion of edit-delete-screens.

## The PR 15 merge critique

The resolve compares digests, so an entry changed or deleted after the commit cannot turn a committed command into "not saved", and cannot turn another command into "saved". Proof: the critique ran a 25 s random check with a replay check and found no violation; criterion `resolve-digest` repeats the named cases.

## Delete for good, and what M3 needs

- `DATA_MODEL.md:12`: "No foreign key to entry: keep a receipt even after deletion."
- M3 adds `settlement.entryId` with a foreign key to `entry(id)`, and "restrict deletion of referenced rows" (`DATA_MODEL.md:7`). `DATA_MODEL.md:40`: "Block direct changes to linked entries until confirmed undo." The key backs only the delete. The critique ran it: a linked delete answers `storage-error`, so "Thử lại" could never work, and a linked update commits. **So M3 adds a `linked` refusal to `updateEntry` and `deleteEntry`, checked before the write. The key is a second guard for the delete only** (critique S6). This corrects the earlier text, which said the key alone protects linked entries.
- What M3 takes from this change: a delete in one transaction with an expected revision; revisions that grow on every update; receipts that answer after a delete.

## Schema

No migration. `entry.revision` and `mutation` exist since migration 1. `commandType` is free text, so `update-entry` and `delete-entry` need no `CHECK`. `SCHEMA_VERSION` stays 1, so there is no interrupted upgrade to recover from.

## Docs (critique S4)

- `DATA_MODEL.md:26`: "`create-entry` now; update, delete, budget and plan commands later" becomes "`create-entry`, `update-entry` and `delete-entry`; budget and plan commands later". Add that a delete removes the row for good and keeps its receipt, and the M3 `linked` rule above.
- `docs/context.md`, a new section "Decision log · edit and delete commands". One row records the coordinating agent's rule that the future check applies only to a changed date, "given as fixed in the coordinating agent's brief of 2026-12-31, not an owner decision". The other rows are lead defaults: delete for good with the receipt kept; `gone` without a receipt for a second delete; resolve by digest; the row count from `driver.run`.
- `README.md` and `.dev/project.md`: the storage layer has update and delete.

## Proofs

Stand-in on a scratch copy of main `398d87b` (`git archive`), in a new temporary directory, with node_modules from a worktree whose `package.json` and lockfile equal main's. Node 24.24.0, checked with `node -v` in the same process, one Jest worker. The stand-in implemented the steps above in a module of its own, on the real opener, queue and runner over `node:sqlite`, with `faultDriver`. 17 tests passed. The output it printed:

1. **M1, the ends of a fault.** On F1, the move of `e2` to 2027-04-30 and Shopping, and the delete of `e2`:

   | Fault | Update | Delete |
   | --- | --- | --- |
   | `BEGIN` before | before, not-committed | before, not-committed |
   | `UPDATE entry` / `DELETE FROM entry` before | before, not-committed | before, not-committed |
   | `INSERT INTO mutation` before | before, not-committed | before, not-committed |
   | `COMMIT` before it runs | before, unknown, resolve not-committed | before, unknown, resolve not-committed |
   | `COMMIT` after it ran | after, unknown, resolve committed with sameCommand true | after, unknown, resolve committed with sameCommand true |

   The totals read [May, April] = [170000, 0] before, and [125000, 45000] after the update or [125000, 0] after the delete. So there are three ends, as the critique says, and the criterion now names all three.
2. **M2, the total without itself.** With May holding the edited entry at 9,999,999,999 and a seeded row of 9,007,199,254,740,991 − 10,000,000,000 − 125,000, an edit that stays in May at 9,999,999,999 commits in the correct build. In the build without `id <> ?` it answers `overflow`. A move into an April seeded at 9,007,199,254,740,991 − 10,000 answers `overflow` in both builds, so only the in-month edit shows the fault. Driver log of the move: correct build `{UPDATE: 1, DELETE: 0, INSERT INTO entry: 0}`; the delete-plus-insert build `{0, 1, 1}`, with the same rows and the same totals. So only the log tells them apart.
3. **S1, a silent write.** With `UPDATE entry` or `DELETE FROM entry` set to resolve without running (`noop`), the correct build (`changes` of `driver.run`) answers `storage-error` with no receipt and the entry unchanged. The `SELECT changes()` build answers `committed` and writes the receipt.

The scratch copy was deleted. Not run: the full Jest suite, the kill tests (the critique ran a kill before and after `COMMIT` for both commands), and anything on a device.
