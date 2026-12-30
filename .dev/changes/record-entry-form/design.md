# Design: record-entry-form

## Overview

One draft store per JavaScript context holds the draft, its operation ID, the command it sent, its phase, the synchronous guard, the counts of repeated results and an outcome slot. Its type and code live in `src/features/entry`; `src/app/entryDraft.ts` holds only the `globalThis` instance (should-fix 5). The form renders the store; the shell routes the tabs and back through it, shows its banners above the Ledger, takes its outcome, and bumps the Ledger's `refresh`. The Ledger stays mounted under Add.

## Components

| Module | Responsibility |
|---|---|
| `src/features/entry/ports.ts` | `EntryPort`: `getState`, `subscribe`, `retry`, `repository.createEntry`, `repository.resolveOperation`, with result types declared by the feature |
| `src/features/entry/draftStore.ts` | `createDraftStore({ port, newOperationId, readToday, timers })`: state, `subscribe`, events; the outcome slot `{ month, kind, notice, operationId } \| null` and `takeOutcome()` |
| `src/features/entry/draftPhases.ts` | The pure phase-by-event function and the exhaustive reason-to-message map over `CreateRefusal`, `storage-error` and `device-error` |
| `src/features/entry/EntryForm.tsx` | Title, back arrow, fields, the date as text, inline errors, refs for focus, the parsed amount line, opener state, one "Try again", the keyboard-avoiding scroll view |
| `src/app/entryDraft.ts` | `entryDraft()` returns `globalThis.__tallybookEntryDraft`, created once with the device sources |
| `src/app/navigation.ts`, `AppShell.tsx` | `{ tab, ledgerMonth, kind, notice, refresh }`, the tablist, `BackHandler`, the discard dialog, banners, "Đã lưu."; on mount and on each store change it takes the outcome |
| `src/app/ledgerStorage.ts` | The opener typed as `LedgerPort & EntryPort`; still the only storage import |

## Phase by event

Phases: `none`, `editing`, `refused`, `retryable`, `reopening` (locked while `retry()` runs before a resend, M1), `saving`, `unknown`, `resolving`, `reused`, `notSaved` (a late definite `not-committed` after leaving), `idError`. "Guard" is a plain variable of the store, set before any await. "Renew" means the next command gets a new ID, made at the first edit or Save after a definite `not-committed`, whichever comes first; a throw there goes to `idError` with every field kept (M6). "Ignored" means the event changes nothing.

| Event | none | editing | refused | retryable | reopening / saving | unknown / resolving / reused | notSaved | idError |
|---|---|---|---|---|---|---|---|---|
| `open()` (Add) | new draft, new ID; throw → idError | nothing | nothing | nothing | nothing (locked form) | nothing (locked form) | show draft | retry the ID |
| Edit a field | – | change | change; renew; → editing | change; renew; → editing | ignored | ignored | change; renew | change (fields kept) |
| Save | – | check; error → refused; `getState()` not ready → no call; else guard → saving with today at the press | as editing, with the renewed ID | as editing | nothing (guard) | – | as editing | disabled |
| Try again | – | – | – | guard → if opener `failed`: reopening, `retry()`, then ready → saving with the stored command, else → retryable (if left: → notSaved as retryable), no call; if ready → saving with the stored command | – | guard → if opener `failed`: `retry()` first; then resolving with the draft ID; never `createEntry` (M5) | as retryable | retry the ID |
| `committed` with an entry | – | – | – | – | → none; outcome = entry's month and kind, "Đã lưu." | same, unless the next row applies | – | – |
| resolve `committed` with an entry that differs from the stored command (amount, kind, category, date or note) | – | – | – | – | – | → none; outcome = the stored entry's month and kind, the earlier-version notice, never "Đã lưu." (answer a) | – | – |
| `committed` without an entry (`deleted`, `stored-value-problem`) | – | – | – | – | → none; outcome = month of the stored command (M6) | same | – | – |
| `not-committed` rule, overflow, stored problem | – | – | – | – | → refused, message; if left: → notSaved as refused (M6) | (not produced) | – | – |
| `not-committed` storage or device error | – | – | – | – | → retryable; count + 1; if left: → notSaved as retryable | – | – | – |
| `not-committed` operation-reused | – | – | – | – | → reused, resolve with the draft ID | – | – | – |
| resolve `not-committed` | – | – | – | – | – | → retryable (renew on edit or Save); if left: → notSaved as retryable | – | – |
| `unknown`, or a rejected promise | – | – | – | – | → unknown; count + 1 | → unknown; count + 1 | – | – |
| 2 s / 15 s without a result | – | – | – | – | "Still saving…" / advice, also while `retry()` of `reopening` has not ended | same | – | – |
| Leave (back, arrow, Ledger tab) | – | unchanged: → none; typed: ask | ask | ask | leave; draft stays; banner | leave; draft stays; banner | – | unchanged: → none; typed: ask (answer b) |
| Discard in the dialog | – | → none, no write | → none | → none | closes the dialog, nothing else (M6) | closes the dialog, nothing else | – | → none, no write; nothing is in flight (answer b) |
| Result with another operation ID | ignored | ignored | ignored | ignored | ignored | ignored | ignored | ignored |

"Ask" opens the discard dialog; "Keep editing" or back keeps the phase. Leaving an unchanged form ends the draft, so the next Add starts with today's date (M6). The second `unknown` or the second retryable error in a row shows the restart advice (M5, Save results). There is one "Try again" on the form at a time: when the opener is `failed`, the draft's "Try again" also retries the opener, and the opener's own retry is not shown (M5).

### A `retry()` that never ends (review change 2)

`retry()` can hang like a save. In `reopening` nothing has been sent yet, but the stored command is sent as soon as `retry()` ends with the opener `ready`, so the draft stays locked: no edit, Discard or second tap acts, and no timer unlocks it. The 2 s "Vẫn đang lưu…" / "Still saving…" and the 15 s stall advice show on the form as for a save; after leaving, the shell shows "Đang lưu một giao dịch…" / "Still saving an entry…" and the 15 s advice. When the person has left and `retry()` ends with the opener not `ready`, the draft goes to `notSaved` as `retryable`, so the shell shows "Giao dịch chưa được lưu." / "An entry was not saved." with "Mở lại" / "Open it" instead of dropping the banner without a word.

### After unknown

`unknown` is left only by an answer of `resolveOperation` for the draft's ID. No event in `unknown`, `resolving` or `reused` calls `createEntry`, makes an ID or changes a field. Replayed on `node:sqlite` with the fault driver: `COMMIT` failing after it runs gives `unknown`; a second `createEntry` whose `BEGIN` fails gives `not-committed` / `storage-error`; `resolveOperation` gives `committed`; one row. A late `unknown` after leaving shows its banner; "Mở lại" / "Open it" opens the locked form, whose only action is "Try again", which resolves (review change 6).

### A resolve that finds another command's entry (answer a)

`resolveOperation` answers by the operation ID only. When it answers `committed` with an entry whose amount, kind, category, date or note differs from the stored command, the entry was stored by another command with the same ID (only possible with a repeated ID). The draft ends with the earlier-version notice, never with "Đã lưu.", and the Ledger shows the month and kind of the stored entry. What the person typed was not stored. The notice of the proposal, "Một bản trước của giao dịch này đã được lưu." / "An earlier version of this entry was saved.", does not say that, so the notice for `operation-reused` and for this row gets a second sentence, draft copy added after the approval (lead default; `proposal.md` stays as approved):

| Key | Vietnamese | English |
|---|---|---|
| Earlier version, second sentence | Giao dịch bạn vừa nhập chưa được lưu. Hãy xem Sổ và nhập lại nếu cần. | The entry you just typed was not saved. Look at the Ledger and enter it again if you need it. |

A resolve `committed` without an entry (`deleted`, `stored-value-problem`) cannot be compared and keeps its row of the table.

### Outcome slot (M3)

On `committed` the store ends the draft and writes the outcome slot. A mounted shell reads it on mount and on each store change, applies it (month, kind, "Đã lưu.", `refresh` + 1) and clears it with `takeOutcome(operationId)`. The store keeps no reference to a component. A result that arrives between an unmount and a mount waits in the slot.

## Data flow: save

1. Save: the rules check the fields; the store reads `getState()` and `readToday()`; it builds `{ operationId, kind, amount, categoryCode, localDate: today, description }`, keeps it, sets the guard and calls `createEntry`, all before the first await.
2. After 2 s "Still saving…"; after 15 s the advice.
3. The result moves the phase by the table, only if its operation ID is the draft's.
4. On `committed` the shell takes the outcome: `ledgerMonth` is `null` when the entry's month is local today's, else that month with "Về tháng hiện tại" (a retry after a month end); kind; "Đã lưu."; `refresh` + 1.

## When "Đã lưu." goes away (review change 1)

The shell's notice "Đã lưu." / "Saved." has no timer. The shell clears it when the person opens Add, when a banner for another save shows ("Đang lưu một giao dịch…", "Chưa chắc giao dịch đã được lưu." or "Giao dịch chưa được lưu."), and when the shown month changes (the person presses "Về tháng hiện tại", or local today moves to another month while `ledgerMonth` is `null`). A new committed save replaces it with its own notice. So an old "Saved." never stands above a later save that is running, uncertain or failed.

## The date of an open form (should-fix 3)

The form shows local today from `useLocalToday` as text until the person edits any field; from then the shown date stays as it was at the first edit. The command takes `readToday()` at the press of Save; when that differs from the shown date, the shown date changes to it before the call. A retry sends the stored command with its stored date.

## The Ledger meanwhile

| Situation | The person sees |
|---|---|
| Save running, Ledger mounted before it | Its last snapshot, with "Đang lưu một giao dịch…" above it |
| Committed, refresh held | The old snapshot with "Đã lưu."; after 15 s the stall line of ledger-refresh-and-kit |
| Committed, refresh done | The new total and row with "Đã lưu." |
| Whole-App remount during a held save | "Đang đọc tháng…" with the banner; after 15 s both advices |

## Existing tests with the shell (review change 4)

Run in scratch copies outside the repository, Node 24.24.0, one Jest worker, with `src/app/App.tsx` replaced by a stand-in shell: a `tablist` of two `tab` pressables ("Sổ" / "Ledger", "Ghi" / "Add" named "Ghi giao dịch" / "Record an entry"), the `LedgerScreen` kept mounted in a view with `display: 'none'` and `importantForAccessibility="no-hide-descendants"` while Add shows, a placeholder Add pane in a `KeyboardAvoidingView` with a `ScrollView` (`keyboardShouldPersistTaps="handled"`), a `BackHandler` listener and keyboard listeners that hide the bar.

- On the base of this branch (`e3f1d16`): every suite under `src/app`, `src/features`, `src/shared` and `src/testing` passed unchanged, 40 suites and 143 tests.
- On the code of ledger-refresh-and-kit (`b4deff0`, all but one kit task), with the shell passing `refresh` to `LedgerScreen`: the type check passed, and the whole suite ran with 82 suites and 271 tests. Every suite passed, `App.today.test.tsx` and the other new tests of that change included, except the first case of `LedgerScreen.month.test.tsx`, which hit its 5 s limit while the machine's load average was about 10; that file does not render the App. Run alone twice right after, it passed both times, the first case in about 0.5 s. This is the known load limit of that file (critique should-fix 8), not the shell; no limit is raised.

No existing test needs a change, so the criterion `existing-tests-unchanged` lists no exception. It is evaluated on the head after PR 11 and ledger-refresh-and-kit have merged into main and this branch has merged main; the kit task of ledger-refresh-and-kit that was not yet written was not covered.

## Model check of the table (scratch, not in the repository)

A small store written from the table (the store's phases and events; no timers and no notice, so review change 1 is not covered) was driven by random event orders (open, edit, Save, two Saves in one turn, Try again, leave, keep, Discard, unmount and mount of the shell, release of a held call) over the real opener and repository on `node:sqlite`, with faults: `COMMIT` failing after and before it runs, `BEGIN` failing, a broken connection with reopens that fail, failing reads, a rejected promise, a definite refusal, a throwing ID source, a repeated operation ID, and held `createEntry`, `resolveOperation` and `retry()` calls. Seed 20261231, 1000 runs of 60 events in each of two variants (a failed reopen after leaving goes back to `retryable`, as the table first read, or to `notSaved`; the runs did not reach that cell, so both gave the same results), then a drain with the faults removed and up to eight presses of Add and "Try again".

- No run gave two rows for one draft, a row for a discarded or unchanged draft, a stored row under a draft that was editable again, a `createEntry` after an unresolved `unknown`, a locked phase with no way out, or a committed result that the shell did not take exactly once.
- 2 runs failed one rule, both only with an injected repeated operation ID: a draft that got the ID of an earlier saved entry and then `unknown` was resolved `committed` with the earlier entry and ended with "Đã lưu." for an amount that was never stored. A version 4 UUID does not repeat in practice; see Open points.
- Found by reading the table while writing the store, and changed above: the cell "refused" for an edit in a locked phase read like the phase `refused` (now "ignored"); the phase after an edit in `refused` or `retryable` was not named (now `editing`); when the renewed ID is made was open (now the first edit or Save); a storage or device error, a resolve `not-committed` and a failed reopen after leaving had no `notSaved` row, so the banner would drop without a word (now `notSaved` as `retryable`; the spec already said so for the first).

### Answered by the lead

1. A resolve `committed` whose entry differs from the stored command ends with the earlier-version notice (answer a, the row above and "A resolve that finds another command's entry").
2. In `idError`, leaving a typed draft asks and Discard ends the draft; nothing is in flight (answer b).

### Second run, with answers a and b

The scratch store took answers a and b, and the same checker ran again: seed 20261231, 1000 runs of 60 events in each variant. With the table as written here, no run broke a rule. With a failed reopen after leaving going back to `retryable` (the first reading of the table), 4 runs left a `retryable` draft behind the Ledger with no banner; the `notSaved` row closes that. Three directed runs on the real opener forced the cells the random runs reach rarely or not at all, and pass: a reopen held while the person taps, edits, leaves and discards, then failing after leaving, gives `notSaved` as `retryable` with one `createEntry` and one `retry()`, and "Mở lại" then "Try again" stores one row of 45,000; a repeated ID for 54,000 whose `createEntry` promise rejects resolves to the stored 45,000 and ends with the earlier-version notice (with answer a removed, the same run ends with "Đã lưu."); a draft in `idError` asks on leave and Discard ends it with no write. One case stays: a repeated ID with exactly the same values gives `committed` with `replayed: true`, so "Đã lưu." shows although the second, identical entry was not stored. The stored entry equals what was typed, and the ID would have to repeat; it is left as is.

## Measurement of the device criteria (review change 5)

Each device step names what is measured and what a line or delay that the platform causes does to the result:

| Claim | What is measured | Platform effects |
|---|---|---|
| No `FATAL EXCEPTION`, ANR, `ReactNativeJS` error or SQLite error | The logcat file streamed from before the first launch, filtered by the app's uid | Lines of other uids do not count. A SQLite line of priority E that reports a recovery notice (code 283 or 284, a journal or WAL recovered after a kill) is recorded, not failed. Every other E line of the uid is recorded with a judgement |
| The Ledger is hidden while Add shows | A `uiautomator dump` taken with Add shown | Checked: the month title, "Đã chi", "Đã thu", the total and the row texts are absent. The tab labels "Sổ" and "Ghi" are expected |
| No reading message after a save | The screenshots taken after each save | Only what a screenshot shows is claimed; a message shorter than the gap between screenshots is not |
| One tap on Lưu saves with the keyboard open | `dumpsys input_method` shows `mInputShown=true` before the tap; the row count after it | An emulator with a hardware keyboard hides the soft keyboard: `show_ime_with_hard_keyboard` is set to 1 first; if the keyboard still does not show, the step is recorded as not run, and the criterion fails |
| A kill leaves the entry once or not at all | The row count read before and after each run, a different amount per delay | A run whose kill lands after `COMMIT` proves nothing about a kill before it; it is recorded. The proof for both sides is the storage suite's kill tests (`src/data/kill.node.test.ts`) |
| A typed draft survives a font size change | The form after the change | Whether the activity was recreated is recorded (logcat of the activity); if it was not, the step passes on the values but proves no recreation; the Jest remount tests cover the logic |
| The process ends on a swipe from recents | `pidof` before and after | If the platform keeps the process, the swipe-away copy is untrue for this build: the criterion fails and the copy must name Force stop (a new rev), which is a defect of the copy, not of the measurement |
| The clock returns after automatic time is on | `adb shell date` against the Mac's date after up to 5 minutes | A clock that does not resync is set by hand and recorded; this cleanup step is recorded, not judged |

## Edit and delete readiness

- The store takes an initial value and an optional target (`id`, `revision`) for edit; kind stays fixed for a saved entry.
- Results are handled by result, not by command, so update and delete reuse the table.
