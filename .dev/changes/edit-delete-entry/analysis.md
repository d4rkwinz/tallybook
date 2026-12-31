# Codebase Analysis: edit-delete-entry

Read at `387163d` (`feat/record-entry-day`).

## Code Facts

- `src/data/entryRepository.ts`: `createEntry` runs one write job in this order: digest, receipt, clock, validation, month total, ID, `seq`, `INSERT entry`, `INSERT mutation`. `resolveOperation` reads the receipt and `readOutcome(resultId)`. `readOutcome` returns `deleted` for a missing row. That already covers update and delete receipts.
- `src/data/commandDigest.ts`: the digest layout is fixed: type, version, target ID, expected revision, user fields. Create writes `null, null` for the target and the revision. Update and delete fill them.
- `src/data/migrations.ts`: `entry.revision` (≥ 1, an integer) and `mutation` (free-text `commandType`, no foreign key) exist since migration 1. `SCHEMA_VERSION` is 1.
- `src/data/decodeEntry.ts`: `ENTRY_COLUMNS` guards `revision`, and `StoredEntry` carries it.
- `src/features/entry/draftPhases.ts`: 11 phases, 20 table events, and `REASON_MESSAGES` with 17 reasons, all pinned by `draftPhases.test.ts`. `Call` is create, resolve or retry. `entryMatchesCommand` decides "saved" or "earlier" after a resolve.
- `src/features/entry/draftStore.ts`: one store per context, through `entryDraft()` on `globalThis`. `run()` switches over `Call`.
- `src/features/entry/ports.ts`: `EntryPort.repository` has `createEntry` and `resolveOperation`. Tests build it as a literal (`AppShell.test.tsx:22`, `EntryForm.save.test.tsx:24`, …), so it must not gain required members.
- `src/features/ledger/ports.ts`: `LedgerEntry` has no `revision`. Test files build it only through `testing/fakePort.tsx` `entry()` (not a test file).
- `src/shared/ui/TransactionRow.tsx`: it already renders a `Pressable` button with the row's name and focus outline when `onPress` is given. `LedgerScreen.tsx:262` passes none.
- `src/app/AppShell.tsx`: one store, banners through `bannerOf`, the outcome through `showOutcome`, and the notice `saved | earlier`.
- `prototype/lam-dem.html:170-177`: the editor is titled "Giao dịch", has no kind toggle, and ends with "Xóa giao dịch". The removal page "Xóa giao dịch" shows the badge, the note and the amount, then "Xóa" and "Hủy". Hủy returns to the editor. A save on a removed entry says "Giao dịch đã bị xóa.".

## Execution Flow

Row tap → shell → `editStore.openEntry(entry, revision)` → the form in the edit pane → Lưu → `step(save)` → `{ call: 'update' }` → `repository.updateEntry` → one write job → result → `answered()` → the outcome → `showOutcome` → the Ledger of the entry's month, read again. A delete follows the same path with `remove()` and `{ call: 'delete' }`.

## Affected Files

See proposal.md, Affected Areas.

## Conventions to Follow

- Tests first, next to the code. One Jest worker. A new test file when an existing one is pinned.
- Every refusal reason has a typed message row. Reasons never come from error messages.
- Copy lives in `src/shared/i18n`, in both languages.
- Storage cases go in `storageSuite.ts`, so they run on node:sqlite and on the device.

## Tests Covering the Flow

`storageSuite.node.test.ts`, `kill.node.test.ts`, `entryRepository.callOrder.test.ts`, `draftPhases*.test.ts`, `draftStore.test.ts`, `EntryForm.*.test.tsx`, `LedgerScreen.*.test.tsx`, `AppShell*.test.tsx`, `App.*.test.tsx`. None changes.
