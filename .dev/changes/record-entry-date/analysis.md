# Codebase Analysis: record-entry-date

Generated: 2026-12-31
Scope: a person picks an earlier day in a calendar and saves into a past month; the advice names that month.

## Code Facts
- [Direct] `previousMonth` and `nextMonth` throw outside 0001-01 to 9999-12; `isFutureDate` and `checkEntryDate` exist — `src/shared/rules/localDate.ts:12-13,84-117`
- [Direct] `formatDayLabel` labels another year's day without a year, and a Ledger test pins it — `src/shared/rules/formatDayLabel.ts:1-7`, `src/features/ledger/LedgerScreen.month.test.tsx:131`
- [Direct] The rules boundary refuses `\bDate\b` in `src/shared/rules` — `src/shared/rules/boundary.test.ts:51-52`; ran: the stand-in mutant (4)
- [Direct] `readToday()` reads the device zone at the call — `src/platform/today.ts:17`
- [Direct] The repository refuses a future date against its own clock — `src/data/entryRepository.ts:139-160`
- [Direct] The expo-localization plugin adds `locale` to `configChanges`, so a locale change does not recreate the activity — `docs/setup.md:171`
- [Direct] `DESIGN.md` and the prototype write "Hủy" — `DESIGN.md:29`, searched: `grep -c Hủy prototype/lam-dem.html`
- [Direct] The prototype's quick entry has an HTML date input limited to the current month — `prototype/lam-dem.html:172`
- [Direct] record-entry-form (rev 4, accepted on 2026-12-31: Save sends the shown date) lists the date text "Ngày: Hôm nay, 21 tháng 5" and the advice texts, and maps `future` to "…Hãy lưu lại để dùng ngày hôm nay." — `.dev/changes/record-entry-form/proposal.md` (Copy)
- [Direct] Expo SDK 57 names datetimepicker 9.1.0 and `@expo/ui` ~57.0.26 — ran: `npm pack expo@57.0.34`, `bundledNativeModules.json:6,8`
- [Unknown] Which texts do the tests of record-entry-form read exactly? — searched: its code is being written and is not on this branch

## Execution Flow
1. **Entry**: date field → `store.showToday()` → `CalendarDialog` (`onChoose`) → `store.edit({ chosenDate })`
2. **Step**: Save → `chosenDate ?? shown date` (record-entry-form rev 4); a chosen day after today → `future-chosen` and the day stays; a shown date after today → rev 4 moves it to today
3. **Step**: `committed` → outcome → 3a's shown month, "Đã lưu."
4. **Step**: held or `unknown` → the advice names the month when it is not the current one

## Affected Files
| File | Why |
|------|-----|
| `src/shared/rules/calendar.ts`, `formatEntryDate.ts` | New rules |
| `src/shared/ui/FieldButton.tsx`, `CalendarDialog.tsx`, `src/shared/i18n/entryDateCopy.ts` | New kit and copy |
| `src/features/entry/*`, `src/app/AppShell.tsx` | Form and advice |

## Conventions to Follow
- No `Date` in `src/shared/rules` and, by this change, in the calendar kit
- Kit boundary (`src/shared/ui/boundary.test.ts`); 48 dp (`src/shared/ui/tokens.ts:71`)
- Whole-App tests on `node:sqlite` under the project's 30 s Jest limit

## Tests Covering the Flow
- record-entry-form criteria `date-follows-today`, `result-refusal-inline`, `result-never-settles`, `shell-banners` (their tests come with that change)
- ledger-month-navigation `App.navigation.test.tsx`
