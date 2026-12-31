# Design: edit-delete-entry

## Overview

There are two storage commands next to `createEntry`, and the Add form's phase table serves them too. The commands use `entry.revision` and the `mutation` receipts of migration 1, so no migration is needed. On the screen, a row opens a second instance of the draft store, holding the stored entry as its target. Results, banners, notices and the outcome slot follow the Add flow, with the exceptions named below. The answers to the brief's points 1 to 7 are in the sections of the same names.

## 1. The commands

### `updateEntry`

Command: `{ operationId, entryId, expectedRevision, amount, categoryCode, localDate, description }`. It has no kind, because the kind is the stored one (fixed already). Digest text: `['update-entry', 1, entryId, expectedRevision, amount, 'VND', categoryCode, localDate, description.normalize('NFC')]`. This follows the layout already written in `commandDigest.ts`: type, version, target ID, expected revision, then the user fields.

These steps run in one write job, in this order:

1. Hash the digest text. Read the receipt by `operationId`. If there is a receipt and the hash failed, the result is `unknown`. If the type or digest differs, the result is `operation-reused`. If both match, the result is `committed`, `replayed: true`, with the entry as it is now, or `entry: null` with `deleted` or `stored-value-problem` (as for create). The receipt comes before every check (fixed already).
2. If there is no receipt and the hash failed, the result is `device-error`.
3. Read the row through `ENTRY_COLUMNS`. If there is no row, the result is not-committed `gone`. If the row does not decode, the result is `stored-value-problem` with `[entryId]`. If the stored revision is not `expectedRevision`, the result is `stale`. Neither answer carries the entry's data.
4. Validate with the rules of create. The category is checked against the stored kind. The future check (`checkEntryDate` against `clock()`) runs only when `localDate` differs from the stored date. A stored date that became future through a zone change is kept, and its amount can be corrected (fixed already).
5. Month total: add up the rows of the stored kind in the target month, without the entry itself (`id <> ?`). A row that cannot be read gives `stored-value-problem`. A sum plus the new amount beyond the safe range gives `overflow`. Excluding the entry itself means a date edit does not count it twice (M1 breakdown critique, M4).
6. A stored revision of 9,007,199,254,740,991 gives `stored-value-problem`, because `revision + 1` must stay a safe integer.
7. `UPDATE entry SET amount, categoryCode, localDate, description, revision = revision + 1 WHERE id = ? AND revision = ?`. Then `SELECT changes()`. Anything other than 1 throws inside the job, and the runner rolls back (`storage-error`). Then insert the receipt `(operationId, 'update-entry', digest, entryId, now())`.
8. `seq`, `createdAt`, `kind` and `currency` stay. The result is `committed` with the new entry (revision + 1).

### `deleteEntry`

Command: `{ operationId, entryId, expectedRevision }`. Digest text: `['delete-entry', 1, entryId, expectedRevision]`. Steps 1 to 3 are those of update. Then `DELETE FROM entry WHERE id = ? AND revision = ?`, with `changes()` = 1, and the receipt `(operationId, 'delete-entry', digest, entryId, now())`. The result is `committed` with `entry: null, reason: 'deleted'`. A delete has no clock check and no total check: removing a row cannot overflow, and an unreadable row elsewhere in the month does not block it.

### Stale, gone, and a second delete

- The same operation ID again, from a double tap or Thử lại after `unknown`, finds the receipt and answers `committed` (`replayed: true`). A retried delete is a success.
- A delete with a new operation ID for a row that is already gone answers not-committed `gone` and writes no receipt. A receipt claims that this operation removed the row, and it did not. In M1 this can only come from a form opened on an old list. The screen shows it as "Giao dịch đã bị xóa." on the Ledger, not as an error (owner question 6).
- `stale` and `gone` are new refusals in their own type, `EntryEditRefusal`, apart from `EntryRefusal`. That keeps the 17 reasons of `REASON_MESSAGES` that `draftPhases.test.ts:782` pins.

### Resolve against the command (PR 15 merge critique)

After `unknown`, the current `resolveOperation(operationId)` returns the entry as it is now, and the phase table compares it with the first command (`entryMatchesCommand`). If the entry changed in between, the app says it was not saved and invites a second entry. If it was deleted, it says "Đã lưu." with no row. Two measures close this:

1. **Identity by digest (PR 1, storage).** The repository gets `resolveCommand(command)` for update and delete, and `resolveOperation(operationId, command?)` for create, where the second argument is optional so that the existing fakes still fit. The repository hashes the command, reads the receipt, and returns `committed` with `sameCommand: receipt.commandType === type && receipt.commandDigest === digest`, plus the outcome as now. If the hash fails, the result is `unknown`. The phase table (PR 2) takes `sameCommand` when it is present: `true` gives "Đã lưu." or "Đã xóa.", and `false` gives the earlier-version path. When it is absent, as in the fakes of the existing tests, `entryMatchesCommand` stays. The outcome month comes from the command, not from the entry as it is now. Why the digest and not the first revision: a revision only says that something changed, while the digest says whether this command was the one committed. The digest is already stored and needs no schema change.
2. **No second change while one is unsettled (PR 2, screen).** While any draft, Add or edit, is in a locked phase (`reopening`, `saving`, `unknown`, `resolving`, `reused`), a row tap opens that held draft's form, not the tapped entry (owner question 9). So in the app nothing can change the entry between `unknown` and Thử lại. A change made outside the app is still answered correctly by measure 1.

Criteria `resolve-digest` (storage, all three types: the entry is changed and deleted in SQL between `unknown` and the resolve) and `held-operation` (App).

**Read again on `unknown`.** Today the Ledger is not read again when a save becomes `unknown`. This change bumps the shell's `refresh` when any draft enters `unknown`, so the Ledger shows what is stored while the banner says it is unsure. The read waits in the queue behind the failed job, and a broken connection is replaced first (existing runner rule). No existing test pins the number of reads: `App.results.test.tsx:228-272` only asserts "greater than". Criterion `refresh-on-unknown`. It is owner question 10, because it is visible.

### Delete for good or a tombstone

The row is deleted for good, and its receipt stays. Reasons, from `DATA_MODEL.md`:

- `mutation` has "No foreign key to entry: keep a receipt even after deletion". The receipt was designed for rows that are removed.
- M3 adds `settlement.entryId FK entry` with "restrict deletion of referenced rows", and AC-10 says "Require undo before deleting a linked expense" and "Delete a payment-created expense on undo". A real `DELETE` lets the foreign key refuse the deletion of a linked expense. A tombstone row would still satisfy the key, so the database would no longer protect the link. M3 then adds a `linked` refusal to `deleteEntry`, checked before the `DELETE` and backed by the key.
- With a tombstone, every read (list, totals, Analysis, link candidates, search) would need `deletedAt IS NULL`. It would also need migration 2, and it would keep the amount and note of a deleted entry on the phone, which the hash-only receipt avoids (entry-storage critique, S5).
- What M3 needs from this change: `deleteEntry` as one transaction with an expected revision; revisions that grow on every update, so a stale form is refused ("Increment affected revisions even on undo"); and receipts that answer after a delete. All three are here.

## 2. Schema

No migration. `entry.revision INTEGER NOT NULL CHECK (typeof(revision) = 'integer' AND revision >= 1)` and `mutation (operationId, commandType, commandDigest, resultId, committedAt)` exist since migration 1. `commandType` is free text, so `update-entry` and `delete-entry` need no `CHECK` change. `resultId` is the entry ID for both. `SCHEMA_VERSION` stays 1, so there is no interrupted upgrade to recover from. Ran on node:sqlite (Node 24.24.0) with the `CREATE` statements of `MIGRATION_1`: an `UPDATE` that moves 45,000 Food to 2027-04-30 Shopping gives revision 2 with the first `seq`, and May leaves 125,000; a `2027-02-30` date is refused by the date `CHECK`; an update with an old revision changes 0 rows; a `DELETE` leaves both receipts. `ALTER TABLE ... ADD COLUMN` also works on the `STRICT` table, so a tombstone was possible; it was rejected for the reasons above.

## 3. The phase table and the store

One table serves Add and edit. There is no second copy. What changes in `src/features/entry/draftPhases.ts`:

| Item | Change | Pinned by |
| --- | --- | --- |
| `PHASES` | unchanged (11). A delete in flight is `saving` with `inFlight.call: 'delete'` | `draftPhases.test.ts:491` |
| `TABLE_EVENTS` | unchanged. The new events go in `EDIT_EVENTS` (`openEntry`, `delete`, `updated`, `deleted`), with their own completeness test over all 11 phases in the new `draftPhases.edit.test.ts` | `:513` |
| `REASON_MESSAGES` | unchanged (17). New `EDIT_REASON_MESSAGES` for `stale` and `gone` | `:782` |
| `DraftState` | adds `target: { entry, revision, lost: 'stale' \| 'gone' \| null } \| null` (null on an Add draft) and `deleting: boolean`. `INITIAL_STATE` adds `null` and `false` | type only |
| `DraftEvent` | adds `openEntry`, `delete`, and `updated`/`deleted` results of type `EntryEditSaveResult` | |
| `Call` / `InFlight` | adds `update` and `delete` | |
| `Outcome.notice` | adds `deleted` and `gone` | |
| `save()` | with a target, builds the update command from the fields and the target. The kind comes from the target. The future check skips a date equal to the stored date. Nothing changed gives an ended draft and no call (owner question 4) | |
| `created()` | its body becomes `answered(state, call, operationId, result)` for create, update and delete. `stale` and `gone` set `target.lost` and the phase `refused`. A `gone` answer to a delete ends the draft with the outcome `gone` | |
| `resolved()` | takes `sameCommand` when present (section 1) | |
| `leave()` | asks when `target ? isChanged(state) : isTyped(fields)`. With `target.lost`, it asks nothing (D3) | |
| `isTyped` | unchanged. The new `isChanged` compares the fields with the target | |
| `open()` | unchanged for Add | |

`openEntry` from `none` gives `editing` with fields from the entry: the amount as digit text without grouping, the category, the note, `chosenDate` and `shownDate` set to the stored date, and a new operation ID. Because `chosenDate` is set, `showToday()` never moves the date. A delete event in `editing`, `refused` or `retryable` sends `{ call: 'delete' }` with a new ID and `deleting: true`. In the locked phases it is ignored, like a second press.

`src/features/entry/draftStore.ts`: `run()` handles `update` and `delete` through a new optional `deps.editRepository`. New methods `openEntry(entry, revision)` and `remove()`. The resolve call passes the stored command. `DeliveredResult` stays. The edit store is a second `createDraftStore` in `src/app/entryEditDraft.ts` on `globalThis.__tallybookEditDraft` (D4). `EntryPort` is unchanged, because existing tests build it as a literal. The edit store takes `EntryPort & { repository: EntryEditRepository }`, and `ledgerStorage()` proves that the real opener fits it.

`LedgerEntry` gains `revision`. The repository already returns it. `testing/fakePort.tsx` (not a test file) defaults it to 1.

No existing test changes, and so no reason needs to be listed. If implementation finds one, the PR lists it with its reason, and the criterion `existing-tests-unchanged` fails until the lead accepts it.

## 4. What the person sees

| Situation | Form | Ledger |
| --- | --- | --- |
| Row tapped | "Giao dịch", with amount, category (expense only), date line and note, then Lưu and "Xóa giao dịch". No kind toggle | |
| Hủy/back/Ledger tab, unchanged | leaves | as before |
| Back on a changed form | "Bỏ các thay đổi?" · "Tiếp tục sửa" / "Bỏ" (owner question 3) | |
| Edit saved, same month | ends | refresh, "Đã lưu." |
| Edit saved, other month or kind | ends | moves to the entry's month and kind (`showOutcome`), "Đã lưu.", "Về tháng hiện tại" when that month is past (owner question 1) |
| Xóa giao dịch | confirmation "Xóa giao dịch": badge, note or category name, amount, then "Xóa" and "Hủy". Hủy returns to the form (prototype) | |
| Delete committed | ends | same month, row gone, total lowered, "Đã xóa.", focus there (owner question 2) |
| Slow (2 s) | "Vẫn đang lưu…" / "Vẫn đang xóa…", form locked | |
| 15 s | stall advice; for an edit or a delete it ends "…xem Sổ." or names the month of the stored command's date (owner question 8) | after leaving: save or delete banner with "Mở lại", plus the advice |
| Failed | "Chưa lưu được. Bản nháp vẫn còn." / "Chưa xóa được.", with Thử lại; the draft is kept | after leaving: "Giao dịch chưa được lưu." / "…xóa." with "Mở lại" |
| Unknown | "Chưa chắc đã lưu." / "Chưa chắc đã xóa.", with Thử lại | the month is read again (owner question 10); banner |
| Stale | "Giao dịch này vừa thay đổi. Hãy quay lại Sổ và mở lại."; Lưu and Xóa send nothing | refresh |
| Gone (edit) | "Giao dịch đã bị xóa." (prototype); Lưu and Xóa send nothing | refresh |
| Gone (delete) | ends | "Giao dịch đã bị xóa." in the slot |
| Killed during either | | nothing said after the restart (owner question 11, like L8) |

## 5. An entry that cannot be read

The Ledger of a month with an unreadable row shows the error and the entry IDs, with no list (accepted for PR 15). So that row cannot be tapped and cannot be edited. Offering "Xóa" next to each ID would need:

- a separate command that deletes by ID without a revision check, because the revision itself may be damaged;
- a confirmation that cannot show the amount or the note;
- care to offer it only for `stored-value-problem` and not for `overflow`, where the rows are sound.

That is about half a day. It deletes for good something the person cannot see. Recommendation: not in M1; keep the error until a repair change. This is owner question 13, not a decision.

## 6. Accessibility

- A row becomes a control. `TransactionRow` already renders a `Pressable` with `accessibilityRole="button"`, the existing name from `accessibleRowName` ("Phở, Ăn uống, Chi 45.000 ₫"), and the focus outline whenever `onPress` is given. `LedgerScreen` passes `onRowPress`. No hint (D7). The touch target is `size.rowMinHeight`, checked by `touchTarget.test.tsx`.
- The edit form keeps the order and the focus rules of the Add form (lead default 7 of 3b). "Xóa giao dịch" uses the destructive button. The confirmation is a page in the edit pane, with its title as a header.
- After a delete the row is gone. `AccessibilityInfo.setAccessibilityFocus` moves focus to the "Đã xóa." line, which is also a polite live region. After an edit is saved, focus moves to "Đã lưu." the same way, because the row may have moved to another month. The Add flow does not change. Jest can check the call. What TalkBack says is checked on the device.

## 7. Size and order

| PR | Content | Estimate |
| --- | --- | --- |
| 1 `edit-delete-commands` | two commands, digests, resolve against a command, about 12 storage suite cases, faults at five points, kill tests, device suite names | about 1 day |
| 2 `edit-delete-screens` | phase table extension and its tests, edit store, form edit mode, confirmation, row press, shell (pane, banners, notices, read on unknown, held operation), copy, whole-App tests, docs, one device session | about 1.5 days |

PR 1 is useful and safe alone: no screen calls the commands, and the storage suite proves AC-04 for them. It adds no migration, so a budget change that adds its own table (migration 2) touches `migrations.ts`, which PR 1 does not. The two overlap only in the case lists of `storageSuite.ts`, where the conflict is textual. They can run in parallel, in either merge order. PR 2 touches `AppShell.tsx`, `navigation.ts` and `LedgerScreen.tsx`, where budget screens add a tab and the remaining balance. It must not run in parallel with budget screens, though it can run beside a budget storage-only PR. PR 2 stacks on PR 1.

## Proofs

Scratch copy of `387163d` (`git archive`) in a new temporary directory, node_modules from the worktree at the same commit, Node 24.24.0 (checked with `node -v` in the same process), one Jest worker:

1. Type sketch: `revision` on `LedgerEntry` (with `fakePort` defaulting it), `EntryUpdateCommand`, `EntryDeleteCommand`, `EntryEditRefusal`, `EntryEditSaveResult` and `EntryEditRepository` in the entry ports, `target`/`deleting` in `DraftState`, the `update`/`delete` calls and `updated`/`deleted` events, `EDIT_REASON_MESSAGES`, and `run()` in the store for the new calls. `npx tsc --noEmit` reported one error: `EntryForm.tsx:106` indexes `REASON_MESSAGES` with the wider refusal type, which is app code that PR 2 changes. No test file had an error. `npx jest --maxWorkers=1 src/features src/shared src/app/AppShell` passed: 56 suites, 182 tests.
2. A first sketch that added `stale` and `gone` to `EntryRefusal` failed `draftPhases.test.ts` "maps every reason of createEntry to a message" (17 keys). Hence `EntryEditRefusal` apart.
3. The node:sqlite run in section 2.

Not run: the whole Jest suite, the kill tests, anything on a device. The scratch copy was deleted.
