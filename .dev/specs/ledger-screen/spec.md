# Ledger Screen Specification

## Purpose

The Ledger screen shows the stored entries of one month by day under a kind toggle, with the month total, and follows the state of the database opener, so that it never shows zero or empty for data it could not read. The composition root opens storage once and holds the shown month and kind.

## Requirements

### Requirement: Storage opened at the composition root
The system SHALL obtain the one opener with `ledgerDatabase()` in one module, `src/app/ledgerStorage.ts`, and pass it to the screens as a value whose type the feature declares itself (a port in `src/features/ledger`, checked against the real opener type at the root). `src/app/ledgerStorage.ts` SHALL import nothing from `src/data` but `../data/ledgerDatabase`, and no other file outside `src/data` SHALL import `src/data` or a database package in any form: a plain static value import (such as `import { openDatabaseAsync } from 'expo-sqlite'`), a type-only import, a re-export, a `require`, a dynamic `import()` or a side-effect import. The only exception is the development gate of `index.ts`. The boundary test SHALL use the import scanner of `src/testing` as it is on main when the head is built, not a regular expression of its own; a comment or a string that names a package is not an import.

#### Scenario: One opener for the app
- WHEN the app renders, rerenders and follows a language change
- THEN `ledgerDatabase()` has been called from `src/app/ledgerStorage.ts` only and the driver leaf `openExpoDriver` was called once

#### Scenario: Storage import outside the root
- WHEN a non-test file in `src/features`, `src/shared`, `src/platform` or another `src/app` file imports `src/data` or `expo-sqlite` in any of the forms above, or `src/app/ledgerStorage.ts` imports another module of `src/data`
- THEN the storage boundary test fails and names the file and the specifier

### Requirement: Ledger follows the opener state
The Ledger SHALL show `opening` as a loading message that is not a zero amount, `failed` as an error with a retry that calls the opener's `retry()` once per press, `too-new` and `closed` as an error without a retry, and month data only in `ready`. A subscriber SHALL read `getState()` again on each notification and SHALL NOT use the state passed to it; the view model SHALL also read `getState()` once more right after `subscribe()` returns, so that a change made before the subscription took effect is not lost. Month data SHALL be shown only while the state is `ready`, also after the first snapshot: when a notification leaves `ready`, the Ledger SHALL remove every row, amount and empty-history message and show the message of the new state. A read result that settles after the opener left `ready` SHALL be dropped: it shows neither data nor a read error. When the opener returns to `ready` the month SHALL be read again. No state message SHALL show text taken from an error of the opener or the repository.

#### Scenario: Opening is not zero
- WHEN the opener is `opening`
- THEN the Ledger shows "Đang mở sổ…" or "Opening your ledger…", shows no amount and no empty-history message, and reads no month

#### Scenario: Failed with retry
- WHEN the opener is `failed` and the person presses "Thử lại" or "Try again"
- THEN `retry()` is called once, and when the opener then reports `ready` the month is read and shown

#### Scenario: Too new without retry
- WHEN the opener is `too-new` with version 2, or `closed`
- THEN the Ledger shows an error that names no amount and offers no retry, and reads no month

#### Scenario: The argument is not trusted
- WHEN a subscriber is called with `{ status: 'ready' }` while `getState()` returns `failed`, or with `{ status: 'failed' }` while `getState()` returns `ready`
- THEN the Ledger follows `getState()`: the failed error with no month read in the first case, the month in the second

#### Scenario: Leaving ready hides the month
- WHEN a snapshot with rows is shown and a notification follows after which `getState()` is `opening`, `failed`, `too-new` or `closed`
- THEN no row, amount or empty-history message stays on screen, the state's message is shown, and a read that settles afterwards shows nothing

### Requirement: One month snapshot
In `ready` the Ledger SHALL call `listMonth` and `monthTotals` of the shown month in the same tick, so that they sit next to each other in the storage queue, and SHALL publish their results together as one snapshot `{ month, rows, totals }`. Whenever the snapshot is not of the shown month, after `ready` and after a month change, the Ledger SHALL show the reading message "Đang đọc tháng…" / "Reading this month…" with no amount, no empty-history message and no row; this also holds while one read has settled and the other is held. `LedgerScreen` SHALL take a `refresh` value, 0 when not given; when it changes in `ready`, the Ledger SHALL read both again in one tick and SHALL keep what it shows for the same month (a snapshot, a stored value problem, an overflow or the read error) until the new reads settle, never the reading message. The outcome of a refresh SHALL then replace what was kept, as the outcome of a first read does: a refresh that settles with any problem shows that problem with no old total and no old row. A read that rejects or throws SHALL count as `storage-error`. While one of the new reads has settled and the other is held, the kept snapshot SHALL stay whole, never the rows of one read with the totals of the other. When the opener leaves `ready` during a held refresh, that state SHALL show; when it is `ready` again the Ledger SHALL show the reading message, never the old snapshot, and the late result of the held refresh SHALL be dropped. A result of a read that started before a newer read of the same month SHALL be dropped. During a new read of the same month the previous snapshot MAY stay. A result for a month that is no longer shown SHALL be dropped. The Ledger SHALL read a problem only by its `reason` and its `ids`, never by other details of the result, so that the storage-guards change can change how a bad row is found. The reasons SHALL be mapped by one exhaustive map, checked by the type checker, with a safe default at run time:
- `stored-value-problem` from either read: an error that names the entry IDs, with no total and no row;
- `overflow` of the totals: an error with no total under either kind and no row, never 0 ₫ and never the empty-history message;
- `storage-error`, and any reason the map does not know: the month read error "Không đọc được tháng này. Nếu vẫn lỗi, hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại." / "This month could not be read. If this continues, swipe Tallybook away from recent apps, then open it again." with a retry, never an empty month.

The retry SHALL repeat both reads and send no write, and while they run the Ledger SHALL show the reading message. When a read of the shown month, the first one or a refresh, has not settled 15 s after it started, the Ledger SHALL show "Việc đọc vẫn chưa xong. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại." / "Reading has not finished. Swipe Tallybook away from recent apps, then open it again.", below the reading message or above what a refresh keeps, until that read settles or is dropped; the line is then gone. The 15 s count from the start of the reads, not from the first render, and apply to reads started by a retry too. A refresh that replaces a held read starts its own 15 s; a month change removes the line at once and starts a new 15 s. When the Ledger unmounts or the opener leaves `ready`, the stall timer SHALL be cleared, so that no stall line and no state update comes later.

#### Scenario: Reading is not zero
- WHEN the opener is `ready` and both reads are held, and again after the month moves from April to May with May's reads held
- THEN the Ledger shows the reading message, no amount, no empty-history message and no April row

#### Scenario: Rows and totals agree
- WHEN a save of 45,000 is queued on a real opener over `node:sqlite` directly after the Ledger starts its reads of the same month
- THEN the snapshot shows either no row and 0 ₫, or the row and 45,000 ₫, never one without the other

#### Scenario: Read fails and is retried
- WHEN `listMonth` returns `storage-error` and the person presses the retry
- THEN the reading message is shown, `listMonth` and `monthTotals` are called again in one tick and no write is sent

#### Scenario: Stored value problem
- WHEN `listMonth` or `monthTotals` returns `stored-value-problem` with the ID `e-7`
- THEN the Ledger shows an error that names `e-7` and shows no total and no row

#### Scenario: Unknown reason
- WHEN a read returns `{ ok: false, reason: 'a-new-reason' }`
- THEN the Ledger shows the month read error with a retry, not 0 ₫ and not the empty-history message

#### Scenario: Late read dropped
- WHEN the snapshot of April resolves after the shown month moved to May
- THEN the Ledger never shows April's rows or total under the May label

#### Scenario: Refresh in place
- WHEN May shows 0 ₫, a row of 45,000 dated in May is stored, and `refresh` changes while the new reads are held
- THEN the Ledger keeps showing 0 ₫ and never the reading message, then shows 45.000 ₫ and the row when the reads settle

#### Scenario: Refresh ends with a problem
- WHEN May shows 45.000 ₫ and a row, `refresh` changes, and the new reads return `storage-error`, then on another refresh `stored-value-problem` with the ID `e-7`, then on another `overflow`
- THEN each shows its problem (the read error with a retry, the error naming `e-7`, the overflow error) with no old total and no old row

#### Scenario: Refresh while a problem shows
- WHEN the Ledger shows the read error, a stored value problem or an overflow, and `refresh` changes while the new reads are held
- THEN the problem stays and the reading message never shows, then the new outcome shows when the reads settle

#### Scenario: Older refresh dropped
- WHEN `refresh` changes twice and the first pair of reads settles after the second
- THEN only the second snapshot is shown

#### Scenario: Month change still reads
- WHEN `refresh` and the month change together
- THEN the Ledger shows the reading message of the new month

#### Scenario: Read advice
- WHEN a read returns `storage-error`; when the first reads are held for 15 s (fake timers); and when a refresh is held for 15 s while the old snapshot shows
- THEN the first shows the read error with the swipe-away advice, the second the reading message with the stall line, and the third the old snapshot with the stall line above it, each in both languages; at 14.9 s no stall line shows

#### Scenario: Stall line above every kept outcome
- WHEN a refresh is held while the Ledger shows a snapshot, the read error, a stored value problem or an overflow
- THEN no stall line shows at 14.9 s and the line shows above the kept outcome at 15 s

#### Scenario: The 15 s count from the start of the reads
- WHEN the opener is `opening` for 10 s and then `ready` with the reads held; when reads started by a retry are held; and when the month changes while reads have been held for 10 s
- THEN the first shows no line until 15 s after the reads started, the second shows the reading message with the stall line after 15 s, and the third removes the line at once and shows none until 15 s after the change

#### Scenario: Stall timer cleared
- WHEN the Ledger unmounts, or the opener leaves `ready`, while reads are held
- THEN no stall line and no state update comes however far the fake clock runs, and no stall timer is left pending

#### Scenario: Refresh, half settled or interrupted
- WHEN one of the two reads of a refresh settles and the other is held; and when the opener leaves `ready` during a held refresh and is `ready` again
- THEN the first keeps the old snapshot whole; the second shows the opener's state, then the reading message and never the old snapshot, and drops the held refresh's late result

#### Scenario: Stall line goes away
- WHEN held first reads and, separately, a held refresh show the stall line and then settle; and when a refresh held for 10 s is replaced by a second refresh
- THEN after each settles the stall line is gone; after the second refresh no stall line shows until 15 s after it started

### Requirement: Rows by day under the kind toggle
In the navy summary the Ledger SHALL show a two-option kind toggle "Đã chi / Đã thu" ("Spent / Income"). The selected kind SHALL show its total from the snapshot, and the list SHALL show only the rows of that kind, in the stored order: newest local date first, then newest `seq`. Rows SHALL be filtered by kind before they are grouped by day as the approved prototype does (`prototype/lam-dem.html:144`): a day header with the label "Hôm nay" / "Today" for local today, "Hôm qua" / "Yesterday" for the day before, and otherwise "19 tháng 5" / "May 19", and beside it the sum of that day's shown rows, computed with `checkedSum` from the rows of the same snapshot. The labels SHALL be computed at render time from the current local today, compared by the whole date, and SHALL NOT be stored in the snapshot, so that they change at midnight without a new read; a date after today (as after a zone change) gets the plain label. A day whose sum is not a safe integer SHALL show its label alone. TalkBack SHALL read a day header as one item, its label then its sum (for example "Hôm qua, 125.000 ₫"). A month with no row of the selected kind SHALL show 0 ₫ and the empty-history message. Each stored entry SHALL be mapped to the row's fields where `LedgerScreen` renders the row (`categoryCode` to `category`). The only controls of `LedgerScreen` SHALL be the toggle's two radios and, in a failed opener or a month read error, the retry button.

The month label, the navy summary and the day groups SHALL sit in one `SectionList`, one section per day, with the month label and the summary as its list header, so that they scroll away with the rows as the single scrolling frame of the prototype does (`prototype/lam-dem.html:15`); day headers do not stick (`stickySectionHeadersEnabled={false}`). A `SectionList` is chosen over a `ScrollView` because a month has no row limit and the list renders only the rows near the screen, and over a `FlatList` because the day groups are its sections. No amount SHALL be cut: the total, the day sums and the row amounts set no `numberOfLines` or `ellipsizeMode`.

#### Scenario: F1 totals in both languages
- WHEN the May 2027 ledger holds income 900,000 on May 18, Food 45,000 on May 19 and Household 125,000 on May 20, and local today is 2027-05-21
- THEN "Đã chi" shows 170.000 ₫ with the day "Hôm qua" (125.000 ₫, Household) above "19 tháng 5" (45.000 ₫, Food), and "Đã thu" shows 900.000 ₫ with only "18 tháng 5"; in English 170,000 ₫, "Yesterday" and "May 19", and 900,000 ₫; each day header is one accessible element named by its label and sum, such as "Hôm qua, 125.000 ₫"

#### Scenario: A day with both kinds
- WHEN 2027-05-19 holds Food 45,000, Transport 5,000 and income 900,000, and 2027-05-18 holds only income 100,000
- THEN "Đã chi" shows "19 tháng 5" with 50.000 ₫ and no header "18 tháng 5", and "Đã thu" shows "19 tháng 5" with 900.000 ₫ and "18 tháng 5" with 100.000 ₫

#### Scenario: Ties by creation
- WHEN two expenses share a date and have seq 3 and 4
- THEN the row of seq 4 is above the row of seq 3, under one day header whose sum is both amounts

#### Scenario: Today label
- WHEN an expense is dated local today
- THEN its day header reads "Hôm nay" or "Today"

#### Scenario: Labels follow today
- WHEN May 2027 is shown with today 2027-05-21 and today becomes 2027-05-22 without a new snapshot
- THEN the header "Hôm nay" becomes "Hôm qua" and "Hôm qua" becomes "20 tháng 5"

#### Scenario: Empty kind
- WHEN the snapshot holds income rows only and "Đã chi" is selected
- THEN the Ledger shows 0 ₫ and the empty-history message, and switching to "Đã thu" shows the income rows and total

#### Scenario: A long month scrolls
- WHEN the month holds 120 rows over 40 days
- THEN the toggle, the total and the rows are in one vertical scroll container and the last day header is present after it is scrolled to its end

### Requirement: Month and kind held by the app
The app SHALL hold the shown month as `ledgerMonth`, where `null` means "the month of local today", and the selected kind, in `src/app`, and SHALL pass them to `LedgerScreen` as `month`, `kind` and `onKindChange`. With `ledgerMonth` null the Ledger SHALL follow local today across midnight. Neither value is stored: a new app process starts on the month of local today with "Đã chi" selected.

#### Scenario: Month follows local today
- WHEN `ledgerMonth` is null and local today moves from 2027-05-31 to 2027-06-01
- THEN the Ledger reads June and shows its label, and a chosen "Đã thu" stays selected

#### Scenario: Kind kept across a rerender
- WHEN the person selects "Đã thu" and the App rerenders after a language change
- THEN "Income" is still selected

#### Scenario: Kind not stored
- WHEN the App is unmounted and rendered again in a fresh context after "Đã thu" was chosen
- THEN "Đã chi" is selected

### Requirement: Ledger announces changes
The Ledger's state messages (opening, reading, the stall line, failed, too new, closed, read error, stored value problem and overflow) and the selected total SHALL each sit in a polite live region (`accessibilityLiveRegion="polite"`), so that TalkBack hears a state change and a new total. The stall line SHALL sit in its own polite live region both below the reading message and above a kept snapshot, so that it is announced when it appears in either place. Each message SHALL sit in the nearest polite region above it, and that region SHALL hold no other state message, no row and no kind toggle; the total's region SHALL hold the total and not the toggle. Jest shows the regions, not what TalkBack says; the TalkBack check belongs to record-entry-form. After a press on a retry, the reading message that replaces the button SHALL be announced by its live region.

#### Scenario: State change and new total
- WHEN the opener goes from `opening` to `ready`, the month shows 0 ₫, and a refresh shows 45.000 ₫
- THEN the opening message, the reading message and the total are each rendered with `accessibilityLiveRegion` "polite", and the total's region holds "45.000 ₫" after the refresh

#### Scenario: Every state message is live
- WHEN the Ledger renders each of the states opening, reading, stalled below the reading message, stalled above a kept snapshot of a held refresh, failed, too new, closed, read error, stored value problem and overflow
- THEN the message text of each is inside an element with `accessibilityLiveRegion` "polite"
