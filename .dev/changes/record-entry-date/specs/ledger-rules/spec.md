# Delta for Ledger Rules

Pure calendar rules for the kit's calendar, in `src/shared/rules`, with no React, Expo, database or `Date` (`src/shared/rules/boundary.test.ts`). The year in the date text of a day in another year is D9 of 2026-12-31 (point 9 of the answer "Đồng ý tất cả" on the departures, passed on by the coordinating agent).

## ADDED Requirements

### Requirement: Calendar month
The system SHALL provide `calendarMonth(month: LocalMonth)` returning the number of days and the weekday of the first day (Monday 0 to Sunday 6) by integer arithmetic over the proleptic Gregorian calendar, for every month from 0001-01 to 9999-12, and `weekdayOf(date: LocalDate)` with the same numbering. It SHALL throw a `RangeError` for a value that `parseLocalMonth` or `parseLocalDate` refuses.

#### Scenario: Known weekdays
- WHEN `weekdayOf` is called for 0001-01-01, 1900-03-01, 2000-02-29, 2027-05-01 and 9999-12-31
- THEN it returns Monday, Thursday, Tuesday, Saturday and Friday

#### Scenario: Month lengths
- WHEN `calendarMonth` is called for 1900-02, 2000-02, 2027-02 and 2027-04
- THEN it returns 28, 29, 28 and 30 days

#### Scenario: Malformed month
- WHEN `calendarMonth` is called with "2027-13"
- THEN it throws a `RangeError`

### Requirement: Entry date text
The system SHALL provide `formatEntryDate(date, today, language)` in `src/shared/rules/formatEntryDate.ts`. It SHALL return the date part of the text of record-entry-form ("Hôm nay, 21 tháng 5" / "Today, May 21" for today), and add the year for a day in another year than `today`. The prefix "Ngày" / "Date" SHALL stay in `entryFormCopy.datePrefix`: a rule may not hold the word `Date` (`src/shared/rules/boundary.test.ts:51`), and copy lives in `src/shared/i18n`. `formDateText` of `src/features/entry/EntryForm.tsx` SHALL become `` `${datePrefix}: ${formatEntryDate(…)}` ``, and its own `ENGLISH_MONTHS` and `plainDay` (the third copy of the month names, reviewer finding 9) SHALL go. `src/shared/rules/formatDayLabel.ts` SHALL export `formatPlainDay(date, language)`, the day and month without a year that `formatDayLabel` already returns for another day; `formatDayLabel`'s output SHALL stay as it is, because `src/features/ledger/LedgerScreen.month.test.tsx` pins its label of another year without a year.

#### Scenario: Today and another year
- WHEN `formatEntryDate` is called for (2027-05-21, 2027-05-21) and (2026-12-30, 2027-05-21) in each language
- THEN it returns "Hôm nay, 21 tháng 5", "Today, May 21", "30 tháng 12, 2026" and "December 30, 2026"
