# Delta for Ledger Screen

Month navigation on the Ledger, and two additions to the Ledger asked for by the owner. It builds on the shell of record-entry-form: `ledgerMonth`, "Về tháng hiện tại", the notice "Đã lưu." and the banners, and on the stall line of ledger-refresh-and-kit. It changes no write and writes nothing to storage. Copy in quotes is draft copy listed in the proposal. Owner decisions of 2026-12-31, passed on by the coordinating agent: the buttons ‹ and › back to every earlier month and stopping at the current month; from the answer "Đồng ý tất cả" on the departures, "Về tháng hiện tại" while an earlier month is shown (D8) and the save banners with "Mở lại" (D10); from the answer "Đồng ý tất cả" on the step 3 list, › dimmed and inactive on the current month, the scroll to the top on a month change and TalkBack reading the button names and the new month title (L1), the Ledger going to the month of a saved entry also while another month is shown, "Đã lưu." staying until a month change and the order save state, "Đã lưu.", "Về tháng hiện tại" (L2), a past month kept across midnight and a restart on the current month with "Đã chi" (L3), the swipe-away advice after 15 s of opening (L9) and the old-amount sentence under the stall line of a slow refresh (L10). Every other rule here (the limit function, ‹ disabled at 0001-01, the follow effect, today moving back, the outcome month compared with the later of the month of `readToday()` and the rendered current month, the slot above the Ledger, the outcome's own month change not clearing "Đã lưu.", the live region of the title, the names only in `accessibilityLabel`, reusing the stall line for L9, its carry-over across a replaced connection, and the sentence of L10 as a line of its own) is a lead default.

## ADDED Requirements

### Requirement: Month buttons on the Ledger
`LedgerScreen` SHALL take an optional prop `navigation` with `onPrevious`, `onNext`, `previousDisabled` and `nextDisabled`; the names come from `monthNavigationCopy` in the screen's language. When the prop is present, it SHALL render the kit's `MonthStepper` around the month title and pass these values through unchanged. When the prop is absent, it SHALL render no new control. The top row SHALL hold, from left to right, the mark, "Tháng trước", the month title, "Tháng sau" and, at the right end, the space the prototype gives to search (search is not built in this change). The title SHALL wrap and SHALL NOT be cut. The month title SHALL be a polite live region. When the `month` prop changes, the list SHALL scroll to its top with `getScrollResponder()?.scrollTo({ y: 0, animated: false })`; `scrollToLocation` is not used, because an empty month has no section to scroll to. An empty month SHALL show the Ledger's existing empty state, 0 ₫ and "Không có giao dịch." / "No transactions.".

#### Scenario: Buttons call their handlers
- WHEN the screen renders with a navigation prop whose next is disabled, in Vietnamese and in English, and both buttons are pressed
- THEN the buttons are named "Tháng trước" and "Tháng sau" (or "Previous month" and "Next month"), `previous` ran once, `next` did not run, next reports `disabled: true`, and in the rendered tree the previous button comes before the month title and the next button after it

#### Scenario: Live, wrapping title
- WHEN the screen renders with the navigation prop
- THEN the month title has `accessibilityLiveRegion` "polite" and no `numberOfLines`

#### Scenario: Scroll to the top on a month change
- WHEN the `month` prop changes from 2027-05 to 2027-04
- THEN the list is scrolled to its top once

#### Scenario: Empty month
- WHEN the screen shows March 2027, which holds no entries, with the navigation prop
- THEN it shows "Tháng 3, 2027", 0 ₫ and "Không có giao dịch."

#### Scenario: No prop, no control
- WHEN `LedgerScreen` is rendered without the `navigation` prop
- THEN it renders neither month button, and its only controls are the kind toggle and the retry, as before

### Requirement: One month limit
`src/app/navigation.ts` SHALL export `pastOrNull(month, current)`, which returns `month` when it is before `current` and `null` otherwise, also for a `null` month. It SHALL compare the year and then the month (the whole `YYYY-MM` key), never the month number alone, so that December 2026 is before January 2027. It SHALL be the only place of the month limit. The file SHALL also export these reducers of the shell's `Navigation` object: `shownMonth(nav, current)` = `pastOrNull(nav.ledgerMonth, current) ?? current`; `showPreviousMonth(nav, current)`, which sets `ledgerMonth` to `previousMonth(shownMonth(nav, current))` and clears the notice, and returns `nav` unchanged when the shown month is 0001-01, so that `previousMonth` is never called on 0001-01 and never throws, also for a second press inside the same `act`; `showNextMonth(nav, current)`, which sets it to `pastOrNull(nextMonth(shown), current)` and clears the notice, and returns `nav` unchanged when the shown month is the current one; `followCurrentMonth(nav, current)`, which sets `ledgerMonth` to null and clears the notice when `pastOrNull(current, ledgerMonth)` is not null, that is when the held month is after `current` and the shown month changes from the held month to the current one, and returns `nav` unchanged otherwise. `showOutcome` SHALL set `ledgerMonth` to `pastOrNull(outcome.month, monthOf(today))`, where the shell passes as `today` the later of `readToday()` and the rendered today. The shell SHALL apply each reducer with `setNav((current) => …)`, so that two presses before a render count twice. "Next month" SHALL be disabled when `pastOrNull(shown, current)` is null. An effect on `ledgerMonth` and the current month SHALL apply `followCurrentMonth`. A held month equal to the current month stays held: it is shown as the current month, without "Về tháng hiện tại", and it is the month of an outcome taken while the rendered today was behind `readToday()`. "Previous month" SHALL be disabled when the shown month is 0001-01: the shown month is compared with that month, and `previousMonth` is not called in a `try` during render. On 0001-01 a press on "Previous month" SHALL change nothing and throw nothing. The file SHALL import `LocalMonth` with `import type { LocalMonth }`, because `src/shared/rules/boundary.test.ts:65` refuses a file of `src/app` that holds the words `type LocalMonth`.

#### Scenario: The limit
- WHEN `pastOrNull` is called with (2027-04, 2027-05), (2026-12, 2027-01), (2027-01, 2026-12), (2027-05, 2027-05), (2027-06, 2027-05), (null, 2027-05) and (0001-01, 0001-02)
- THEN it returns 2027-04, 2026-12, null, null, null, null and 0001-01

#### Scenario: Back and forth
- WHEN May 2027 is the current month and the person presses "Tháng trước" twice and "Tháng sau" three times
- THEN the Ledger shows April 2027, March 2027, April 2027 and May 2027 in turn, stays on May 2027 at the last press, and "Tháng sau" is disabled on May 2027

#### Scenario: Across a year end
- WHEN local today is 2027-02-10 and the person presses "Tháng trước" twice and then "Tháng sau" twice
- THEN the Ledger shows January 2027, December 2026, January 2027 and February 2027 in turn, and "Tháng sau" is disabled on February 2027

#### Scenario: First month
- WHEN local today is 0001-02-10 and the person presses "Tháng trước" once, and then once more
- THEN after the first press the Ledger shows "Tháng 1, 1" and "Tháng trước" reports `disabled: true`; the second press changes nothing and throws nothing

#### Scenario: Two presses in one frame
- WHEN "Tháng trước" is pressed twice inside one `act`, before any render, from May 2027, and then "Tháng sau" is pressed twice inside one `act`
- THEN the Ledger shows March 2027, and then May 2027

#### Scenario: Last press wins
- WHEN the reads of April and of March are held, "Tháng trước" is pressed twice, and the April reads are released after the March reads (and, in another run, before them)
- THEN the Ledger shows March 2027 with March's row in both runs, and April's row is never shown after the second press

### Requirement: Advice while the ledger opens
While the opener is `opening`, `useLedgerMonth` SHALL count 15 s (`STALL_MS`) from each entry of the opener into `opening`, the first one at mount included, and the Ledger SHALL then show the stall line of ledger-refresh-and-kit ("Việc đọc vẫn chưa xong. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại." / "Reading has not finished. Swipe Tallybook away from recent apps, then open it again.") below the opening message "Đang mở sổ…" / "Opening your ledger…", with the same `testID` (`ledger-stalled`), in its own polite live region, until the opener leaves `opening`. When the opener goes from `ready` to `opening` (the connection is replaced) while the stall line is shown, the line SHALL stay shown below the opening message at once and for as long as that open lasts, without a new 15 s. When the opener goes from `ready` to `failed`, `closed` or `too-new`, the line SHALL go as before. When the opener leaves `opening`, or the Ledger unmounts, the opening timer SHALL be cleared, so that no advice and no state update comes later; after `opening` ends in `ready`, the reads start their own 15 s by the rule of ledger-refresh-and-kit. This extends the stall rule of "One month snapshot" in ledger-refresh-and-kit, whose text and copy stay as they are.

#### Scenario: Advice at 15 s of opening
- WHEN the Ledger renders on an opener that stays `opening`, in Vietnamese and in English, under fake timers
- THEN at 14,999 ms no stall line shows, and at 15,000 ms the stall line shows below the opening message, in its own polite live region whose text is exactly the stall line

#### Scenario: Connection replaced after a stall line
- WHEN a refresh is held for 15 s and the stall line shows above the kept month, and the opener then goes to `opening` and stays there
- THEN the stall line shows below the opening message at once and still after 60 s more

#### Scenario: Connection replaced without a stall line
- WHEN the reads have settled, the opener goes to `opening` and stays there
- THEN no stall line shows 14,999 ms after the change, and it shows at 15,000 ms

#### Scenario: Opening ends
- WHEN the opener goes to `ready` after 20 s of `opening` with the reads held, and in other runs to `failed` after 20 s and to `failed` after 10 s
- THEN the stall line is gone at once after `ready` and comes back 15 s after the reads started; after `failed` it is gone at once and does not come back however far the fake clock runs; after the change at 10 s no line ever shows

#### Scenario: Unmount while opening
- WHEN the Ledger unmounts 10 s into `opening`
- THEN no timer of the Ledger is left pending (the timer count is not above that of a Ledger unmounted on a closed opener), and no error is logged however far the fake clock runs

### Requirement: Old amounts under a stalled refresh
When the stall line shows above a kept month view (a refresh of the shown month held for 15 s while its earlier totals and rows still show), the Ledger SHALL show "Số đang hiện có thể là số cũ." / "The amounts shown may be old." as a line of its own (`testID="ledger-stalled-old"`), right below the stall line and above the kept month, in its own polite live region that holds no other state message. The stall line's own `Text` SHALL keep exactly the stall line. The sentence SHALL NOT show with a stall line below the reading message (a first read, a read after a retry or after a month change), below the opening message, or above a kept problem (read error, stored value problem, overflow). It SHALL go with the stall line.

#### Scenario: Held refresh over a kept month
- WHEN a refresh is held for 15 s while the month with 0 ₫ shows, in Vietnamese and in English
- THEN the stall line shows, the sentence shows below it and above 0 ₫ in its own polite live region, and the stall line's region holds exactly the stall line

#### Scenario: Never during a first read
- WHEN the first reads are held for 15 s, the opener stays `opening` for 15 s, and a refresh is held for 15 s while the read error is kept, while a stored value problem is kept and while an overflow is kept
- THEN the stall line shows in each case and the sentence shows in none

#### Scenario: Gone with the stall line
- WHEN the held refresh over the kept month settles
- THEN neither the stall line nor the sentence shows

## MODIFIED Requirements

### Requirement: Month and kind held by the app
The app SHALL hold the shown month as `ledgerMonth`, where `null` means "the month of local today", and the selected kind, in `src/app`. It SHALL pass to `LedgerScreen` the shown month of "One month limit" as `month`, with `kind`, `onKindChange` and `navigation`. With `ledgerMonth` null the Ledger SHALL follow local today across midnight. With a past month shown it SHALL stay on that month across midnight and zone changes. When local today moves back before the held month, the Ledger SHALL show the month of local today with `ledgerMonth` null. "Về tháng hiện tại" / "Back to the current month" SHALL be shown whenever `pastOrNull(ledgerMonth, current)` is not null. Above the Ledger, the order SHALL be the save banner, then "Đã lưu." / "Saved.", then "Về tháng hiện tại". When the shell takes the outcome of a committed save, it SHALL read `readToday()` and use as the current month for that outcome the later of its month and the rendered current month: either can be ahead of the other for up to a minute after the clock or the zone changes. Above the Ledger the shell SHALL keep one slot with a minimum height of at least 48 dp, there in every state: it holds "Về tháng hiện tại" on an earlier month, "Đã lưu." on the current month after a save, both on two lines with the notice first after a save that ends in an earlier month, and is empty and hidden from TalkBack otherwise. Each line SHALL have a minimum height equal to the slot's, as a minimum and not a fixed height, so that it grows with the font scale. So the first "Tháng trước" from the current month, with or without "Đã lưu.", leaves the top row in place. Jest measures no layout; the tests check this structure, and the device session of record-entry-date checks three quick taps. `AppShellProps` SHALL gain an optional `readToday`; `App` SHALL pass the one of `src/platform/today`, and a shell rendered without it (as `src/app/AppShell.test.tsx` renders it) SHALL use the rendered today. "Đã lưu." SHALL belong to the month that the outcome set: the change of the shown month made by the outcome SHALL NOT clear it, and only a later change of the shown month SHALL. A save that commits while the person looks at another month SHALL move the Ledger to the entry's month, by the rule of record-entry-form. Neither value is stored: a new app process starts on the month of local today with "Đã chi" selected.

#### Scenario: Month follows local today
- WHEN `ledgerMonth` is null and local today moves from 2027-05-31 to 2027-06-01
- THEN the Ledger reads June and shows its label, and a chosen "Đã thu" stays selected

#### Scenario: Past month kept across midnight
- WHEN April 2027 is shown and local today moves from 2027-05-31 to 2027-06-01
- THEN April 2027 stays shown, and "Tháng sau" shows May 2027 and then June 2027, where it is disabled

#### Scenario: Current month moves back
- WHEN April 2027 is shown from 2027-05-01 and local today moves back to 2027-03-31, and then forward to 2027-05-01
- THEN the Ledger shows March 2027 with "Tháng sau" disabled and no "Về tháng hiện tại", and then May 2027

#### Scenario: Current month moves back into the held month
- WHEN April 2027 is shown from 2027-05-10, local today moves back to 2027-04-20, and then forward to 2027-05-10
- THEN while today is in April the Ledger shows April 2027 as the current month, with "Tháng sau" disabled and no "Về tháng hiện tại"; when today is back in May it shows April 2027 again, now as a past month with "Về tháng hiện tại", and not May 2027. This is intended: the held month equals the current month only for that time, and it stays held (see "One month limit"); one press on "Tháng sau" or "Về tháng hiện tại" shows May 2027

#### Scenario: Save of today while a past month is shown
- WHEN April 2027 is shown with local today 2027-05-21 and an expense dated today is saved
- THEN the Ledger shows May 2027 with the row and "Đã lưu.", and no "Về tháng hiện tại"

#### Scenario: Late save while another month is shown
- WHEN a save dated 2027-05-21 is held, the person leaves to the Ledger and moves to March 2027, and the save commits
- THEN the Ledger shows May 2027 with the row and "Đã lưu."

#### Scenario: Outcome with a stale today
- WHEN a save dated 2027-05-31 is held, `readToday()` moves to 2027-06-01 while the rendered today is still 2027-05-31, the save commits, and then the rendered today moves to 2027-06-01
- THEN the Ledger shows May 2027 with the row, "Đã lưu." and "Về tháng hiện tại" (with the rendered today in the outcome it would follow today to June 2027)

#### Scenario: Outcome with the rendered today ahead
- WHEN the rendered today is 2027-06-01, `readToday()` moves back to 2027-05-31, an expense is saved (dated 2027-05-31), and then the rendered today moves to 2027-05-31
- THEN the Ledger shows May 2027 with the row, "Đã lưu." and "Về tháng hiện tại", and then May 2027 with the row and "Đã lưu." as the current month, without "Về tháng hiện tại"

#### Scenario: Notice cleared when today moves back before the held month
- WHEN a retry past midnight shows May 2027 with "Đã lưu." while today is 2027-06-01, and local today then moves back to 2027-04-30
- THEN the Ledger shows April 2027 and "Đã lưu." is gone

#### Scenario: One slot above the Ledger
- WHEN the App shows the current month with nothing above the Ledger, then April 2027 after "Tháng trước", then May 2027 with "Đã lưu." after a save, then April 2027 after "Tháng trước" again, and in another run a retry past midnight shows May 2027 while today is in June
- THEN the slot is there in each state with the same minimum height of at least 48 dp; it is empty and hidden from TalkBack on the current month, holds the link on one line on April, "Đã lưu." on one line of the same minimum height on May, and in the other run two lines, "Đã lưu." first and the link second

#### Scenario: Notice cleared by a later move
- WHEN "Đã lưu." shows after a save, and the person then presses "Tháng trước"
- THEN "Đã lưu." is gone

#### Scenario: Banner order
- WHEN April 2027 is shown and a held save shows its banner, and in another run a retry past midnight shows "Đã lưu." with "Về tháng hiện tại"
- THEN the banner, and in the other run "Đã lưu.", is above "Về tháng hiện tại" in the tree

#### Scenario: Kind not stored
- WHEN the App is unmounted and rendered again in a fresh context after "Đã thu" was chosen
- THEN "Đã chi" is selected

#### Scenario: Month not stored
- WHEN local today is 2027-05-21, April 2027 is shown with "Đã thu" selected, and the App is unmounted, its draft store reset and the App rendered again on a new opener
- THEN the Ledger shows May 2027 with "Đã chi" selected and no "Về tháng hiện tại"
