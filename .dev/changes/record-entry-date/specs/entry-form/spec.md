# Delta for Entry Form

Another day for an entry, chosen in a calendar of the kit, saves into past months, and advice that names the month. It builds on record-entry-form (rev 4, accepted on 2026-12-31: Save sends the shown date) and on ledger-month-navigation (3a, contract rev 2). The phase table, the outcome slot, the banners (each with "Mở lại"), "Đã lưu." and "Về tháng hiện tại" in 3a's slot are used as they are. After record-entry-form is archived, the refresh of this change turns these requirements into MODIFIED requirements of "The entry form", "Save results" and "Leaving the form". Copy in quotes is draft copy listed in the proposal; the owner approves the Vietnamese copy before release. Owner decisions of 2026-12-31, passed on by the coordinating agent: the date is chosen in the app's own calendar, every past day and no future day; Save stores the day shown on the form ("Ngày đang hiện trên form, đồng ý đổi hai tiêu chí"); from the answer "Đồng ý tất cả" on the departures, "Về tháng hiện tại" while an earlier month is shown (D8), the year for a day in another year (D9), the save banners with "Mở lại" (D10) and this earlier day as the step after the first form (D11); from the answer "Đồng ý tất cả" on the step 3 list, the date line that opens the calendar "Chọn ngày" with Monday first, future days dimmed, one tap that chooses and closes and "Hủy" (L4), a chosen day kept across midnight, the date moved to the new today when the calendar opens with none chosen, and the discard question when leaving with a chosen day (L5), the refusal "Ngày này chưa tới. Hãy chọn ngày khác." at Save when the clock moved back (L6), the advice that names the month for a slow or unknown save into an earlier month (L7), and the known limit after a kill (L8). The wording stays a draft for the owner's trial build. Decided by the coordinating agent on 2026-12-31, inside what the owner approved and not an owner answer: the calendar's own ‹ ›, its open month and back without a change (C1), the keyboard closed when the date line is pressed (C2), the message under the date line with the day kept and Save refusing until another day, while a filled-in date moves to today (C3), the date line dimmed and the calendar closed while a save runs (C4), and the scroll and narrower cells (C5); and, grounded on the owner's later answer "Ngày đang hiện trên form, đồng ý đổi hai tiêu chí" (where it and L5 disagree, the day stored is the day shown), after a save that failed, opening the calendar does not change the date (C6), which narrows L5 for a draft whose save failed. Every other rule here (`showToday()`, 0001-01-01, the message for a `future` answer after a retry of a chosen day, the focus event and its order, the advice in all three places compared with the rendered today, the weekday row and the day names) is a lead default.

## ADDED Requirements

### Requirement: Date field
The system SHALL show the form's date in the kit's `FieldButton` as one text, exactly the date text of record-entry-form ("Ngày: Hôm nay, 21 tháng 5" / "Date: Today, May 21"). That text SHALL also be the field's accessible name. For a day in another year than local today, it SHALL add the year ("Ngày: 30 tháng 12, 2026" / "Date: December 30, 2026"). The text SHALL come from the pure function `formatEntryDate(date, today, language)` in `src/shared/rules/formatEntryDate.ts`; `formatDayLabel` SHALL NOT change. The draft SHALL hold the chosen day as an optional field, `chosenDate?: LocalDate`, absent until a day is chosen.

#### Scenario: Accepted text kept
- WHEN the form opens on 2027-05-21 in Vietnamese and in English
- THEN one text node reads "Ngày: Hôm nay, 21 tháng 5" (or "Date: Today, May 21"), and the field's accessible name is that text

#### Scenario: Another year
- WHEN the chosen day is 2026-12-30 and local today is 2027-05-21
- THEN the field reads "Ngày: 30 tháng 12, 2026" (or "Date: December 30, 2026")

### Requirement: Choosing a day
Pressing the date field SHALL first call `Keyboard.dismiss()`, so that a soft keyboard opened by the amount or the note never covers the calendar, and SHALL then call `DraftStore.showToday()`, a new store method outside the phase table (like `takeOutcome`), which reads `readToday()`, returns it, and, when no day is chosen and the draft is in `editing`, `refused` or `idError`, sets the draft's `shownDate` to it (L5). In `retryable` and `notSaved`, where a stored command waits to be sent again, it SHALL move nothing (C6, decided by the coordinating agent on 2026-12-31, not an owner answer: after a save that failed, opening the calendar does not change the date; it narrows L5 for a draft whose save failed). The calendar SHALL open with that day as its latest day and with the date that the field shows as its value: the stored command's date in `retryable` and `notSaved`, and `chosenDate ?? shownDate` otherwise, so the day it marks as selected is the day that the field shows and that Save would send. The calendar SHALL open on the earlier of the month of the draft date and the month of local today. One tap on an enabled day SHALL set `chosenDate` and close the calendar; back or "Hủy" / "Cancel" SHALL close it and leave the draft unchanged. No `Date` SHALL reach the draft, the command or storage. Only one calendar SHALL be open at a time. Its open state SHALL live in the form's React state, so a remount of the App closes it. The press SHALL read the store's phase: in a locked phase (`reopening`, `saving`, `unknown`, `resolving`, `reused`) the field SHALL be disabled, no calendar SHALL open, and an open calendar SHALL close when the draft locks. `chosenDate?: LocalDate` SHALL be an optional field of `DraftFields` in `src/features/entry/draftPhases.ts`, absent in `DEFAULT_FIELDS`. Choosing a day SHALL be the event "Edit a field" of the phase table, `store.edit({ chosenDate })`: it renews the ID after a definite `not-committed`, it is ignored in the locked phases, and `isTyped` SHALL count a chosen day, so it makes the draft a typed draft for the discard question.

#### Scenario: A day chosen
- WHEN local today is 2027-05-21, the person opens the calendar, moves to April 2027, taps 30 and saves
- THEN the field reads "Ngày: 30 tháng 4" and the command carries 2027-04-30

#### Scenario: Keyboard open when the calendar opens
- WHEN the amount field is focused with the soft keyboard shown and the date field is pressed
- THEN `Keyboard.dismiss()` is called once before the calendar shows, and the calendar shows

#### Scenario: Closed without a choice
- WHEN the calendar is open and the person presses back, and in another run "Hủy"
- THEN the calendar is closed and the draft is unchanged

#### Scenario: Untouched date after midnight
- WHEN an amount is typed at 23:59 on 2027-05-31 and the calendar is opened at 00:01 on 2027-06-01
- THEN the calendar shows June 2027 with 1 June selected, and a tap on 31 May then Save sends 2027-05-31

#### Scenario: Calendar after a failed save, after midnight (C6)
- WHEN on 2027-05-31 45000 is typed, a save gets `storage-error`, local today moves to 2027-06-01 and the date field is pressed
- THEN the field reads "Ngày: Hôm qua, 31 tháng 5", the calendar opens on May 2027 with 31 May selected and 1 June not selected, "Hủy" leaves the field and the draft as they were, and Save sends 2027-05-31; the same holds for a draft that was `notSaved` and is opened again

#### Scenario: The next draft starts on today
- WHEN a draft with 2027-04-30 chosen is saved and committed, or discarded with "Bỏ", with local today 2027-05-21
- THEN the next draft on the Add tab reads "Ngày: Hôm nay, 21 tháng 5" and its Save sends 2027-05-21

#### Scenario: Chosen day kept past midnight
- WHEN the person chooses 2027-05-21 at 23:59 and presses Save at 00:01 on 2027-05-22
- THEN the command carries 2027-05-21

#### Scenario: Locked draft
- WHEN the draft is `saving`, and in another run `unknown`, and the date field is pressed
- THEN the field reports `disabled: true`, no calendar opens and the stored command keeps its date

#### Scenario: Calendar open when the draft locks
- WHEN the calendar is open and a Save started through the store moves the draft to `saving`
- THEN the calendar closes

#### Scenario: Remount while open
- WHEN the calendar is open and the whole App unmounts and renders again in the same JavaScript context
- THEN no calendar is shown, the draft is unchanged, and one press on the field opens it again

#### Scenario: Choice makes the draft typed
- WHEN on a clean form a day is chosen and the back event fires
- THEN the discard question "Bỏ giao dịch đang nhập?" shows

#### Scenario: Chosen day after leaving and coming back
- WHEN local today is 2027-05-21, 45000 is typed and 2027-04-30 is chosen, and the person leaves by back and by the Ledger tab and each time answers "Tiếp tục nhập"; and in other runs a save of that draft is held, the person leaves to the Ledger, local today moves to 2027-05-22 and Add opens the locked form; and Add, and in another run "Mở lại" of the saving banner, opens the locked form; and a held save ends `not-committed` with `storage-error` after leaving and "Mở lại" opens the retryable draft, which is saved again
- THEN each time the form shows "Ngày: 30 tháng 4", and every command that Save sends carries 2027-04-30

### Requirement: Date of the command
At the press of Save, the system SHALL send `chosenDate` when it is set, and otherwise the shown date of record-entry-form rev 4: local today while the form is untouched, pinned at the first edit. The date field SHALL show the same date (`chosenDate ?? shown date`, formatted by `formatEntryDate`), so on every path the date on the screen is the date that is sent: before the first edit, after a pin, after a choice, after the calendar moved an unchosen date to today (L5), across leaving and coming back, and after a refusal. While a stored command will be sent again (in `retryable`, `notSaved`, `unknown` and the locked phases), the field SHALL show that command's date, which is the date shown at the press that built it, and a retry SHALL send the stored command with its stored date. In `refused` the next Save builds a new command, so the field SHALL show `chosenDate ?? shown date` there, not the date of the kept command.

The two refusals of a future date SHALL differ:
- **A chosen day after `readToday()` at the press** (L6): the store SHALL go to `refused` with the field notice `{ kind: 'fields', date: 'future-chosen' }` (together with the amount or note errors of the same press, if any), the form SHALL show "Ngày này chưa tới. Hãy chọn ngày khác." / "This date has not come yet. Choose another day." under the date field, send nothing, and keep `chosenDate`: the field still shows that day, and the next Save is refused the same way until the person chooses another day or the clock reaches it.
- **A shown date after `readToday()` at the press, with no chosen day**: record-entry-form rev 4 applies as it is: nothing is stored, "Ngày này chưa tới. Hãy lưu lại để dùng ngày hôm nay." / "This date has not come yet. Save again to use today." shows, the form shows local today, and the next Save sends it. The same holds when the storage itself answers `future` for a draft without a chosen day, on a first save or a retry: the form moves its date to today (the rule that the dev of rev 4 builds, set by the lead on 2026-12-31). This change adds nothing to that path and SHALL NOT show the chosen-day message on it.

When the draft has a chosen day, a `future` answer of the repository (after a retry) SHALL show the chosen-day message under the date field and keep `chosenDate`: the form picks the key before it reads the map, and the map over `CreateRefusal` stays as it is, so "Hãy lưu lại để dùng ngày hôm nay." is never shown for a chosen day. For an error on the date field, the form SHALL call `AccessibilityInfo.sendAccessibilityEvent` on the field's node with `'focus'` and scroll the field into view. Focus SHALL go to the first field with an error in the order amount, date, note, so an empty amount wins over the date; the form's `save()` today focuses the amount or else the note, and gains the date between them.

#### Scenario: The date shown is the date stored
- WHEN on the whole App over the real repository a save fails, ends unknown, crosses midnight, follows a calendar closed with "Hủy", or follows leaving and coming back, with and without a chosen day, and in a seeded random run of these events
- THEN at every press of Lưu or Thử lại the `localDate` sent and the row stored equal the date read from the rendered field at that press; after `unknown`, Thử lại resolves the receipt and sends nothing, and a committed receipt has the date shown at that press; a day made future by the clock is refused and stores nothing

#### Scenario: Chosen day after today at the press
- WHEN the person chose 2027-05-21 and local today moves back to 2027-05-20 before Save
- THEN the date field shows the future-date message of a chosen day, `sendAccessibilityEvent` is called on the field with `'focus'`, no save is sent, the field still reads "Ngày: 21 tháng 5", and a second Save is refused the same way; after the amount is typed again, a tap on 20 May and Save sends 2027-05-20 and the message is gone

#### Scenario: Shown date after today at the press
- WHEN 45000 is typed on 2027-05-21 (the shown date is pinned), no day is chosen, and local today moves back to 2027-05-20 before Save
- THEN nothing is sent, "Ngày này chưa tới. Hãy lưu lại để dùng ngày hôm nay." shows and the chosen-day message does not, the field reads "Ngày: Hôm nay, 20 tháng 5", and the next Save sends 2027-05-20

#### Scenario: Future answer after a retry
- WHEN a save of the chosen day 2027-05-21 gets `storage-error`, local today moves back to 2027-05-20, and "Try again" gets `future` from the repository
- THEN the date field shows "Ngày này chưa tới. Hãy chọn ngày khác." and still reads "Ngày: 21 tháng 5", and "Hãy lưu lại để dùng ngày hôm nay." is not shown

#### Scenario: Future answer of the storage without a chosen day
- WHEN a save of the pinned date 2027-05-21 without a chosen day gets `storage-error`, local today moves back to 2027-05-20, and "Try again" gets `future` from the repository
- THEN "Ngày này chưa tới. Hãy lưu lại để dùng ngày hôm nay." shows, the field reads "Ngày: Hôm nay, 20 tháng 5", and the next Save sends 2027-05-20 with a new operation ID

#### Scenario: Empty amount wins
- WHEN the amount is empty and the chosen day is after today at the press
- THEN focus goes to the amount field, and the date field shows its message

#### Scenario: Shown day kept without a choice
- WHEN the person types an amount at 23:59 on 2027-05-31, chooses no day, does not open the calendar, and presses Save at 00:01 on 2027-06-01
- THEN the field reads "Ngày: Hôm qua, 31 tháng 5" before the press and the command carries 2027-05-31

### Requirement: Saved into another month
The system SHALL allow an entry in a past month. After a committed save, the shell SHALL apply the outcome rule of record-entry-form, with the current month of ledger-month-navigation (the later of the month of `readToday()` and the rendered one); "Đã lưu." and "Về tháng hiện tại" show in 3a's slot above the Ledger. A new process SHALL start on the month of local today. The entry SHALL then be found with one press on "Tháng trước" for the previous month, and one more press for each month before it.

#### Scenario: Saved into an earlier month
- WHEN local today is 2027-05-21 and an expense of 45.000 dated 2027-04-30 is saved through the whole App on a real opener over `node:sqlite`
- THEN the Ledger shows "Tháng 4, 2027" with the row and 45.000 ₫, "Đã lưu." and "Về tháng hiện tại", which shows May 2027 without the row

#### Scenario: Found after a restart
- WHEN that entry is stored and the App is rendered again on a new opener over the same file
- THEN the Ledger shows May 2027 with 0 ₫, and one press on "Tháng trước" shows April 2027 with exactly one row of 45.000

#### Scenario: Older entry after a restart
- WHEN an entry dated 2027-01-15 is stored and the App starts on 2027-05-21
- THEN four presses on "Tháng trước" show January 2027 with exactly one row

#### Scenario: Unknown, midnight, retry
- WHEN on a real opener a save of the chosen day 2027-04-30 has its `COMMIT` fail after it ran, local today moves to the next day, and "Try again" resolves
- THEN one row dated 2027-04-30 is stored and "Đã lưu." shows

### Requirement: Known limit: restart after a save into an earlier month
The first version SHALL NOT keep a record of an unsettled save across the end of the process. When the process ends (the app is killed or swiped away) during a save into an earlier month, the next start SHALL open the Ledger on the month of local today with "Đã chi", and SHALL show no banner, no "Đã lưu." and no text that names the earlier month; the person goes to that month with "Tháng trước" to look. This is a known limit of the first version, accepted by the owner (L8 of the answer "Đồng ý tất cả" on the step 3 list, 2026-12-31, passed on by the coordinating agent). The advice shown before the end names the month (L7).

#### Scenario: Start after the process ended
- WHEN a save of 45.000 dated 2027-04-30 has run with local today 2027-05-21, and the App is rendered again in a fresh JavaScript context on a new opener over the same file
- THEN the Ledger shows "Tháng 5, 2027" with 0 ₫, no banner, no "Đã lưu." and no "Tháng 4, 2027" text, and one press on "Tháng trước" shows April 2027 with exactly one row of 45.000

### Requirement: Advice that names the month
When the month of the stored command is not the month of local today, the three texts that send the person to the Ledger SHALL name that month instead of the Ledger alone: the banner advice at 15 s, the form's stall advice at 15 s, and the second `unknown`. They SHALL read "…rồi mở lại và xem Tháng 4, 2027 trong Sổ trước khi nhập lại." / "…open it again, and look at April 2027 in the Ledger before you enter it again." For the current month the texts SHALL stay as record-entry-form has them. The texts are `shellCopy.bannerAdvice`, `entryFormCopy.stallAdvice` and `entryFormCopy.unknownAgain` of `src/shared/i18n/entryFormCopy.ts`; the month of local today is `monthOf(today)` of the `today` prop that the form and the shell already get from `useLocalToday`.

#### Scenario: Held save into April
- WHEN a save dated 2027-04-30 is held for 15 s with local today 2027-05-21, on the form and, in another run, after leaving to the Ledger, in each language
- THEN the advice names "Tháng 4, 2027" (or "April 2027")

#### Scenario: Second unknown into April
- WHEN that save ends `unknown` twice in a row
- THEN the restart advice names "Tháng 4, 2027"

#### Scenario: Current month unchanged
- WHEN a save dated 2027-05-21 is held for 15 s with local today 2027-05-21
- THEN the advice is the text of record-entry-form
