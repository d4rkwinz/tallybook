# Design: record-entry-date

## Overview

The kit gains `FieldButton` and `CalendarDialog`, which reuse `MonthStepper` of 3a. Both work on `LocalDate` and `LocalMonth` strings and the pure rule `calendarMonth`. The form shows its accepted date text in `FieldButton`. A chosen day goes into the draft as `chosenDate?`, and the command takes it at the press of Save, or the shown date of record-entry-form rev 4 when none was chosen; the field shows the same date, so the date on the screen is the date that is sent. The advice of a save into another month names that month. The phase table, the outcome slot and the banners of record-entry-form do not change. The month limit and the shown month are 3a's.

## Components

| Module | Responsibility |
|---|---|
| `src/shared/rules/calendar.ts` | `weekdayOf`, `calendarMonth`; Monday 0; proleptic Gregorian; integers only |
| `src/shared/rules/formatEntryDate.ts` | The accepted date text, with the year for another year |
| `src/shared/ui/FieldButton.tsx` | One text that is also the name; `onPress`, `disabled`, `error` in a mounted polite live region; forwards `ref` |
| `src/shared/ui/CalendarDialog.tsx` | `Modal` with a `ScrollView`; title, `MonthStepper`, weekday row, grid, "Hủy"; shown month as its only state |
| `src/shared/i18n/entryDateCopy.ts` | The copy of the proposal |
| `src/features/entry/*` | Field, `calendarOpen`, `chosenDate?`, the key `future-chosen`, the focus event, the advice variant |
| `src/app/AppShell.tsx` | The banner advice variant |

## The draft and the phase table

Read on the code of record-entry-form at d23d643 (`src/features/entry/draftPhases.ts`, `draftStore.ts`, `EntryForm.tsx`):

- `DraftFields` (`draftPhases.ts:42-49`) gains `chosenDate?: LocalDate`, absent in `DEFAULT_FIELDS` (critique M2). A test of the form that builds a draft literal, or compares one with `toEqual`, keeps passing. `isTyped` (`draftPhases.ts:264-271`) gains `|| fields.chosenDate !== undefined`, which the discard question needs.
- "Choose a day" is `store.edit({ chosenDate })`, the existing event `{ type: 'edit', patch: Partial<DraftFields> }`. `edit()` changes the draft in `editing`, `refused`, `retryable`, `notSaved` and `idError`, renews the ID after a definite `not-committed`, and ignores the locked phases. `TABLE_EVENTS` gets no new entry, so the completeness test of `draftPhases.test.ts` stays.
- The date field's press reads `store.getState().phase`, not the rendered one. The calendar is shown only while the rendered phase is not locked, so a store change into a locked phase closes it (should-fix 7).
- Opening the calendar calls the new `DraftStore.showToday()`. It reads `readToday()`, returns it as the calendar's latest day, and, when no day is chosen and the draft is in `editing`, `refused` or `idError`, sets `shownDate` to it (L5, M6). In `retryable` and `notSaved` it moves nothing, and the calendar opens with the stored command's date as its value, because there the field shows that date and a Save or Thử lại sends it (C6, decided by the coordinating agent on 2026-12-31, not an owner answer: after a save that failed, opening the calendar does not change the date; it narrows L5 for a draft whose save failed). Found by the tester on rev 1: with the move in `retryable`, after midnight the calendar marked 1 June while the field read 31 May, and a Save after "Hủy" sent 1 June. It is a store method outside the phase table, like `takeOutcome`: an open is not an edit, so it neither clears a refusal nor renews an ID, and back or "Hủy" leave the draft as it was. `edit()` cannot do this, because its `pin()` keeps an existing `shownDate`.
- At Save (`save()`, `draftPhases.ts:414-458`):
  - With `chosenDate`, the store compares it with `readToday()`. A day after today goes to `refused` with `notice: { kind: 'fields', date: 'future-chosen' }`, merged with the amount and note errors of the same press, nothing is sent, and `chosenDate` stays, so the field keeps showing it. Otherwise the command takes `chosenDate`.
  - Without `chosenDate`, the command takes the shown date by the rule of record-entry-form rev 4 (local today while untouched, pinned at the first edit). A shown date after `readToday()` follows rev 4: nothing is sent, the `future` message of the map ("…Hãy lưu lại để dùng ngày hôm nay."), the shown date moves to local today, and the next Save sends it.
  - In one line: `date = fields.chosenDate ?? shownDate(state)`; the future check runs on `date`, and only the notice and what happens to the date depend on whether `chosenDate` is set. The field renders `formatEntryDate(command?.localDate ?? date, today, language)`.
  - Where the two refusals differ: a future shown date is a stale pin, and moving it to today is what the person would want (rev 4, the owner's answer on the saved day); a future chosen day is the person's own choice, so it is kept and the person is asked for another day (L6). Moving a chosen day to today silently would store a day the person did not choose.
- A repository answer `future` for a draft with `chosenDate` gives the date message (M5). `messagesOf` in `EntryForm.tsx` checks `notice.reason === 'future' && fields.chosenDate !== undefined` before it reads `REASON_MESSAGES`, whose `future` entry (key `dateFuture`, target `form`) stays as it is.
- The date line is `Text testID="entry-date"` in the `ScrollView` of `EntryForm` today; it becomes `FieldButton testID="entry-date"`, so the tests of the form that read that test ID keep passing (proved, below).
- Focus on a field error:
  - The amount and the note are `TextInput`s; `focus()` works on them, as record-entry-form tests.
  - The date field is a `Pressable`. `focus()` is a no-op there unless `enableImperativeFocus()` is on, and it is off by default (critique M8, `ReactNativeElement.js:155-160`). The form calls `AccessibilityInfo.sendAccessibilityEvent(node, 'focus')` on the field's node and scrolls it into view.
  - The first field with an error wins, in the order amount, date, note. `save()` of the form today calls `(amount ? amountRef : noteRef).current?.focus()`, which would focus the note for a date error alone; the date goes between the two.

## The date on the screen is the date that is sent

Every path, checked against the rule `chosenDate ?? shown date`:

| Path | Shown | Sent |
|---|---|---|
| Untouched form | local today (follows it) | nothing: its empty amount is refused first (rev 4 pins the date at that press) |
| Typed before midnight, saved after, no calendar | the pinned day, "Ngày: Hôm qua, 31 tháng 5" | the pinned day (rev 4) |
| Calendar opened with no chosen day (L5) | today, set by `showToday()` before the calendar shows | today, the shown date |
| Calendar closed with back or "Hủy" | as before the open | the same |
| Calendar opened in `retryable` or `notSaved` after midnight (C6) | the stored command's date, also selected in the calendar | that date, by Thử lại or by Save after "Hủy" |
| The next draft after a committed save or "Bỏ" | local today | local today; no chosen day survives the draft |
| A day chosen, before or after midnight (L5) | the chosen day | the chosen day |
| A chosen day made future by the clock (L6) | the chosen day, with the message | nothing; the same again until another day is chosen |
| A pinned day made future by the clock (rev 4) | local today after the refusal | nothing, then local today |
| Left and come back (discard question kept, Add, "Mở lại" of any banner) | the draft's date, or the stored command's date while one exists | the same |
| Retry of a stored command | the stored command's date | the stored command |
| `refused` after a definite answer, the old command kept for the record | `chosenDate ?? shown date`, not the kept command's date | a new command with that date and a new ID |
| `future` answer of the storage without a chosen day, first save or retry (the dev rule of rev 4) | local today, with "…Hãy lưu lại để dùng ngày hôm nay." | nothing, then local today with a new ID |
| `future` answer to a retry of a chosen day | the chosen day, with the chosen-day message | nothing |
| Remount of the App in the same JavaScript context | the draft's date | the same |

Read against the accepted rev 4 (digest 74d89a8d0cf2d2d33ddff59e5916d9d2b463aabc64be30900dbf8fffdc6bf2ba, text in `f68cafc`) and the rule that its text does not spell out and its dev builds (a `future` answer of the storage for a draft without a chosen day moves the date to today, on a first save or a retry): every row above holds, and nothing is left to rev 4. The criterion `date-follows-today` of rev 4 does not hold a save into the previous month for 15 s, so no accepted criterion reaches the advice variant (What of record-entry-form this touches).

## Advice that names the month

The form's stall advice, the shell's 15 s banner advice and the second `unknown` end with "…rồi mở lại và xem Sổ trước khi nhập lại." / "…open it again, and look at the Ledger before you enter it again.". When `monthOf(stored command date)` differs from `monthOf(today)` (the `today` prop from `useLocalToday`, which the form and the shell already have; neither holds a `readToday` that does not change the draft), that ending becomes "…rồi mở lại và xem {formatMonth} trong Sổ trước khi nhập lại." / "…open it again, and look at {formatMonth} in the Ledger before you enter it again.". The rest of each text is unchanged.

## Decisions of the lead on the first draft

1. The kit calendar. 2. Two changes, navigation first (3a, then this). 3. Keep "Đã lưu.". 4. API 24 at the M1 exit check. 5. Name the month (M7). 6. The spelling is "Hủy".

Owner decision of 2026-12-31, passed on by the coordinating agent: the date is chosen in the app's own calendar; every past day can be chosen, a future day cannot. It confirms the kit calendar (1) and the range of this change. How the calendar is built, laid out and named stays the lead's.

Owner answer of 2026-12-31 on eleven departures from the prototype, passed on by the coordinating agent: "Đồng ý tất cả". This change uses D8 ("Về tháng hiện tại" while an earlier month is shown), D9 (the year for a day in another year, carried out by `formatEntryDate`), D10 (the save banners with "Mở lại", with their accepted texts) and D11 (the earlier day follows the first form in M1; the owner's trial build waits for both).

Owner answer of 2026-12-31 on the saved day of record-entry-form, passed on by the coordinating agent: "Ngày đang hiện trên form, đồng ý đổi hai tiêu chí". Save stores the day shown on the form; record-entry-form carries it in rev 4. In this change the day shown is `chosenDate` when one is chosen.

Owner answer of 2026-12-31 on the ten points of the step 3 list, passed on by the coordinating agent: "Đồng ý tất cả". This change uses L4 (the date line opens the calendar "Chọn ngày": Monday first, future days dimmed, one tap that chooses and closes, "Hủy"), L5 (a chosen day stays across midnight; with none chosen, opening the calendar moves the date to the new today; with a day chosen, leaving asks "Bỏ giao dịch đang nhập?"), L6 (Save refuses a chosen day that the clock moving back made a future day, with "Ngày này chưa tới. Hãy chọn ngày khác.", and stores nothing), L7 (the advice names the month for a save into an earlier month that takes over 15 s or is unknown) and L8 (after a kill during such a save, the app opens on the current month and says nothing: a known limit of the first version, now a requirement of the entry-form spec). L1 to L3, L9 and L10 are in ledger-month-navigation. The wording stays a draft; the owner reviews it with a trial build. Decisions 1, 5 and 6 above are now covered by the owner for what these points say; C1 to C6 below are decisions of the coordinating agent; the rest of this design stays a lead default (proposal, lead defaults 1 to 15).

Decided by the coordinating agent on 2026-12-31, not an owner answer, inside what the owner had approved (the app's own calendar; the ten details of moving between months and choosing a day; for C6, the answer on the saved day): C1 the calendar's own ‹ ›, stopping at the current month, opening on the month of the chosen day, Android back closing it without a change; C2 pressing the date line closes the keyboard; C3 a chosen day made future by the clock keeps its message under the date line, the day stays and Save refuses until another day is chosen, while a date that the app filled in moves to today; C4 while a save runs the date line is dimmed and cannot be pressed, and an open calendar closes; C5 at very large text the calendar scrolls, and on a very narrow screen the day cells get narrower so that all seven days show. C6 after a save that failed, opening the calendar does not change the date; its ground is the owner's later answer "Ngày đang hiện trên form, đồng ý đổi hai tiêu chí", so where that answer and L5 disagree, the day stored is the day shown. It narrows L5 for a draft whose save failed (`retryable` and `notSaved`, where a stored command waits to be sent again); in `refused` the field shows `chosenDate ?? shown date` and the next Save builds a new command from it, so L5 still applies there. The weekday row and the spoken day names, the focus order, the message after a retry, the comparison of the advice variant, the English drafts and 0001-01-01 stay lead defaults.

## The calendar over the form (read at 944147b)

- Since 944147b the form is a `KeyboardAvoidingView` with `behavior="height"` and `keyboardVerticalOffset={keyboardOffset}`, where `AppShell` passes `insets.top`. `keyboardOffset` is a required prop of `EntryForm`, so the new `EntryForm.date.test.tsx` passes it (0 is enough). The shell hides the tab bar while `keyboardDidShow` holds and shows it again on `keyboardDidHide`.
- `CalendarDialog` is a React Native `Modal`, a window of its own over the activity. The form's `KeyboardAvoidingView` and its offset do not move it, and it does not move them. Its content sits in a `ScrollView`, so every row and "Hủy" can be reached at font scale 2 without the form's offset.
- **The keyboard open when the calendar opens.** With the amount or the note focused, the soft keyboard is shown. A press on the date field SHALL call `Keyboard.dismiss()` before it opens the calendar, so no keyboard covers the calendar's lower rows or "Hủy", and the form behind returns to its full height (and the tab bar returns behind the dialog). Whether Android hides the IME by itself when a dialog window takes focus is not claimed. After a choice or "Hủy" the keyboard stays closed; the person taps a field to type again.
- The shell's discard question is a `View` in the shell, not a `Modal`. The calendar lives in the form's React state, so it is not open while the shell shows the question (the back event that raises the question is taken by the `Modal`'s `onRequestClose` first, which closes the calendar).

## Critique items placed here

| Item | Where |
|---|---|
| M2 accepted date text, `chosenDate?`, year file | entry-form "Date field"; ledger-rules "Entry date text"; `date-field-text`, `field-button-text`, `entry-date-text` |
| M4 claims per file | `date-chosen-sent`, `date-untouched-after-midnight`, `date-future-refused`, `date-future-after-retry`, `date-locked-draft`; the discard question in `calendar-discard-question` (`App.calendar.test.tsx`) |
| M5 future after a retry | entry-form "Date of the command"; `date-future-after-retry`; mutant (6) |
| M6 calendar opens on today | Moot as a defect under rev 4 (Save sends the shown date, so the calendar and Save agree either way); the rule stays as L5 in `editing`, `refused` and `idError`, and C6 keeps the stored command's date in `retryable` and `notSaved`: entry-form "Choosing a day"; `date-untouched-after-midnight`, `date-calendar-after-failed-save`, `date-shown-is-stored`; mutants (7) and (10) |
| M7 month in the advice, Motivation, Risks | entry-form "Advice that names the month"; `advice-month-*`; proposal Motivation and Risks; `docs-digest` |
| M8 focus event | entry-form "Date of the command"; `field-button-ref`, `date-future-refused` |
| M9 device criteria | `device-clock-last` (23:50, Tháng trước on 1 January, 12:00, the 30 December dump), `device-recreate-calendar` (one back), `device-calendar-past-month` |
| M10 zsh | `test-integrity`; `existing-tests-unchanged` uses `${base}` (found while proving) |
| Should-fix 2 value after the latest day | lam-dem-ui "Calendar dialog"; `calendar-open-month` |
| Should-fix 3 width and scroll | lam-dem-ui "Calendar dialog"; `calendar-grid`; 360 dp in `device-calendar-past-month` |
| Should-fix 7 locked draft | `date-locked-draft` |
| Should-fix 9 no `Date` in the kit | `kit-no-date`; mutant (4) |
| Should-fix 11 font scale 2 with banners | `device-calendar-past-month` |
| Should-fix 12 task note | moot: the two PRs are two change folders |
| Should-fix 13 locale | Corrected here: a font size change recreates the activity, and a locale change does not, because the localization plugin adds `locale` to `configChanges` (`docs/setup.md:171`); `docs-digest` |
| Criteria cuts | Only America/Los_Angeles in `device-zone-west`; the empty month and the English names are left to Jest |

M1, M3, should-fix 1, 4, 5, 6, 8 and 10 are in ledger-month-navigation.

## What of record-entry-form this touches

- **The saved day (rev 4).** Save sends the shown date; this change puts `chosenDate` before it. The future check of rev 4 stays for a draft without a chosen day; the check of a chosen day comes first and keeps the day.
- **The banners.** Since `c2acb13` every banner has "Mở lại", the saving banner too; it opens the locked form, which shows the stored command's date. This change adds no banner and changes none.
- **The slot of 3a.** "Đã lưu." and "Về tháng hiện tại" sit in 3a's one slot above the Ledger (`shell-slot`); a save into a past month shows both there. This change touches neither.
- **The advice texts.** Three accepted texts get a variant for a command whose month is not the current one. Under record-entry-form alone, such a command can exist only at a month end: a save at 23:59 that is still held after midnight, and, since rev 4, a form typed before midnight on the last day of a month and saved after it (the pinned day is in the previous month). No criterion of rev 4 holds such a save for 15 s (read in `f68cafc`: `date-follows-today` saves 2027-05-31 after midnight and shows May at once), so the accepted texts that its criteria read stay. The accepted criteria `result-never-settles`, `resolve-never-settles`, `shell-banners` and `unknown-keeps-id` name the advice by role, with a command dated in the current month. So no accepted criterion's case reaches the variant, and the texts they read stay. The variant still adds to the accepted copy table, and the owner sees it as draft copy. It was decided by the lead (Open Question 5).
- **The `future` message.** It stays for a command without a chosen day. Before this change, every command was without one, so `result-refusal-inline` keeps its text.
- **The date text.** It is the accepted string, now shown in `FieldButton`. For another year, which is not reachable before this change, the year is added.
- **Nothing else:** phases, the outcome slot, banners, "Đã lưu." and "Về tháng hiện tại" are untouched.

## Proofs

Both proofs below ran on rev 3 of record-entry-form, where Save sent `readToday()` at the press. Mutant (1) now reads "the shown date in place of `chosenDate`"; mutants (1), (8) and (9) were run on rev 4 in the last section below.

### Scratch copy of be53404 (Node 24.24.0, one Jest worker)

- `calendar.ts` was written from the spec with its test: it passed, and the rules boundary passed with it.
  - Mutant (4) as `Date.UTC(...).getUTCDay()`, which gives the right values: `src/shared/rules/boundary.test.ts` failed ("keeps rules pure").
  - Mutant (4) as `new Date(y, m - 1, d).getDay()`: `calendar.test.ts` failed, because year 1 maps to 1901.
- Weekdays of the spec, checked with Python's proleptic Gregorian `date`.
- The two command criteria were run with `/bin/sh`, `bash` and `zsh -f`, from the root and from `src/app`, against a stub `git` serving a base tree and a head tree, on seven states. The three shells and the two directories agreed in every state:

  | State | existing-tests-unchanged (3b) | test-integrity |
  |---|---|---|
  | Correct | pass | pass |
  | New skipped test | pass | fail |
  | Changed existing test | fail | pass |
  | `App.navigation.test.tsx` missing at the base | fail | pass |
  | Changed `package.json` | not run | fail |
  | `fit(` | not run | fail |
  | `it.skipper` | not run | pass |

  `existing-tests-unchanged` first failed in zsh only ("bad substitution", from `"$base:src"`). It uses `"${base}:..."` now. The criterion of the same name in the accepted contract of record-entry-form has that fault.
- A real scratch repository could not be used: the hook refuses `git commit` outside this worktree. The stub stands in for `git`.

### On the merged form (scratch copy of f6f36a6 = record-entry-form d23d643 merged; the 3a stand-in under it; Node 24.24.0; one Jest worker)

- The 3b stand-in, written from this design: `calendar.ts`, `formatEntryDate.ts` with `formatPlainDay` exported from `formatDayLabel.ts`, `entryDateCopy.ts`, `FieldButton`, a minimal `CalendarDialog` (grid, latest day, `MonthStepper`, "Hủy"), `chosenDate?` in `DraftFields`, `isTyped`, the future check in `save()`, `DraftStore.showToday()`, the date message and the focus order in `EntryForm.tsx`, `formDateText` as prefix plus `formatEntryDate`, and the form's stall and second `unknown` advice naming the month. The banner advice of the shell was not written.
- `npx tsc --noEmit` clean. All 58 existing suites of `src/app`, `src/features` and `src/shared` (165 tests) passed unchanged, with the five scratch suites of 3a and 3b: 63 suites, 193 tests. No test of record-entry-form broke; the `entry-date` text that its tests read is the same text, now inside `FieldButton`.
- Found by the stand-in and corrected here: `formatEntryDate` cannot return the prefix "Ngày:" / "Date:", because `src/shared/rules/boundary.test.ts:51` refuses the word `Date` in a rule; the prefix stays in `entryFormCopy.datePrefix` and `entry-date-text` reads the date part. The calendar opening on today needs a store method (`showToday()`), not an edit. `future` targets `form` in the real `REASON_MESSAGES`, so the date message comes from the field notice and from a check in `messagesOf`. In whole-App tests the calendar's "Tháng trước" and the hidden Ledger's "Tháng trước" are both in the tree (the Ledger pane is hidden with `display: 'none'`), so App-level tests query the dialog's button inside the dialog.
- Mutants on the stand-in, each alone, against `App.date3b.scratch.test.tsx` (seven whole-App tests on the real opener: date-chosen-sent, date-future-refused, date-future-after-retry, date-locked-draft, the latest-day part of calendar-states, date-untouched-after-midnight, advice-month-held on the form):

  | Fault | Edit | Failed tests |
  |---|---|---|
  | (1) | `localDate: today` in place of `chosen ?? today` | date-chosen-sent, date-untouched-after-midnight, advice-month-held |
  | (2) | the future check always false | date-future-refused (the repository still refuses, but no focus event and no refusal before the send) |
  | (3) | a locked `edit()` keeps the patch | date-locked-draft |
  | (5) | every day enabled | calendar-states |
  | (6) | no `future` check in `messagesOf` | date-future-after-retry |
  | (7) | `showToday()` leaves `shownDate`, the value is the old shown date (two files) | date-untouched-after-midnight |

  (4) was shown on the first draft (above). Restored: all seven passed. The criteria name `EntryForm.date.test.tsx` and `CalendarDialog.test.tsx` on a fake port; these scratch tests ran the same cases through the whole App, because a fake-port harness of the form was not built in the stand-in.
- Command criteria at the head with `/bin/sh`: `test-integrity` printed `test-integrity-ok` (exit 0). `existing-tests-unchanged` fails by design until record-entry-form and 3a are merged into main: exit 128, "path 'src/app/App.today.test.tsx' exists on disk, but not in '9dec92f…'".
- Not shown: the shell's banner advice variant, `field-button-*`, `calendar-grid`, `calendar-open-month`, `kit-no-date`, `calendar-remount`, `calendar-discard-question`, the `past-month-*` and `advice-month-unknown`/`advice-current-month` criteria, and every device criterion.

### On the accepted rev 4 (scratch copy of `feat/record-entry-form` at `f68cafc`, outside the repository; Node 26.13.0, the only Node on this machine, where `.nvmrc` asks for 24.24.0; one Jest worker)

The code of rev 4 is not written yet, so the stand-in carries both: rev 4's Save in `save()` of `draftPhases.ts` (the command takes `chosenDate ?? shownDate ?? readToday()`, and a shown date after `readToday()` goes to `refused` with the `future` refusal and the shown date moved to today), and the part of this change that the criteria below need (`chosenDate?` in `DraftFields` and `isTyped`, the `future-chosen` check before it with the day kept, `DraftStore.showToday()`, a pressable date line, a bare calendar with day cells and ‹ but no kit `CalendarDialog`, and the field showing the stored command's date only in phases that send it again).

- `npx tsc --noEmit` clean.
- Scratch tests, written from the criteria on a fake port: `date-chosen-sent` (April 30 chosen and sent), `date-untouched-after-midnight` (its two runs as two tests: the calendar after midnight opens on June with 1 June selected and a tap on 31 May sends 31 May; with no calendar, the field reads "Ngày: Hôm qua, 31 tháng 5" and Save sends 2027-05-31), `date-future-refused` (the message, no createEntry, the day kept, a second Save refused) and `date-future-shown` (the first run). All five passed.
- Mutants, each alone, then restored (all five passed again):

  | Fault | Edit | Failed |
  |---|---|---|
  | (1) | `const date = shown` in place of `chosen ?? shown` | `date-chosen-sent`, `date-untouched-after-midnight` (calendar run) |
  | (8) | `const shown = today` in place of the shown date | `date-untouched-after-midnight` (no-calendar run), `date-future-shown` |
  | (9) | the future chosen day refused like a shown date: `chosenDate` dropped, `future` refusal, shown date moved to today | `date-future-refused` |

- The existing suites of `src/features/entry`, `src/shared` and `src/app` on the stand-in: 54 of 56 suites passed (132 of 135 tests). The three failures are assertions of the form's own tests that expect today at the press, which rev 4 changes: `src/app/App.today.form.test.tsx` ("the shown date follows today until an edit and a retry keeps its month", criterion `date-follows-today`, which rev 4 changed), and two in `src/features/entry/draftStore.test.ts`: "makes and spends operation IDs and port calls exactly as the table says" (criterion `store-effects`, an outcome month of 2027-06 after a save whose shown date is in May) and "starts one call for two presses in one turn and reads the opener and today at the press" (expects 2027-05-22 sent from a date pinned on 2027-05-21). Those two belong to record-entry-form's own PR, so its `existing-tests-unchanged` (merge base on main) does not forbid changing them, but the dev of rev 4 has to change them. The text of `store-effects` itself does not name today and still fits.

Must be proved again on the final code of the form and of this change: every criterion of `EntryForm.date.test.tsx` with the real `FieldButton` and `CalendarDialog`; the second run of `date-future-shown` (a `future` answer of the storage after a retry), because the stand-in does not carry that rule; mutants (1) to (9) against the named test files rather than scratch tests; and the whole-App criteria (`date-chosen-after-leave`, `past-month-*`, `advice-*`), which the stand-in did not run.

## Device criteria after the two emulator rehearsals of record-entry-form (944147b)

The rehearsals ran the device criteria of record-entry-form on Pixel_API_36. What they found is used here so that no device criterion of this change asks for what a correct build or a tester cannot give:

| Finding | Change in this change's criteria |
|---|---|
| With the device in Vietnamese, `adb shell input text` goes through a Telex keyboard and composes letters (`cafe-sang` became `càe-sang`) | `device-calendar-past-month` and `device-zone-west` type amounts as digits only (12401, 12403) and no note |
| The swipe from recents needs a fling of about 80 ms | Not used: no criterion of this change swipes from recents |
| For the activity in the foreground a font or density change writes `wm_relaunch_resume_activity`, not `wm_create_activity` or `wm_relaunch_activity` | `device-recreate-calendar` counts all three names; `device-calendar-past-month` expects the density change to recreate the activity, close the calendar and keep the draft; `docs-digest` asks `docs/setup.md` to say so |
| `uiautomator dump` can return an old tree without an error; bounds of a control under the keyboard can be inverted | `device-calendar-past-month` and `device-recreate-calendar` take the dump again once when it disagrees with the screenshot, which decides; bounds come from a dump in which top is above bottom |
| With the app in the foreground, the Ledger shows a new day only at its next minute timer (up to 60 s); a return from Home shows it at once | `device-clock-last` keeps its returns from Home and says that a foreground reading waits up to 90 s; `device-zone-west` opens the calendar after the zone change, because the calendar reads local today when it opens |
| The width measured was 384 dp (`wm density 450` on 1080 px); Save was wholly above the keyboard after a scroll to the end of the form, and one save in a scripted run may have come from a swipe that started near Save | `device-calendar-past-month` names the density for 360 dp (480 on 1080 px, by the same formula), scrolls the form to its end before each tap on Lưu with swipes that start away from it, and takes Lưu from a dump after the scroll. 360 dp itself has not been seen on the emulator |

`device-clock-last` now says "1 January 00:02 of the next year", since the steps use the year of the Mac's date and cross into the next one.

## Edit and delete readiness

`chosenDate` is the field that an edit form will fill from a stored entry. The calendar takes any `value` and `latest`.

## Rev 2 (after the tester's CHANGES on rev 1)

Four problems of the tester and one criterion asked by the coordinating agent, proved on a stand-in in a scratch copy of the head merged with record-entry-form 875272a (Node 24.24.0, one Jest worker), with the tester's stand-in of the form plus the C6 rule:

- `date-calendar-after-failed-save` (new) passes; mutant (10), `showToday()` moving the shown date in any phase that is not locked, fails it (31 May sent as 1 June).
- `date-future-refused` (new text): the focus event goes to the node with testID `entry-date`, `focus()` reaches no `TextInput`; with an empty amount `focus()` reaches the amount only. Its last clause needs the amount typed again before the tap on 20 May, or Save is refused for the empty amount; the text says so.
- `date-next-draft-today` (new) passes; mutant (11), the chosen day kept in the reset of the draft (in `ended` and in `open` from `none`), fails it ("Ngày: 30 tháng 4" in place of today).
- `calendar-states`: the dimmed day is checked by the flattened style's opacity. A correct build that sets no opacity on an enabled day fails `toHaveStyle({ opacity: 1 })`, so the text says "no opacity below 1 (opacity 1 or none)". With `disabled` alone and no dimmed style the check fails.
- `date-shown-is-stored` (new, the coordinating agent's general criterion): twelve named cases and a random run of 60 steps (seed 20270521) on the real opener took about 4 s and passed; it fails with mutant (8) and with mutant (10). With mutant (10) it fails only where Lưu, not Thử lại, follows "Hủy" in `retryable`; an edit of the amount after the open hides the fault, because the field then shows the moved date and Save sends it.

