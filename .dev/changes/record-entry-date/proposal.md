# Proposal: Record an earlier day, and save into past months

**Status**: approved

## Summary

A person opens a calendar from the form's date field, picks an earlier day, and saves it into a past month. The Ledger then shows that month with "Đã lưu." and "Về tháng hiện tại". When a save into another month does not finish, the advice names that month. This is change 3b of the third part (lead default). It is stacked on ledger-month-navigation (3a), which brings the month buttons, and on record-entry-form at its accepted rev 4, whose rules it keeps: Save stores the date shown on the form. With this change the date shown is the chosen day when one is chosen. Its one device session checks 3a too.

## Motivation

record-entry-form records local today only. After a kill, a person could not check whether a past-month entry was stored, and might type it again (record-entry-form critique, M2). 3a lets the Ledger show any earlier month. This change adds the day itself. After a restart, the entry of the previous month is one press on "Tháng trước" away, with one more press for each month before it. The advice of a save that did not finish names the month to look at. The app still says nothing after a kill (lead default 14 of record-entry-form); the owner accepted this as a known limit of the first version (L8). In that case the person must go to that month (Risks; entry-form spec, Known limit).

## Requirements

### Problem Statement
A person cannot record yesterday's expense or any earlier day.

### Target Users
A person who records personal spending and income in VND on an Android phone, in Vietnamese or English.

### User Stories
1. As a person, I want to record an expense or an income on an earlier day, so that my months are complete.
2. As a person, I want to be told which month to look at when a save into another month does not finish, so that I do not type it twice.

### Success Criteria
- [ ] The day chosen in the calendar reaches storage as that `YYYY-MM-DD`, with no `Date`; a day after today cannot be chosen, and a chosen day after today at the press, or after a retry, gets the message of a chosen day (Choosing a day; Date of the command).
- [ ] On every path the date on the screen is the date that Save sends: `chosenDate` when it is set, otherwise the shown date of record-entry-form rev 4. A future chosen day asks for another day and stays; a future shown date moves to today (Date of the command).
- [ ] The calendar marks as selected the day that Save would send (Choosing a day, untouched date after midnight).
- [ ] The form keeps the accepted date text "Ngày: Hôm nay, 21 tháng 5" (Date field).
- [ ] A save into a past month shows that month with "Đã lưu." and "Về tháng hiện tại". After a restart it is one press on "Tháng trước" for the previous month, and one more press for each month before it (Saved into another month).
- [ ] A held or uncertain save into another month names that month in its advice; the current month keeps the accepted text (Advice that names the month).
- [ ] A day chosen and kept across leaving the form and coming back is the day that Save sends (Choosing a day, chosen day after leaving and coming back).
- [ ] After the process ends during a save into an earlier month, the app opens on the current month and says nothing; this known limit is stated and tested (Known limit: restart after a save into an earlier month).
- [ ] On the emulator, for 3a and 3b: the release build saves into the previous month and finds it after a force-stop. The chosen day holds west of UTC. A font size change with the calendar open loses nothing. A width of 360 dp and font scale 2 stay usable. The clock over a year end keeps a past month and clamps the current one.

### Constraints
- Settled by the owner: VND only, no future-dated entries, device-only storage (`docs/context.md:19`).
- record-entry-form at contract rev 4, accepted on 2026-12-31 (digest 74d89a8d0cf2d2d33ddff59e5916d9d2b463aabc64be30900dbf8fffdc6bf2ba; text in commit `f68cafc`, archived `criteria.draft.json`). Rev 4 carries the owner's answer on the saved day (below): Save sends the shown date, which is local today while the form is untouched and is pinned at the first edit; when that date is in the future at the press, nothing is stored, "Ngày này chưa tới. Hãy lưu lại để dùng ngày hôm nay." shows, the form shows local today, and the next Save sends it; a retry keeps the stored command. One rule that the text of rev 4 does not spell out, which its dev builds (a rule set by the lead on 2026-12-31, not an owner decision): when the storage itself answers `future` for a draft without a chosen day, on a first save or a retry, the form also moves its date to today. Since `c2acb13` of `feat/record-entry-form` every banner above the Ledger has "Mở lại", the saving banner too, and it opens the locked form. Its phase table, outcome slot, banners, "Đã lưu.", "Về tháng hiện tại", the earlier-version notice and its date text are used as they are. Only the variant of design.md, "What of record-entry-form this touches", is added. This change was read against the accepted rev 4 and that rule (design.md, "The date on the screen is the date that is sent").
- Needs from ledger-month-navigation (3a, `feat/ledger-month-navigation` at `d463d39`, contract rev 2 accepted): `MonthStepper` with the prototype's round look, `pastOrNull` and the shown month; the outcome's month compared with the later of the month of `readToday()` and the rendered one (`laterDate` in the outcome effect of `AppShell`); the one slot above the Ledger, at least 48 dp high (`testID="shell-slot"`), which holds "Đã lưu." and "Về tháng hiện tại" and stays empty on the current month (agreed by the owner for 3a, "Đồng ý cả sáu", recorded there); and `src/app/App.navigation.test.tsx` at the merge base.
- Owner decisions of 2026-12-31, passed on by the coordinating agent (recorded in `docs/context.md`). Nothing else in this change is an owner decision. Below, D8 is point 8 of the answer on the departures and L4 is point 4 of the answer on the step 3 list.
  - The date is chosen in the app's own calendar; every past day can be chosen, a future day cannot.
  - Asked which day a form typed before midnight and saved after it stores, the owner wrote "Ngày đang hiện trên form, đồng ý đổi hai tiêu chí": the day shown on the form, and two criteria of record-entry-form change for it (rev 4). In this change the day shown is `chosenDate` when one is chosen.
  - Asked about eleven departures from the prototype, the owner wrote "Đồng ý tất cả". Of these, this change uses:
    - D8: while an earlier month is shown, there is also a button "Về tháng hiện tại" (built in 3a; a save into a past month ends on that month with it).
    - D9: a day in another year shows the year too.
    - D10: the Ledger banners "Đang lưu…", "Chưa chắc đã lưu" and "Giao dịch chưa được lưu", with "Mở lại", while a save is unsettled. Their exact texts are the copy of record-entry-form, where the saving banner now has "Mở lại" too; the month in the advice is L7.
    - D11: the first form records today only, picking an earlier day follows in the next step (this change, still in M1), and the owner gets a trial build only when both are in. The trial build therefore comes after this change is merged, not before.
  - Asked about ten points of the step 3 list, the owner wrote "Đồng ý tất cả". Of these, this change uses (points 1 to 3, 9 and 10 are in ledger-month-navigation):
    - L4: the date line can be tapped and opens the calendar "Chọn ngày": weeks start on Monday, future days are dimmed, one tap chooses and closes, there is a "Hủy" button.
    - L5: a chosen day stays across midnight. With none chosen, opening the calendar moves the date to the new today. With a day chosen, leaving asks "Bỏ giao dịch đang nhập?".
    - L6: if the clock moves back and makes the chosen day a future day, Save says "Ngày này chưa tới. Hãy chọn ngày khác." and stores nothing.
    - L7: for a save into an earlier month that takes over 15 s or is unknown, the advice names the month: "…rồi mở lại và xem Tháng 4, 2027 trong Sổ trước khi nhập lại."
    - L8: known limit: if the app is killed during a save into an earlier month, it next opens on the current month and says nothing; the person must go to that month to look. This is a known limit of the first version (entry-form spec, "Known limit: restart after a save into an earlier month").
  - The wording stays a draft; the owner reviews it with a trial build.
- Decided by the coordinating agent, not an owner answer (recorded in `docs/context.md` as such). The coordinating agent decided these on 2026-12-31, inside what the owner had approved: the app's own calendar, and the ten details of moving between months and choosing a day.
  - C1: the calendar has its own ‹ ›, stops at the current month, and opens on the month of the chosen day; Android back closes it without a change.
  - C2: pressing the date line closes the keyboard.
  - C3: when the clock moves back and the chosen day becomes a future day, the message stands under the date line, the day stays, and Save refuses until another day is chosen. A date that the app filled in moves to today instead.
  - C4: while a save runs, the date line is dimmed and cannot be pressed; an open calendar closes.
  - C5: at very large text the calendar scrolls; on a very narrow screen the day cells get narrower so that all seven days show.
- Lead defaults, neither owner answers nor decisions of the coordinating agent (recorded in `docs/context.md`). Retired and narrowed numbers are kept so that the other defaults keep theirs:
  1. The app's own calendar is built in the kit (`CalendarDialog`) over the pure rule `calendarMonth`, with no native package (the owner decided on the app's own calendar; how it is built is the lead's).
  2. Narrowed on 2026-12-31 (future days dimmed is now L4, the refusal at Save after the clock moved back is L6). What stays a lead default: every past day is carried out as every day from 0001-01-01 on, the first day the date rules allow, and the latest day is local today read when the calendar opens. A local today that moves back through a zone change counts as the clock moving back.
  3. Retired on 2026-12-31: Monday first, one tap that chooses and closes, and "Hủy" are L4; Android back closing the calendar without a choice is C1.
  4. Narrowed on 2026-12-31 (opening the calendar with no chosen day moves the date to today is L5; opening on the month of the chosen day is C1). What stays a lead default: when the chosen day is after today (the clock moved back), the calendar opens on the month of today, the earlier of the two; and `DraftStore.showToday()` is a store method outside the phase table. Since Save sends the shown date (rev 4), moving the date to today is no longer needed to keep the calendar and Save in step (critique M6); it stays because L5 asks for it.
  5. Retired on 2026-12-31: the year for a day in another year is now D9. `formatEntryDate` carries it out.
  6. Narrowed on 2026-12-31 (the message at Save after the clock moved back is L6; its place under the date line, the day kept and Save refusing until another day is C3). What stays a lead default: the same message, with the day kept, for a `future` answer of the storage after a retry of a chosen day, picked before the map of record-entry-form.
  7. Focus on an error of the date field is an accessibility focus event with a scroll into view, because `focus()` does nothing on a `Pressable` (critique M8); the focus order is amount, date, note.
  8. "Đã lưu." stays as it is (lead decision on Open Question 3).
  9. Narrowed on 2026-12-31 (the advice naming the month is now L7). What stays a lead default: the variant is used in all three advices (the form's, the banner's and the second-`unknown` one), and the entry's month is compared with the month of the rendered today.
  10. API 24 is checked at the M1 exit check, not in this PR (lead decision on Open Question 4).
  11. Retired on 2026-12-31: the spelling "Hủy" is now L4.
  12. Corrected on 2026-12-31: every test of this change runs under the project's Jest limit of 30 s (`testTimeout` 30000 in `package.json`, from the change test-time-limit on main); no test of this change sets a limit of its own.
  13. Retired on 2026-12-31: closing the keyboard when the date line is pressed is C2 (carried out with `Keyboard.dismiss()`).
  14. The English drafts ("Choose a date", "Cancel", "This date has not come yet. Choose another day.", the English advice end) are the lead's; the owner reviews the wording with the trial build.
  15. The weekday row "T2 T3 T4 T5 T6 T7 CN" / "Mon … Sun" is hidden from accessibility, and each day cell is named by its full date ("Thứ Sáu, 30 tháng 4, 2027" / "Friday, April 30, 2027").

### Open Questions
- None.

## Copy

New texts only. The texts of the form, the shell and the Ledger come from record-entry-form, ledger-refresh-and-kit and ledger-month-navigation.

| Key | Vietnamese | English |
|---|---|---|
| Date text, another year | Ngày: 30 tháng 12, 2026 | Date: December 30, 2026 |
| Calendar title | Chọn ngày | Choose a date |
| Calendar close | Hủy | Cancel |
| Weekday row (hidden from accessibility) | T2 T3 T4 T5 T6 T7 CN | Mon Tue Wed Thu Fri Sat Sun |
| Day cell name | Thứ Sáu, 30 tháng 4, 2027 | Friday, April 30, 2027 |
| Weekday names in a cell name | Thứ Hai … Thứ Bảy, Chủ Nhật | Monday … Sunday |
| Future date, a chosen day | Ngày này chưa tới. Hãy chọn ngày khác. | This date has not come yet. Choose another day. |
| Advice end, another month | …rồi mở lại và xem Tháng 4, 2027 trong Sổ trước khi nhập lại. | …open it again, and look at April 2027 in the Ledger before you enter it again. |

Not new: the message for a future shown date, "Ngày này chưa tới. Hãy lưu lại để dùng ngày hôm nay." / "This date has not come yet. Save again to use today.", is record-entry-form's and stays as it is. It is true there, because the form then shows today and the next Save sends it; for a chosen day it would not be true, so a chosen day gets its own message.

## Scope

### In Scope
- `src/shared/rules/calendar.ts` and `src/shared/rules/formatEntryDate.ts`.
- The kit: `FieldButton` and `CalendarDialog`, plus `src/shared/i18n/entryDateCopy.ts`.
- The form: the date field, `chosenDate?` in the draft, the calendar's open state, the date of the command, the message of a chosen day, the focus event.
- The advice variant for another month, on the form and in the shell's banner.
- The device session for 3a and 3b.
- `docs/context.md` rows, `docs/setup.md` (device steps, draft copy, recreation facts), `README.md`, `.dev/project.md`.

### Out of Scope
- Month navigation itself: ledger-month-navigation (3a).
- A stored last month, or a message after a restart about an interrupted save.
- A native date dialog, search, edit, delete, charts, budget, recurring fees.

## Departures from the approved prototype

For the design review. Three groups decide: the owner (answers of 2026-12-31, passed on by the coordinating agent), the coordinating agent (C1 to C5, 2026-12-31, inside what the owner approved, not an owner answer), and the lead (lead defaults).

| Departure | Why |
|---|---|
| The prototype's quick entry uses an HTML date input limited to the current month (`prototype/lam-dem.html:172`). This change uses the app's own calendar, where every past day can be chosen and a future day cannot | Owner: the app's own calendar, every past day, no future day. Tapping the date line, the title "Chọn ngày", Monday first, future days dimmed, one tap that chooses and closes, and "Hủy" are L4. Coordinating agent: the calendar's own ‹ ›, its open month and back without a change (C1), the keyboard closed (C2), the dimmed line while a save runs (C4), scrolling and narrow cells (C5). Lead: the weekday row and day names (15), 0001-01-01 (2) |
| An own calendar replaces the platform's | Owner decision (the app's own calendar); building it in the kit is lead default 1 |
| The date text shows the year for a day in another year ("Ngày: 30 tháng 12, 2026") | D9: a day of last December must not read as this December |
| A save into a past month ends on that month with "Đã lưu." and "Về tháng hiện tại" in the slot above the Ledger | D8; the button and the slot come with 3a. The Ledger going to the month of the saved entry is L2, recorded in 3a |
| The first form recorded today only; this change adds the earlier day, and the owner's trial build waits for it | D11 |
| The banner, form and second-`unknown` advice name the month for a save into another month ("…xem Tháng 4, 2027 trong Sổ…") | Owner: L7. Lead: that all three advices carry it and the month is compared with the rendered today (9) |
| A chosen day made future by the clock gets "Ngày này chưa tới. Hãy chọn ngày khác." under the date line and stays until another day is chosen; a filled-in date moves to today | Owner: L6 (the message, nothing stored) and the answer on the saved day (a filled-in date). Coordinating agent: the place, the day kept, Save refusing until another day (C3). Lead: the same after a retry of a chosen day (6), the focus order (7) |

## Affected Areas

| Area | Impact |
|------|--------|
| `src/shared/rules/calendar.ts`, `formatEntryDate.ts` | New pure rules |
| `src/shared/ui/FieldButton.tsx`, `CalendarDialog.tsx`, `src/shared/i18n/entryDateCopy.ts` | New kit parts and copy |
| `src/features/entry/*` (from record-entry-form) | Date field, chosen day, message key, focus event, advice variant |
| `src/app/AppShell.tsx` (from record-entry-form) | Banner advice variant |
| `docs/context.md`, `docs/setup.md`, `README.md`, `.dev/project.md` | Decisions and state |

## Dependencies

- record-entry-form merged; ledger-month-navigation (3a) merged, with the needs listed under Constraints.
- No new package. Contract with `--owner-review` and `--risk money`. Owner-review path: `docs/context.md`.

## Risks

| Risk | Mitigation |
|------|------------|
| If the process ends during a save into a past month, the app opens on the current month, says nothing and does not name the month; the person must go to that month (critique M7) | Accepted by the owner as a known limit of the first version (L8), recorded in the entry-form spec and in `docs/context.md`. The advice before a kill names the month (L7). The previous month is one press away |
| The calendar shows one day while Save sends another (critique M6) | Moot under rev 4: Save sends the chosen day or else the shown date, and the calendar marks the same day. Opening with no chosen day still moves the shown date to today, because L5 asks for it |
| A message that says to "save again" after a retry, which cannot help (critique M5) | The key of a chosen day is picked before the map |
| `focus()` on the date field does nothing on Android (critique M8) | `sendAccessibilityEvent(node, 'focus')` and a scroll into view |
| The grid cuts Sunday on a 360 dp phone (should-fix 3) | Cells are one seventh wide with at most 12 dp of side space; checked at 360 dp on the device |
| A form test of record-entry-form reads a text this change touches | Only the advice for another month changes. Both changes are read again against the form's tests before their contracts |
| React Native's `Modal` on API 24 | Checked at the M1 exit check |

## Decision Rationale (WHY)

### Why a calendar in the kit?
**Context:** a day must reach storage as a local `YYYY-MM-DD`. The native dialog works in timestamps (`Common.java:182-226`). It hangs a second open (`DatePickerModule.java:150-153`) and clamps the last day differently on API 24 and 25 (`RNDatePickerDialogFragment.java:128-147`). The oracle confirmed these lines in 9.1.0.
**Decision:** `CalendarDialog` over integer rules, with no `Date` (lead decision).
**Alternatives:** datetimepicker 9.1.0, which has better TalkBack proof and a year picker, but behaviour that only a device can test; `@expo/ui`, not checked further.
**Trade-offs:** about 300 to 400 lines and an accessibility surface of our own.

### Why name the month in the advice?
**Context:** after a kill the app opens on the current month with 0 ₫, and a person who follows "look at the Ledger" sees nothing (critique M7).
**Decision:** for another month, the three advice texts name it; the current month keeps the accepted text.
**Trade-offs:** one variant of an accepted text, for a case that no accepted criterion reaches (design.md).
