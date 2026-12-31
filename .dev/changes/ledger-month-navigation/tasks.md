# Tasks: ledger-month-navigation

## Progress: [10/10]

## 1. Kit

- [x] 1.1 `src/shared/i18n/monthNavigationCopy.ts` · Test: `src/shared/i18n/monthNavigationCopy.test.ts`
- [x] 1.2 `src/shared/ui/MonthStepper.tsx`: previous before the title slot and next after it, glyphs hidden, names only in `accessibilityLabel`, 48 dp, `focusOutline` when focused, disabled with `disabledOpacity` · Test: `src/shared/ui/MonthStepper.test.tsx`
- [x] 1.3 `ledgerOldAmountsCopy` in `src/shared/i18n/ledgerCopy.ts` (a separate export; `ledgerCopy` and `ledgerStalledCopy` unchanged) · Test: `src/shared/i18n/ledgerOldAmountsCopy.test.ts`

## 2. Ledger and shell

- [x] 2.1 `src/features/ledger/LedgerScreen.tsx`: optional `navigation`, live wrapping title, scroll to the top on a month change · Test: `src/features/ledger/LedgerScreen.navigation.test.tsx`
- [x] 2.2 `src/app/navigation.ts`: `pastOrNull` comparing year and month, with `import type { LocalMonth }`; `showPreviousMonth` unchanged on 0001-01 so that `previousMonth` never throws · Test: `src/app/navigation.test.ts`
- [x] 2.3 `src/app/AppShell.tsx`: shown month, updaters, effect, return link, ‹ disabled on 0001-01; a restart starts on the current month with Đã chi (criteria `shell-year-boundary`, `shell-first-month`, `app-not-stored`) · Test: `src/app/App.navigation.test.tsx`, `src/app/App.navigation.clock.test.tsx`
- [x] 2.4 `src/app/AppShell.tsx`: outcome month from `readToday()`, notice rule, banner order · Test: `src/app/App.navigation.outcome.test.tsx`
- [x] 2.5 `src/features/ledger/useLedgerMonth.ts` and `LedgerScreen.tsx`: 15 s per entry into opening, the stall line below the opening message, the carry-over across a replaced connection, the timer cleared when opening ends or on unmount (L9) · Test: `src/features/ledger/LedgerScreen.opening.test.tsx`
- [x] 2.6 `src/features/ledger/LedgerScreen.tsx`: the old-amount line below the stall line, only above a kept month view, never above a kept read error, stored value problem or overflow (L10) · Test: `src/features/ledger/LedgerScreen.oldAmounts.test.tsx`

## 3. Docs

- [x] 3.1 `docs/context.md` (the owner decisions of 2026-12-31, passed on by the coordinating agent: the buttons ‹ and ›; D8, D10 and D11 of the answer "Đồng ý tất cả" on the departures; L1, L2, L3, L9 and L10 of the answer "Đồng ý tất cả" on the step 3 list; lead defaults 1, 2, 4, 5, 10 and 13 to 18, 3, 6 and 11 narrowed, 7, 8, 9 and 12 retired), `README.md`, `.dev/project.md`; `docs/setup.md` is not touched (the device steps come with 3b) · Check: criterion `docs-digest`

## 4. Early review (findings of 2026-12-31)

- [x] 4.1 Test first, then one slot of at least 48 dp above the Ledger in `src/app/AppShell.tsx` for the notice and the link, empty and hidden from TalkBack otherwise; the two-line case read from the styles in design.md · Check: the slot tests of `src/app/App.navigation.outcome.test.tsx`; the device session of record-entry-date for three quick taps
- [x] 4.2 Test first, then `followCurrentMonth` clears the notice when it lets go of a held month, and only then · Check: `src/app/navigation.test.ts`, `src/app/App.navigation.outcome.test.tsx`
- [x] 4.3 Test first, then the outcome month is compared with the later of the month of `readToday()` and the rendered current month; lead default 10, the spec delta and design.md say so · Check: `outcome-stale-today`, fault 12 and the new whole-App test
- [x] 4.4 `docs/context.md`: D10 in the words the owner was asked, the slot in lead default 5 and the departures, and that Jest measures no layout; `docs/setup.md` unchanged · Check: criterion `docs-digest`

---

## Notes

- Read against the tests of record-entry-form (second reading): no whole-App test lists the Ledger's controls, and the shell already has the banner order of this change.
- The device checks of this change run in the session of record-entry-date.
- This change still writes nothing to storage: no file of `src/data` changes (criterion `no-storage-writes`).
- `criteria.draft.json` holds 37 criteria (26 before the owner's answer on the step 3 list; added: `no-storage-writes`, `old-amounts-copy`, `opening-advice-at-15s`, `opening-advice-replaced`, `opening-advice-ends`, `old-amounts-kept-month`, `old-amounts-not-first-read`, `ledger-advice-mutants`; rev 2 added `shell-year-boundary`, `shell-first-month` and `app-not-stored` and reworded `past-or-null`, `old-amounts-not-first-read`, `shell-two-presses-one-act`, `screen-buttons-pass-through`, `stepper-disabled`, `stepper-names-without-text` and fault (10) of `navigation-mutants`, as the tester's ack of rev 1 asked).
- Existing tests that hold the exact stall line stay unchanged: `src/features/ledger/LedgerScreen.advice.test.tsx`, `src/features/ledger/LedgerScreen.live.test.tsx` and `src/app/AppShell.banners.test.tsx` (the stall line's `Text` keeps its exact text; the old-amount line is a sibling in its own region). `src/app/App.reopen.test.tsx` holds a reopen for 15 s behind the hidden Ledger, which now shows the stall line; it asserts nothing about it and stays unchanged.
