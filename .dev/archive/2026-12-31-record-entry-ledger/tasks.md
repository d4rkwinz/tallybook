# Tasks: record-entry-ledger

## Progress: [11/11]

## 1. Kit corrections

- [x] 1.1 TransactionRow reads `entryCopy[language]`, drops `copy`, treats a blank note as empty in title and name; update the calls in `TransactionRow.test.tsx` and `touchTarget.test.tsx` · Test: `src/shared/ui/TransactionRow.language.test.tsx`
- [x] 1.2 Font-scale scan over every non-test file under `src` · Test: `src/testing/fontScale.test.ts`
- [x] 1.3 `focusOutlineOnNavy` #8993EB in `tokens.ts`; add it to `tokens.test.ts` · Test: `src/shared/ui/contrast.navy.test.ts`
- [x] 1.4 `KindToggle` (radio group, surface light or navy) · Test: `src/shared/ui/KindToggle.test.tsx`
- [x] 1.5 `formatDayLabel(date, today, language)` · Test: `src/shared/rules/formatDayLabel.test.ts`

## 2. Ledger on stored data

- [x] 2.1 Port types in `src/features/ledger/ports.ts`; `src/app/ledgerStorage.ts` assigns `ledgerDatabase()` to the port type; the storage boundary allows only this file and checks it with the import scanner that U1 of storage-guards leaves on main · Test: `src/app/storageBoundary.test.ts`, `src/app/App.storage.test.tsx`
- [x] 2.2 `useLedgerMonth`: `getState()` on each notification and once more after `subscribe()`, data only in `ready` also after the first snapshot, one snapshot in one tick, reading state, late results dropped, read retry, and one exhaustive map of the reasons by `reason` and `ids` with the month read error as the run-time default · Test: `src/features/ledger/useLedgerMonth.test.tsx`
- [x] 2.3 `LedgerScreen` with `month`, `kind`, `onKindChange`; state messages; day groups with labels and `checkedSum` sums; `categoryCode` mapped to `category`; day labels computed from the current today at render time, not stored in the snapshot; one `SectionList` (one section per day, month label and summary as its list header, no sticky headers); copy in `src/shared/i18n/ledgerCopy.ts` · Test: `src/features/ledger/LedgerScreen.states.test.tsx`, `src/features/ledger/LedgerScreen.month.test.tsx`, `src/shared/i18n/ledgerCopy.test.ts`
- [x] 2.4 `App.tsx` holds `ledgerMonth` (null follows today) and `kind` · Test: `src/app/App.ledgerState.test.tsx`
- [x] 2.5 Real opener on `node:sqlite` through the whole App: persistence after a new opener, rows and totals agreeing with a save queued between the reads (with its control run), a seeded overflow and a seeded bad row, and the empty Ledger of a new file in both languages · Test: `src/app/App.persist.test.tsx`
- [x] 2.6 Retire `LedgerScreen.baseline.test.tsx`, `ledgerBaseline.json`, `LedgerScreen.tokens.test.tsx`, and exactly four test names: in `LedgerScreen.test.tsx` "shows the Vietnamese empty Ledger" and "shows the English empty Ledger" (their strings move to `App.persist.test.tsx` and `LedgerScreen.month.test.tsx`) and "renders no control", in `App.test.tsx` "opens no database and renders no control"; keep every other name; give `App.test.tsx`, `App.month.test.tsx`, `App.zoneError.test.tsx` the `node:sqlite` opener mock and `findBy…` after the snapshot; update `.dev/project.md`; check the prototype digest · Check: criterion `existing-test-scope`

---

## Notes

- Run Jest with one worker (`npx jest -w 1`) while a tester uses the emulator on the same Mac.
- Code started on 2026-12-30 by the lead's order. The parts that waited for storage-guards (PR 9) were done after it merged on 2026-12-31: `src/app/storageBoundary.test.ts` on the syntax scanner, part (c) of `real-opener-seeded-states` (a bad date is reported by the repository on this base), the `.dev/project.md` and `docs/setup.md` sentences, and two MODIFIED deltas from the PR 9 merge critique ("Existing results kept" names the new test file; F5 in "Three save results").
