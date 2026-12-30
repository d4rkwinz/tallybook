# Codebase Analysis: record-entry-ledger

Generated: 2026-12-30
Scope: the Ledger on stored data, on the storage of entry-storage (PR 7 at `3c87a59`)

## Code Facts
- [Direct] The Ledger renders a fixed `0` and the empty message and takes only `strings` and `monthLabel` — `src/features/ledger/LedgerScreen.tsx:7-44`
- [Direct] App resolves the language and month and renders the Ledger with no storage — `src/app/App.tsx:14-25`
- [Direct] `ledgerDatabase()` creates one opener per JavaScript context on `globalThis` — PR 7 `src/data/ledgerDatabase.ts:19-30`
- [Direct] The opener states are `opening`, `ready`, `failed`, `too-new`, `closed` — PR 7 `src/data/openDatabase.ts:14-19`
- [Direct] `MonthList` and `MonthTotals` carry `stored-value-problem`, `overflow` and `storage-error` — PR 7 `src/data/entryRepository.ts:51-59`
- [Direct] `listMonth` orders by `localDate DESC, seq DESC` and `monthTotals` folds each kind with `checkedSum` — PR 7 `src/data/entryRepository.ts:251-293`
- [Direct] All jobs run through one FIFO queue — PR 7 `.dev/archive/2026-12-30-entry-storage/design.md:5`
- [Direct] Two reads called in different ticks with a save between them disagree; called in one tick they agree — critique of record-entry, M3 (ran on `node:sqlite`)
- [Direct] `TransactionRow` takes `language` and `copy` separately and tests `entry.description === ''` — `src/shared/ui/TransactionRow.tsx:24-30,48`
- [Direct] The font-scale check reads only `src/shared/ui` — `src/shared/ui/boundary.test.ts:4-5,56-61`
- [Direct] There is no on-navy outline token — `src/shared/ui/tokens.ts:37`
- [Direct] The prototype filters the list by kind under "Đã chi / Đã thu", labels days "Hôm nay", "Hôm qua", "N tháng 5" and shows each day's sum — `prototype/lam-dem.html:144,156,159` and its `dayLabel`
- [Direct] The App tests read "0 ₫" at once after `render` — `src/app/App.test.tsx:31-38,56-57`
- [Direct] `run-as` cannot be used on the release-variant APK, which is not debuggable — `scripts/verify-apk.sh:92` (critique M8)

## Execution Flow
1. **Entry**: `index.ts` → `src/app/App.tsx`: language, today, `ledgerStorage()`, `ledgerMonth`, `kind`
2. **Step**: `src/features/ledger/useLedgerMonth.ts`: `getState()`; in ready both reads in one tick → snapshot
3. **Step**: PR 7 `src/data/entryRepository.ts`: `listMonth`, `monthTotals` through the queue
4. **Step**: `src/features/ledger/LedgerScreen.tsx`: state message, or toggle, total and day groups

## Affected Files
| File | Why |
|------|-----|
| `src/app/App.tsx`, `src/app/ledgerStorage.ts` | Root, month and kind |
| `src/features/ledger/*` | Port, view model, screen |
| `src/shared/ui/TransactionRow.tsx`, `tokens.ts`, `KindToggle.tsx` | Kit |
| `src/shared/i18n/ledgerCopy.ts`, `src/shared/rules/formatDayLabel.ts` | Copy and day label |
| Existing tests named in `proposal.md` | Retired or adjusted |

## Conventions to Follow
- Tests next to code, one behaviour per test name — `src/shared/ui/TransactionRow.test.tsx`
- Copy in `src/shared/i18n` with parity tests — `src/shared/i18n/strings.test.ts`
- Colours only in `tokens.ts` — `src/shared/ui/boundary.test.ts`

## Tests Covering the Flow
- `src/app/App*.test.tsx`, `src/features/ledger/LedgerScreen*.test.tsx`: the empty Ledger today
- PR 7 `src/data/*.test.ts`: the reads this change relies on
