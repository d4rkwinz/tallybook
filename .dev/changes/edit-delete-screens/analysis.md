# Codebase Analysis: edit-delete-screens

Read at `387163d` (`feat/record-entry-day`).

## Code Facts

- `src/features/entry/draftPhases.ts`: 11 phases, 20 table events, `REASON_MESSAGES` with 17 reasons, all pinned by `draftPhases.test.ts:491`, `:513` and `:782`. The create call is built at `:483` (save), `:511` (tryAgain) and `:606` (reopened). `committed()` (`:346`) takes the date from the entry or the command. `entryMatchesCommand` decides at `:581`.
- `src/features/entry/draftStore.ts`: one store per context through `entryDraft()` on `globalThis`, and `run()` switches over `Call`.
- `src/features/entry/ports.ts`: `EntryPort` is built as a literal in tests (`AppShell.test.tsx:22`, `EntryForm.save.test.tsx:24`, …), so it gains no required member.
- `src/features/entry/EntryForm.tsx`: `fieldDate()` (`:72`) and `advice()` (`:78`) read `command.localDate`. The focus event is `AccessibilityInfo.sendAccessibilityEvent(node, 'focus')` (`:184`).
- `src/features/ledger/ports.ts`: `LedgerEntry` has no `revision`. Tests build it through `testing/fakePort.tsx` `entry()`, which is not a test file.
- `src/shared/ui/TransactionRow.tsx`: a `Pressable` button with name and focus outline when `onPress` is given. `LedgerScreen.tsx:262` passes none.
- `src/app/AppShell.tsx`: one store, `bannerOf`, the outcome through `showOutcome`, notices `saved | earlier`, back through `store.leave()`.
- `src/app/navigation.ts:69-77`: `showOutcome` sets `tab: 'ledger'` (`:71`).
- `src/platform/today.ts:17` `readToday()` over `localToday` (`clock.ts:34`). `scripts/jest-time-zones.cjs` runs only `src/platform/clock.zones.test.ts`.
- `prototype/lam-dem.html:170-177`: editor "Giao dịch", no kind toggle, "Xóa giao dịch". The removal page "Xóa giao dịch" with badge, note and amount, then "Xóa" and "Hủy" (Hủy back to the editor). "Giao dịch đã bị xóa.".

## Conventions to Follow

- Tests first, next to the code. A new file where an existing one is pinned. One Jest worker.
- Every refusal has a typed message row. Copy lives in `src/shared/i18n` in both languages.

## Tests Covering the Flow

`draftPhases*.test.ts`, `draftStore.test.ts`, `EntryForm.*.test.tsx`, `LedgerScreen.*.test.tsx`, `AppShell*.test.tsx`, `App.*.test.tsx`. None changes.
