# Codebase Analysis: ledger-month-navigation

Generated: 2026-12-31
Scope: two month buttons on the Ledger, one month limit, the shell around them.

## Code Facts
- [Direct] The shell of record-entry-form holds `nav: Navigation` with `ledgerMonth`, changed by the reducers of `src/app/navigation.ts` (`showOutcome`, `backToCurrentMonth`, …), and passes `nav.ledgerMonth ?? currentMonth` to `LedgerScreen` — `src/app/AppShell.tsx` (`AppShell`), read at 944147b
- [Direct] `useLedgerMonth` keys reads by month and drops a result of an old key — `src/features/ledger/useLedgerMonth.ts:58-78`
- [Direct] The month title is a `header` Text without a live region — `src/features/ledger/LedgerScreen.tsx:181-183`
- [Direct] The pinned case expects only the two radios as controls — `src/features/ledger/LedgerScreen.month.test.tsx:173-198`
- [Direct] `App.persist.test.tsx` expects no text "Tháng trước" or "Tháng sau" (notes of its fixtures) — `src/app/App.persist.test.tsx:121-122`
- [Direct] A file of `src/app` whose text matches `type LocalMonth` fails the rules boundary — `src/shared/rules/boundary.test.ts:63-66`; ran: stand-in `navigation.ts`
- [Direct] `previousMonth` throws before 0001-01 — `src/shared/rules/localDate.ts:84-93`
- [Direct] The prototype shows the month as fixed text with a search button to its right — `prototype/lam-dem.html:136`
- [Direct] record-entry-form (rev 3) sets `ledgerMonth` after a committed save, shows "Về tháng hiện tại" and "Đã lưu.", and clears the notice when the shown month changes — `.dev/changes/record-entry-form/specs/entry-form/spec.md` ("Ledger after a save")
- [Direct] No test of `src/app` or `src/features/entry` lists the Ledger's controls (searched for `findControls`, `expectNoControls` and unnamed `getAllByRole('button')`); the shell already renders banner, notice, return link, Ledger in that order — `src/app/*.test.tsx`, `src/app/AppShell.tsx`, read at 944147b

## Execution Flow
1. **Entry**: `MonthStepper` press → `navigation.onPrevious` / `onNext` from the shell
2. **Step**: `setNav((n) => showPreviousMonth(n, current))` (or `showNextMonth`) → `shownMonth(nav, current)` → `LedgerScreen month`
3. **Step**: `useLedgerMonth` new key → reads; old results dropped
4. **Step**: outcome of a save → `pastOrNull(entry month, monthOf(readToday()))`

## Affected Files
| File | Why |
|------|-----|
| `src/shared/ui/MonthStepper.tsx`, `src/shared/i18n/monthNavigationCopy.ts` | New |
| `src/features/ledger/LedgerScreen.tsx` | Prop, title, scroll |
| `src/app/navigation.ts`, `src/app/AppShell.tsx` | Limit and shell |

## Conventions to Follow
- Kit boundary (`src/shared/ui/boundary.test.ts`); 48 dp (`src/shared/ui/tokens.ts:71`)
- Tests next to code; whole-App tests with the 30 s limit of the project (package.json)

## Tests Covering the Flow
- `src/features/ledger/LedgerScreen.month.test.tsx`, `src/app/App.month.test.tsx`, `src/app/App.persist.test.tsx`
