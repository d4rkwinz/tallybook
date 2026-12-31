# Tasks: record-entry-date

## Progress: [0/12]

## 1. Rules and kit

- [ ] 1.1 `src/shared/rules/calendar.ts` · Test: `src/shared/rules/calendar.test.ts`
- [ ] 1.2 `src/shared/rules/formatEntryDate.ts` · Test: `src/shared/rules/formatEntryDate.test.ts`
- [ ] 1.3 `src/shared/i18n/entryDateCopy.ts` · Test: `src/shared/i18n/entryDateCopy.test.ts`
- [ ] 1.4 `src/shared/ui/FieldButton.tsx` · Test: `src/shared/ui/FieldButton.test.tsx`
- [ ] 1.5 `src/shared/ui/CalendarDialog.tsx` (uses `MonthStepper` of 3a) · Test: `src/shared/ui/CalendarDialog.test.tsx`

## 2. Form

- [ ] 2.1 `src/features/entry/*`: the date field, `calendarOpen`, `chosenDate?` in `DraftFields` through `store.edit`, `isTyped`, `DraftStore.showToday()` for the calendar opening on today, the close on lock, `formDateText` from `formatEntryDate` · Test: `src/features/entry/EntryForm.date.test.tsx`
- [ ] 2.2 `src/features/entry/*`: the date of the command (`chosenDate ?? shown date` of rev 4, the field showing the same date), `future-chosen` before the send and for a `future` answer with the day kept, the shown-date refusal of rev 4 left as it is, the focus event · Test: `src/features/entry/EntryForm.date.test.tsx`
- [ ] 2.3 Remount, the discard question, and the chosen day after leaving and coming back · Test: `src/app/App.calendar.test.tsx`

## 3. Past months and advice

- [ ] 3.1 Save into a past month, restart (the known limit L8: no banner, no notice, no month named), an older month, unknown over midnight · Test: `src/app/App.pastMonth.test.tsx`
- [ ] 3.2 The advice variant on the form and in the shell · Test: `src/app/App.advice.test.tsx`

## 4. Docs and device

- [ ] 4.1 `docs/context.md` (the owner decisions of 2026-12-31, passed on by the coordinating agent: the app's own calendar and its range; D8, D9, D10 and D11 of the answer "Đồng ý tất cả" on the departures; L4 to L8 of the answer "Đồng ý tất cả" on the step 3 list, with L8 as the known limit of the first version; the answer on the saved day, "Ngày đang hiện trên form, đồng ý đổi hai tiêu chí"; then, in a group of its own, "Decided by the coordinating agent, not an owner answer", C1 to C5 of 2026-12-31; then the lead defaults 1, 7, 8, 10, 12, 14 and 15, with 2, 4, 6 and 9 narrowed, 3, 5, 11 and 13 retired, and 12 corrected to the 30 s limit), `docs/setup.md` (device steps, draft copy, recreation facts), `README.md`, `.dev/project.md` · Check: criterion `docs-digest`
- [ ] 4.2 One build and one emulator session for 3a and 3b · Check: `device-calendar-past-month`, `device-zone-west`, `device-recreate-calendar`, `device-clock-last`

---

## Notes

- `criteria.draft.json` holds 40 criteria (38 before the owner's answer on the step 3 list; added then: `date-chosen-after-leave`, and `past-month-restart` also checks the known limit L8; added for the answer on the saved day: `date-future-shown`).

- Before the contract, read this change again against the tests of record-entry-form and the code of ledger-month-navigation. After record-entry-form is archived, turn the entry-form requirements into MODIFIED requirements.
