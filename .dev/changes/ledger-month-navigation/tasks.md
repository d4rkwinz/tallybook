# Tasks: ledger-month-navigation

## Progress: [0/10]

## 1. Kit

- [ ] 1.1 `src/shared/i18n/monthNavigationCopy.ts` · Test: `src/shared/i18n/monthNavigationCopy.test.ts`
- [ ] 1.2 `src/shared/ui/MonthStepper.tsx`: glyphs hidden, names only in `accessibilityLabel`, 48 dp, disabled · Test: `src/shared/ui/MonthStepper.test.tsx`
- [ ] 1.3 `ledgerOldAmountsCopy` in `src/shared/i18n/ledgerCopy.ts` (a separate export; `ledgerCopy` and `ledgerStalledCopy` unchanged) · Test: `src/shared/i18n/ledgerOldAmountsCopy.test.ts`

## 2. Ledger and shell

- [ ] 2.1 `src/features/ledger/LedgerScreen.tsx`: optional `navigation`, live wrapping title, scroll to the top on a month change · Test: `src/features/ledger/LedgerScreen.navigation.test.tsx`
- [ ] 2.2 `src/app/navigation.ts`: `pastOrNull` with `import type { LocalMonth }` · Test: `src/app/navigation.test.ts`
- [ ] 2.3 `src/app/AppShell.tsx`: shown month, updaters, effect, return link · Test: `src/app/App.navigation.test.tsx`, `src/app/App.navigation.clock.test.tsx`
- [ ] 2.4 `src/app/AppShell.tsx`: outcome month from `readToday()`, notice rule, banner order · Test: `src/app/App.navigation.outcome.test.tsx`
- [ ] 2.5 `src/features/ledger/useLedgerMonth.ts` and `LedgerScreen.tsx`: 15 s per entry into opening, the stall line below the opening message, the carry-over across a replaced connection, the timer cleared when opening ends or on unmount (L9) · Test: `src/features/ledger/LedgerScreen.opening.test.tsx`
- [ ] 2.6 `src/features/ledger/LedgerScreen.tsx`: the old-amount line below the stall line, only above a kept month view (L10) · Test: `src/features/ledger/LedgerScreen.oldAmounts.test.tsx`

## 3. Docs

- [ ] 3.1 `docs/context.md` (the owner decisions of 2026-12-31, passed on by the coordinating agent: the buttons ‹ and ›; D8, D10 and D11 of the answer "Đồng ý tất cả" on the departures; L1, L2, L3, L9 and L10 of the answer "Đồng ý tất cả" on the step 3 list; lead defaults 1, 2, 4, 5, 10 and 13 to 18, 3, 6 and 11 narrowed, 7, 8, 9 and 12 retired), `README.md`, `.dev/project.md`; `docs/setup.md` is not touched (the device steps come with 3b) · Check: criterion `docs-digest`

---

## Notes

- Read against the tests of record-entry-form (second reading): no whole-App test lists the Ledger's controls, and the shell already has the banner order of this change.
- The device checks of this change run in the session of record-entry-date.
- This change still writes nothing to storage: no file of `src/data` changes (criterion `no-storage-writes`).
- `criteria.draft.json` holds 34 criteria (26 before the owner's answer on the step 3 list; added: `no-storage-writes`, `old-amounts-copy`, `opening-advice-at-15s`, `opening-advice-replaced`, `opening-advice-ends`, `old-amounts-kept-month`, `old-amounts-not-first-read`, `ledger-advice-mutants`).
- Existing tests that hold the exact stall line stay unchanged: `src/features/ledger/LedgerScreen.advice.test.tsx`, `src/features/ledger/LedgerScreen.live.test.tsx` and `src/app/AppShell.banners.test.tsx` (the stall line's `Text` keeps its exact text; the old-amount line is a sibling in its own region). `src/app/App.reopen.test.tsx` holds a reopen for 15 s behind the hidden Ledger, which now shows the stall line; it asserts nothing about it and stays unchanged.
