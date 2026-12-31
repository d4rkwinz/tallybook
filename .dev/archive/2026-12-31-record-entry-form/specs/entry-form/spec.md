# Delta for Entry Form

New domain: the Add form that records an expense or an income for local today, its draft, and the save results of the storage result table, with the departures set as lead defaults (not owner decisions). It covers AC-01 for today, AC-02 for entries and AC-04 for create, in Vietnamese and English. It builds on ledger-refresh-and-kit. Copy in quotes is draft copy listed in the proposal; the owner approves the Vietnamese copy before release.

## ADDED Requirements

### Requirement: Two tabs, the form's header and Android back
The system SHALL show a tab bar with the role `tablist` holding two tabs in this order, "Sổ" / "Ledger" and "Ghi" / "Add", each with the role `tab`, the selected one reported as `selected`, a touch target of at least 48 dp and the focus outline when focused. The Add tab SHALL have the accessible name "Ghi giao dịch" / "Record an entry", as the prototype does, and the central action look of `DESIGN.md` (52 dp, 18 dp corners, the action colour). The bar SHALL sit above the bottom safe area, adding the bottom inset to its padding, and SHALL be hidden while the keyboard is open. The form SHALL show the prototype's header: a back arrow named "Quay lại" / "Back" and the title "Ghi nhanh" / "Quick entry". The form's fields and Save SHALL sit in a scroll view with keyboard avoidance and `keyboardShouldPersistTaps="handled"`, so that Save can be reached with the keyboard open and one tap on it saves. The Ledger SHALL stay mounted while Add is shown, hidden from view and from accessibility. The Android back button and the back arrow on Add SHALL leave the form by the rules of "Leaving the form"; on the Ledger, back SHALL be left to Android. It relies on `predictiveBackGestureEnabled: false` in `app.json` for Android 16. Navigation state SHALL live in `src/app` and SHALL NOT be stored. Every test file that exists before this change SHALL pass unchanged with the shell.

#### Scenario: Tabs and header
- WHEN the app opens and Add is pressed
- THEN the tablist holds Ledger then Add, the Add tab is named "Ghi giao dịch", each tab has a touch target of at least 48 dp, and the form shows the back arrow "Quay lại" and the title "Ghi nhanh"

#### Scenario: Back on the Ledger
- WHEN the Ledger is shown and the hardware back event fires
- THEN the handler reports the event as not handled

#### Scenario: Ledger kept under Add
- WHEN the Ledger shows May 2027 and the person opens Add and returns
- THEN the Ledger was not unmounted, none of its text is reachable by accessibility while Add shows, and it shows the same snapshot without the reading message

#### Scenario: One tap on Save with the keyboard open
- WHEN the amount field has focus, the keyboard is shown, and Save is pressed once
- THEN the form's scroll view has `keyboardShouldPersistTaps` "handled" and keyboard avoidance, the tab bar is hidden, and `createEntry` is called once

#### Scenario: Existing tests with the shell
- WHEN the test suite runs on the head
- THEN every test file that existed before this change is unchanged and passes

### Requirement: One draft store per JavaScript context
The system SHALL create a draft store once per JavaScript context, its type and code in `src/features/entry` and its one instance on `globalThis` in `src/app/entryDraft.ts`, beside `ledgerStorage()`. It SHALL hold the draft fields, the operation ID, the sent command, the phase, the guard and an outcome slot. The operation ID SHALL be made with the injected `newOperationId` when a draft opens or a command needs a renewed ID, never on render, and on a tap only for a renewed ID or after an ID error; if it throws, the form SHALL keep every field, show "Không tạo được giao dịch mới." / "Could not start a new entry." with a retry, disable Save and not crash. On `committed` the store SHALL write the outcome (month, kind, notice, operation ID) into the slot and SHALL keep it until a mounted shell takes it; the store SHALL keep no reference to a component. When the App mounts and a draft is open, it SHALL show the Add tab with that draft. A process death loses an unsaved draft.

#### Scenario: ID made at open
- WHEN the Add form opens, renders three times and Save is pressed
- THEN `newOperationId` was called once, at open

#### Scenario: App remounted in the same context
- WHEN the whole App unmounts and renders again in the same JavaScript context, once while a draft is being edited and once while its save is held
- THEN the Add tab is shown with the same fields and the same ID, and the held save is still locked

#### Scenario: Result while no shell is mounted
- WHEN a held save is released (a) after the App has mounted again and (b) between the unmount and the next mount
- THEN in both cases the mounted App shows the Ledger of the entry's month with the entry, "Đã lưu." and one stored row

#### Scenario: ID source fails on renewal
- WHEN a save is refused as too-long, the note is shortened, and `newOperationId` throws on that renewal
- THEN every field keeps its value, the form shows the ID error with a retry, and Save is disabled until the retry makes an ID

#### Scenario: Discard while the ID source fails
- WHEN the form is in the ID error with a typed amount, back is pressed and Discard is chosen
- THEN the dialog asked first, the draft ends, no `createEntry` was called, and the next Add makes a new ID

### Requirement: Phases and events
The system SHALL run the draft store by one table of phase by event (`design.md`). `open()` while a draft is open SHALL keep its fields, and its ID when it has one, and send nothing. Save, "Try again" and a resolve SHALL share one synchronous guard, a plain variable of the store set before any await. At the moment of a save the store SHALL read `getState()` again and SHALL send nothing when it is not `ready`. After a definite `not-committed` (a refusal, a retryable error or a resolve that answers `not-committed`), the next command SHALL get a new ID, made at the first edit or Save after it. A retry SHALL send the stored command, never text parsed again. A rejected `createEntry` or `resolveOperation` promise SHALL be treated as `unknown`. Discard SHALL act only in `editing`, `refused`, `retryable` and `idError`; in any other phase it SHALL close the dialog and change nothing. In `idError`, where nothing is in flight, leaving a typed draft SHALL ask as in `editing`, and Discard SHALL end the draft without a write. Leaving an unchanged form SHALL end the draft. The reasons SHALL map to messages through one exhaustive map over `CreateRefusal`, `storage-error` and `device-error`.

#### Scenario: Two taps in one frame
- WHEN Save is pressed twice inside one `act`, before any render
- THEN `createEntry` is called once

#### Scenario: Opener left ready before the press
- WHEN the form was rendered with the opener `ready`, `getState()` then returns `failed` without a notification, and Save is pressed
- THEN `createEntry` is not called and the form shows the opener error with one "Try again"

#### Scenario: Add pressed again
- WHEN the Add tab is pressed twice, and again while the draft is `unknown`
- THEN the fields and the ID are unchanged

#### Scenario: Discard after the phase changed
- WHEN the discard dialog is open, a Save queued before it moves the phase to `saving`, and Discard is pressed
- THEN the dialog closes, the draft stays in `saving`, and the save's result is applied

#### Scenario: Unchanged form left
- WHEN Add is opened on 2027-05-21, left unchanged, and opened again on 2027-05-22
- THEN the second form is a new draft dated 2027-05-22

#### Scenario: Retry after a language change
- WHEN a save of "45.000" in Vietnamese gets `storage-error`, the device language changes to English and "Try again" is pressed
- THEN the second command is identical to the first, with amount 45000

#### Scenario: Rejected promise
- WHEN `createEntry` rejects
- THEN the form is in the `unknown` phase

### Requirement: After unknown
After `unknown` the system SHALL keep the same operation ID, field values and stored command until `resolveOperation` answers for that ID. In `unknown`, `resolving` and `reused` it SHALL NOT call `createEntry`, make an ID or accept an edit. "Try again" SHALL call the opener's `retry()` first when the opener is `failed`, and then `resolveOperation`. A `not-committed` from a later `createEntry` SHALL NOT count as proof that nothing is stored. When `resolveOperation` answers `committed` with an entry whose amount, kind, category, date or note differs from the stored command, compared field by field with the note after NFC, the draft SHALL end with the earlier-version notice and its second sentence ("Giao dịch bạn vừa nhập chưa được lưu. Hãy xem Sổ và nhập lại nếu cần." / "The entry you just typed was not saved. Look at the Ledger and enter it again if you need it."), never with "Đã lưu.", and the shell SHALL show the month and kind of the stored entry. From the second `unknown` in a row the form SHALL show "Vẫn chưa biết đã lưu chưa. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại và xem Sổ trước khi nhập lại." / "Still not sure it was saved. Swipe Tallybook away from recent apps, open it again, and look at the Ledger before you enter it again." The form SHALL show one "Try again" at a time.

#### Scenario: Unknown, then resolve on a real opener
- WHEN on a real opener over `node:sqlite` the `COMMIT` of a save of 45,000 fails after it runs, an edit of the amount and a press on Add are tried, the next `BEGIN` is made to fail, and "Try again" is pressed until it resolves, the first resolve answering `unknown`
- THEN the amount still reads 45.000, the ID is unchanged, `createEntry` was called once, `resolveOperation` was called with that ID until it answered `committed`, and the file holds one row

#### Scenario: Reads fail with the connection open
- WHEN `COMMIT` stores the entry and throws, and every read then fails while the connection stays open
- THEN the second "Try again" shows the restart advice, and no `createEntry` is sent

#### Scenario: Resolve finds another command's entry
- WHEN an ID used for a saved expense of 45,000 is injected through `newOperationId` into a new draft of 54,000, its `createEntry` promise rejects, and "Try again" resolves `committed` with the entry of 45,000
- THEN the draft ends with the earlier-version notice and its second sentence, "Đã lưu." is not shown, the Ledger shows May 2027 on Expense, and one row of 45,000 is stored

#### Scenario: Failed opener in unknown
- WHEN the opener is `failed` while the draft is `unknown` and "Try again" is pressed
- THEN `retry()` runs before `resolveOperation`, the form shows one "Try again" only, and the entry is resolved `committed` with one row

### Requirement: The entry form
The system SHALL offer the kind (Chi / Expense or Thu / Income, Expense first and selected), the amount as text with `keyboardType="numeric"`, a category that fits the kind (the radio picker of ledger-refresh-and-kit), the date as text and a note. For an expense it SHALL offer the six expense categories with Food selected; for income none, and send `income`. While the person types, the amount SHALL be parsed with `parseAmount` in the display language and, when it parses, shown below the field formatted with ₫; nothing is regrouped in the field. The shown date SHALL be local today from `useLocalToday` until the person edits any field, and then stay. On Save the system SHALL check the fields with `parseAmount`, `checkCategoryForKind` and `checkDescription`, show each error inline under its field in the display language with the copy of the proposal, move focus through the field's ref to the first field with an error and send nothing; otherwise the command SHALL take the shown date as its date, so that in every phase the date on the screen is the date of the command that is sent or stored. When the shown date is after `readToday()` at the press, or the storage answers `not-committed` with `future`, the system SHALL store nothing, show "Ngày này chưa tới. Hãy lưu lại để dùng ngày hôm nay." / "This date has not come yet. Save again to use today." and show local today from then on, which the next Save sends. No field SHALL set `maxLength`; every pasted character SHALL be kept.

#### Scenario: Amount reasons inline
- WHEN Save is pressed with the amount "", "0", "-5", "45.000,5" in Vietnamese, "45,0000" in English, "1e5" or "10.000.000.000"
- THEN the amount field shows the message for empty, zero, sign, fraction, malformed, exponent or too-large in the display language, focus is on the amount field and no save is sent

#### Scenario: Parsed amount shown
- WHEN the person types "450000" in Vietnamese
- THEN the field holds "450000" and the line below reads "450.000 ₫"

#### Scenario: Largest amount accepted
- WHEN the amount is "9.999.999.999" in Vietnamese or "9,999,999,999" in English
- THEN the command carries 9999999999

#### Scenario: Paste kept whole
- WHEN a 12-digit amount or a 101-character note is pasted
- THEN the field holds every character and Save shows the too-large or too-long message

#### Scenario: Lone surrogate in the note
- WHEN the note holds "\uD800" and Save is pressed, in each language
- THEN the note shows the lone-surrogate message and no save is sent

#### Scenario: Category fits the kind
- WHEN the kind is switched to income and Save is pressed with 900000
- THEN no category choice is shown and the command carries kind `income` and category `income`

#### Scenario: Untouched form follows today
- WHEN a form opened at 2027-05-31 23:59 is left untouched past midnight, and another form has its amount typed before midnight
- THEN the first shows 2027-06-01; the second still shows 2027-05-31, and its Save sends 2027-05-31 and shows May 2027 with the row, "Đã lưu." and "Về tháng hiện tại"

#### Scenario: Shown date not come yet at the press
- WHEN a form has its amount typed on 2027-06-01 and local today moves back to 2027-05-31 before Save
- THEN Save stores nothing, the form shows "Ngày này chưa tới. Hãy lưu lại để dùng ngày hôm nay." and the date 2027-05-31, and the next Save sends 2027-05-31

#### Scenario: Storage answers future
- WHEN a save dated 2027-06-01 is answered `not-committed` with `future` because local today moved back to 2027-05-31 before the write job, or a retry of a command dated 2027-06-01 is sent after the clock went back
- THEN nothing is stored, the message shows, the form shows 2027-05-31 and can be edited, and the next Save sends 2027-05-31 with a new operation ID

### Requirement: Opener state on the form
The system SHALL show the opener state on the form in every phase when it is not `ready`, with one "Try again" that also retries the opener when it is `failed`. Save SHALL be disabled when the opener is not `ready`. "Try again" on a retryable error with the opener `failed` SHALL set the guard and lock the form (`reopening`) before it calls `retry()`; when `retry()` ends with the opener `ready` it SHALL send the stored command, and otherwise it SHALL return to `retryable`, send nothing and show the opener error; when the person has left meanwhile, the draft SHALL become `notSaved` as `retryable` and the shell SHALL show "Giao dịch chưa được lưu." / "An entry was not saved." with "Mở lại" / "Open it". While `reopening`, edits, Discard and a second tap SHALL change nothing. A `retry()` that rejects SHALL count as an opener that did not become ready. At the press of "Try again" the store SHALL read `getState()` again, as for Save. A `retry()` that does not end SHALL keep the draft locked, because the stored command may still be sent when it ends; after 2 s the form SHALL show "Vẫn đang lưu…" / "Still saving…" and after 15 s the stall advice, and after leaving the shell SHALL show "Đang lưu một giao dịch…" / "Still saving an entry…" and after 15 s its advice. No timer SHALL unlock the draft.

#### Scenario: Retry with a failed opener, held
- WHEN on a real opener a save breaks the connection and returns `storage-error` with the opener `failed`, the reopen is held, and the person taps "Try again" twice, edits the note and presses back
- THEN nothing changes while it is held (back leaves to the Ledger with "Still saving an entry…" and no dialog), `retry()` ran once, after release the second `createEntry` carries the same ID and command, and exactly one row is stored

#### Scenario: Reopen never ends
- WHEN the reopen of "Try again" is held for 15 s (fake timers) and the person leaves to the Ledger
- THEN the form showed "Still saving…" at 2 s and the stall advice at 15 s, stayed locked and sent no `createEntry`; the Ledger shows "Still saving an entry…" with the advice; after release the stored command is sent once and one row is stored

#### Scenario: Reopen fails again
- WHEN the reopen fails a second time
- THEN no `createEntry` is sent, the form is `retryable` and unlocked, and it shows the opener error with one "Try again"

#### Scenario: Reopen fails after leaving
- WHEN the person leaves during a held reopen and the reopen then fails
- THEN the shell shows "An entry was not saved." with "Open it", which opens the draft as `retryable` with the opener error

#### Scenario: Not ready
- WHEN the opener is `opening`
- THEN the form shows the opening message and Save is disabled

### Requirement: Save results
The system SHALL follow the result table of the storage design, "Interface to record-entry", row by row, with the leaving rules below in place of its rows for leaving:
- `committed` with an entry: end the draft; the shell shows the Ledger of `monthOf(entry.localDate)` on the entry's kind, read again in place, with "Đã lưu." / "Saved.".
- `committed` with `deleted` or `stored-value-problem`: end the draft; the shell shows the month of the stored command with "Đã lưu."; for `stored-value-problem` the Ledger's own read names the entry IDs.
- `not-committed` with a rule reason, `overflow` or `stored-value-problem`: keep the draft, show the message of the proposal inline, unlock.
- `not-committed` with `operation-reused`: lock and call `resolveOperation` with the draft ID, making no new ID; on `committed` end the draft and show "Một bản trước của giao dịch này đã được lưu." / "An earlier version of this entry was saved." with the second sentence "Giao dịch bạn vừa nhập chưa được lưu. Hãy xem Sổ và nhập lại nếu cần." / "The entry you just typed was not saved. Look at the Ledger and enter it again if you need it." (draft copy added after the approval, `design.md`); on `unknown` stay locked and offer "Try again"; on `not-committed` unlock.
- `not-committed` with `storage-error` or `device-error`: keep the draft and ID, show "Chưa lưu được. Bản nháp vẫn còn." / "Not saved. Your entry is still here." with "Thử lại" / "Try again", which sends the stored command; from the second in a row the repeat message of the proposal.
- `unknown`: lock the fields, show "Chưa chắc đã lưu." / "Not sure it was saved." and offer only "Try again" (After unknown).
- A save or resolve that has not settled after 2 s: "Vẫn đang lưu…" / "Still saving…", locked. After 15 s: the stall advice of the proposal. No timer ends the save, and nothing offers a new operation ID.
- A result SHALL be applied only to the draft that holds its operation ID.

#### Scenario: Committed rows through the whole App
- WHEN `createEntry` returns committed with an entry dated 2027-05-19, then committed with `deleted` for a command dated 2027-05-20, then committed with `stored-value-problem` for a command dated 2027-05-21
- THEN each ends the draft and shows May 2027 on the right kind with "Đã lưu." and a new read

#### Scenario: Operation reused on a real opener
- WHEN an ID was used for 45,000 and the form saves 54,000 with that ID injected through `newOperationId`
- THEN the result is `operation-reused`, `resolveOperation` returns the stored 45,000, the form closes with the earlier-version notice and its second sentence, and one row of 45,000 is stored

#### Scenario: Unknown on a real opener
- WHEN `COMMIT` fails after it runs, and in another case before it runs, each once with the connection kept and once with it broken so that the opener goes `opening` then `ready`
- THEN the form stays locked while the opener reopens, "Try again" resolves, and exactly one row is stored in every case after the form ends or one more save

#### Scenario: Repeated storage error
- WHEN two saves of the same draft in a row return `storage-error`
- THEN the first shows "Not saved. Your entry is still here." and the second the repeat message, in each language

#### Scenario: Never settles
- WHEN `createEntry` does not settle (fake timers)
- THEN at 2 s the form shows "Still saving…", at 15 s the stall advice, fields and Save stay locked, `newOperationId` was called once, and no second call is sent at 60 s

### Requirement: Leaving the form
The system SHALL NOT end a draft with an unsettled operation (`reopening`, `saving`, `unknown`, `resolving`, `reused`) when the person leaves. The shell SHALL then show above the Ledger, outside its month data, "Đang lưu một giao dịch…" / "Still saving an entry…" or "Chưa chắc giao dịch đã được lưu." / "Not sure an entry was saved.", each with "Mở lại" / "Open it", and after 15 s the advice of the proposal; "Mở lại" / "Open it" and Add SHALL open that same locked form until the operation settles, and neither SHALL send a call or unlock the form. Every banner of the shell has "Mở lại". A late `committed` SHALL be shown as in "Save results", also when the Ledger is open on the same month. A late definite `not-committed` SHALL keep the draft and the shell SHALL show "Giao dịch chưa được lưu." / "An entry was not saved." with "Mở lại" / "Open it", which opens the draft: as `refused` with its message for a refusal, as `retryable` for a storage or device error. A late `unknown` SHALL keep the draft locked; "Mở lại" / "Open it" SHALL open the locked form, whose only action is "Thử lại" / "Try again", which calls `resolveOperation` with the draft ID and never `createEntry`. In `editing`, `refused` and `retryable`, when any field differs from its default, leaving by back, the back arrow or the Ledger tab SHALL ask "Bỏ giao dịch đang nhập?" / "Discard this entry?" with "Tiếp tục nhập" / "Keep editing" and "Bỏ" / "Discard". This departs from the rows of the storage table that end the draft with the form and from the default "A draft lives only while its form is open" in `docs/context.md`. That Add opens an unsettled draft again is lead default 2; what the owner has since agreed to (the discard question and the banners) is in the row of the eleven departures of the record-entry-form decision log in `docs/context.md`. The rest of lead default 2 is a decision of the coordinating agent of 2026-12-31, not an answer of the owner, in the last row of that log: while a save is unsettled, Add opens the same locked draft and a new entry starts only when it has settled; when Android builds the screen again, the app opens on the form only while a draft is being typed or not settled, and with none on the Ledger.

#### Scenario: Leave during a held save
- WHEN a save is held before `COMMIT`, the person goes to the Ledger and presses Add
- THEN the same locked form shows with the same ID, `createEntry` was called once, and the Ledger showed its snapshot with "Still saving an entry…" above it

#### Scenario: Late results after leaving
- WHEN a held save of 45,000 dated today commits while the Ledger of the month shows 0 ₫; and in other runs a held save ends `not-committed` with `storage-error`, ends `not-committed` with `overflow`, or ends `unknown`
- THEN the first shows "Đã lưu.", then 45.000 ₫ and the row, never the reading message; the second shows "An entry was not saved." and "Open it" opens the unlocked draft as retryable; the third opens it as refused with the overflow message; the fourth shows "Not sure an entry was saved." and "Open it" opens the locked form with "Try again" as its only action, and pressing it calls `resolveOperation` with the draft ID and no `createEntry`

#### Scenario: Typed draft asks
- WHEN the amount holds "45000" and the back event fires
- THEN the dialog shows; "Keep editing" and back keep the draft; "Discard" shows the Ledger, sends no write, and the next Add has an empty draft with a new ID

### Requirement: Ledger after a save
The system SHALL set `ledgerMonth` after a committed save to `null` when the entry's month is local today's, and otherwise to that month with "Về tháng hiện tại" / "Back to the current month", which sets it to `null`; it SHALL set the kind to the entry's kind, show "Đã lưu." / "Saved." and bump `refresh`. A held refresh SHALL show the old snapshot with "Đã lưu." and, after 15 s, the stall line of ledger-refresh-and-kit. The notice "Đã lưu." SHALL have no timer; the shell SHALL clear it when the person opens Add, when a banner for another save shows, and when the shown month changes; a later committed save SHALL replace it with its own.

#### Scenario: Retry past midnight at a month end
- WHEN a save dated 2027-05-31 gets `storage-error`, local today becomes 2027-06-01, and "Try again" commits the stored command
- THEN the entry is dated 2027-05-31, the Ledger shows May 2027 with the entry, "Đã lưu." and "Back to the current month", which shows June 2027

#### Scenario: Held refresh after a save
- WHEN a save commits and the Ledger's refresh reads are held for 15 s
- THEN "Đã lưu." shows at once with the old total, and the stall line shows at 15 s

#### Scenario: When the notice goes away
- WHEN "Đã lưu." shows after a save, and then, in separate runs, the person opens Add, a second save is left while held so that its banner shows, and the shown month changes
- THEN in each run "Đã lưu." is gone, and it is still shown 60 s after the save when none of these happened (fake timers)

#### Scenario: Restart keeps both entries
- WHEN an expense and an income are saved through the whole App on `node:sqlite` and the App is rendered again on a new opener over the same file
- THEN each appears once under its own toggle with its total
