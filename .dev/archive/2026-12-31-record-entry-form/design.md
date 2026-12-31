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
| Save | – | check; error → refused; shown date after `readToday()` at the press → refused with the future message, shown date := today, no call; `getState()` not ready → no call; else guard → saving with the shown date | as editing, with the renewed ID | as editing | nothing (guard) | – | as editing | disabled |
| Try again | – | – | – | guard → if opener `failed`: reopening, `retry()`, then ready → saving with the stored command, else → retryable (if left: → notSaved as retryable), no call; if ready → saving with the stored command | – | guard → if opener `failed`: `retry()` first; then resolving with the draft ID; never `createEntry` (M5) | as retryable | retry the ID |
| `committed` with an entry | – | – | – | – | → none; outcome = entry's month and kind, "Đã lưu." | same, unless the next row applies | – | – |
| resolve `committed` with an entry that differs from the stored command (amount, kind, category, date or note) | – | – | – | – | – | → none; outcome = the stored entry's month and kind, the earlier-version notice, never "Đã lưu." (answer a) | – | – |
| `committed` without an entry (`deleted`, `stored-value-problem`) | – | – | – | – | → none; outcome = month of the stored command (M6) | same | – | – |
| `not-committed` rule, overflow, stored problem | – | – | – | – | → refused, message; for `future` the shown date := `readToday()` at the answer; if left: → notSaved as refused (M6) | (not produced) | – | – |
| `not-committed` storage or device error | – | – | – | – | → retryable; count + 1; if left: → notSaved as retryable | – | – | – |
| `not-committed` operation-reused | – | – | – | – | → reused, resolve with the draft ID | – | – | – |
| resolve `not-committed` | – | – | – | – | – | → retryable (renew on edit or Save); if left: → notSaved as retryable | – | – |
| `unknown`, or a rejected promise | – | – | – | – | → unknown; count + 1 | → unknown; count + 1 | – | – |
| 2 s / 15 s without a result | – | – | – | – | "Still saving…" / advice, also while `retry()` of `reopening` has not ended | same | – | – |
| Leave (back, arrow, Ledger tab) | – | unchanged: → none; typed: ask | unchanged: → none; typed: ask | ask | leave; draft stays; banner | leave; draft stays; banner | – | unchanged: → none; typed: ask (answer b) |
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

1. Save: the rules check the fields; the store reads `getState()` and `readToday()`; a shown date after today sends nothing (see the date of each phase); it builds `{ operationId, kind, amount, categoryCode, localDate: shown date, description }`, keeps it, sets the guard and calls `createEntry`, all before the first await.
2. After 2 s "Still saving…"; after 15 s the advice.
3. The result moves the phase by the table, only if its operation ID is the draft's.
4. On `committed` the shell takes the outcome: `ledgerMonth` is `null` when the entry's month is local today's, else that month with "Về tháng hiện tại" (a retry after a month end); kind; "Đã lưu."; `refresh` + 1.

## When "Đã lưu." goes away (review change 1)

The shell's notice "Đã lưu." / "Saved." has no timer. The shell clears it when the person opens Add, when a banner for another save shows ("Đang lưu một giao dịch…", "Chưa chắc giao dịch đã được lưu." or "Giao dịch chưa được lưu."), and when the shown month changes (the person presses "Về tháng hiện tại", or local today moves to another month while `ledgerMonth` is `null`). A new committed save replaces it with its own notice. So an old "Saved." never stands above a later save that is running, uncertain or failed.

## The date of an open form (should-fix 3)

The form shows local today from `useLocalToday` as text until the person edits any field; from then the shown date stays as it was at the first edit. Save sends the shown date: a form typed on 31 May and saved on 1 June stores 31 May, and the Ledger shows May with the row, "Đã lưu." and "Về tháng hiện tại". A retry sends the stored command with its stored date. This is the owner's answer of 2026-12-31 to point 10 of PR 15 ("Ngày đang hiện trên form, đồng ý đổi hai tiêu chí", contract rev 4); it replaces "the command takes `readToday()` at the press" of the approved design.

When the shown date is after local today (the clock moved back), nothing is stored: at the press, Save sends nothing; when the storage answers `not-committed` with `future` (today moved between the press and the write job, or a retry of a stored command after the clock went back), the draft is refused as for any refusal. Either way the form shows "Ngày này chưa tới. Hãy lưu lại để dùng ngày hôm nay." / "This date has not come yet. Save again to use today." and from then shows local today, read at the press or at the answer; the next Save sends it, with the draft's ID after a refusal at the press and a new ID after the storage's refusal (renew).

### The date of each phase

The date on the screen is the date of the command that is sent or stored, in every phase. "Shown" is `shownDate`, or local today while it is null.

| Phase | Date on the form | Date that the next call sends |
|---|---|---|
| none | no form | – |
| editing, untouched | local today from `useLocalToday`, following it | Save: the empty amount is refused; nothing is sent |
| editing, typed; idError | the date of the first edit (idError before any edit: local today) | Save: the shown date; after today → nothing, shown := today |
| refused | the shown date; after a `future` refusal, today at the press or at the answer | Save: the shown date, with a new ID when renew is set |
| retryable | the date of the stored command | Try again: the stored command; Save after an edit: the shown date with a new ID |
| reopening, saving | the date of the command in flight | – (locked) |
| unknown, resolving, reused | the date of the stored command | Try again resolves the ID; no `createEntry` |
| notSaved | no form; Add opens it as refused or retryable with the date above | as that phase |


## The Ledger meanwhile

| Situation | The person sees |
|---|---|
| Save running, Ledger mounted before it | Its last snapshot, with "Đang lưu một giao dịch…" above it |
| Committed, refresh held | The old snapshot with "Đã lưu."; after 15 s the stall line of ledger-refresh-and-kit |
| Committed, refresh done | The new total and row with "Đã lưu." |
| Whole-App remount during a held save | The Add tab with the locked form (the spec: an open draft shows on Add at mount); on leaving, "Đang đọc tháng…" with the banner, and after 15 s both advices |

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

## Rev 2: the tester's 17 items, proved before the proposal

The scratch store (outside the repository) took timers for a save, a resolve and a `retry()`, the field-by-field compare of answer a with the note compared after NFC, a rejected `retry()` as an opener that did not become ready, and an entry for results (`deliverSaveResult`) so that a result with another operation ID can be given to it. Store-level tests of the claims of `double-tap` (R12), `store-effects` (R7), `discard-in-flight` (R8), `resolve-compare` (R9), the rejected `retry()` (R10), `resolve-never-settles` (R11) and the ID source (R6), with the directed runs on the real opener, pass on it: 19 tests. Each money fault of `money-mutants` (R15), made with one switch in the store, fails at least one of them: (1) 16 failures, (2) 4, (3) 2, (4) 10, (5) 11, (6) 1, (7) 1, (8) 1, (9) 6, (10) 2. Moving only the guard variable after an await is not a fault, because the synchronous move to `saving` also stops a second tap; mutant 1 moves both, and the criterion says so. A compare of the amount only fails 4 tests, a compare by entry ID 2, and a raw note compare without NFC 1. A small completeness test over exported phase and event lists fails when a phase or an event is added without an expectation (R7, `phase-table-complete`).

The two command criteria were run with `/bin/sh` on probe commits built without a checkout (a bare copy of the repository as `origin`, `main` at the final code of ledger-refresh-and-kit):

| State | `existing-tests-unchanged` | `test-integrity` |
|---|---|---|
| New test files only | pass | pass |
| An existing test edited, or removed | fail | pass |
| A new test with `it.skip`, `it.only`, `test.todo`, `describe.skip`, `xit`, `fdescribe` or `it.failing` | pass | fail |
| `package.json` changed; no test file added | pass | fail |
| A name such as `it.skipper` in a new test | pass | pass |
| Main moved on with another PR's test edit; the branch not merged, merged, or with its own test edit | pass, pass, fail | pass |
| Before the merges (main without ledger-refresh-and-kit) | fail (`App.today.test.tsx` missing at the merge base) | pass |

`existing-tests-unchanged` cannot pass before PR 11 and ledger-refresh-and-kit are on main, by design: it requires `App.today.test.tsx` at the merge base. `test-integrity` reads the test files from `HEAD` with `git grep` and counts only its exit code 1 (no match) as clean, so an error or a missing file fails instead of passing.

The kit of ledger-refresh-and-kit at `77a6fc8`: with the stand-in shell, the type check passes and the whole suite ran 83 suites and 273 tests; all passed except the first case of `LedgerScreen.month.test.tsx`, which hit its 5 s limit in the full run, as at `b4deff0`, and passed when that file and `src/app` ran again (31 tests). A probe form built with the kit type-checks and renders: `LabelledInput` with its allow-list takes `ref` (focus on error), `keyboardType="numeric"`, `error`, `placeholder` and `disabled` (which sets `editable` false), and has no `maxLength`; `CategoryPicker` takes `disabled`. `KindToggle` has no `disabled` prop, so a locked form cannot report the Chi / Thu toggle as disabled or ignore its presses in the control itself (the store ignores the edit, so no money rule depends on it). Needed in ledger-refresh-and-kit before its PR: `KindToggle` `disabled`, ignoring presses and reporting disabled on each option, as `CategoryPicker` does.

## Measurement of the device criteria (review change 5)

Each device step names what is measured and what a line or delay that the platform causes does to the result:

| Claim | What is measured | Platform effects |
|---|---|---|
| No `FATAL EXCEPTION`, fatal signal, ANR, `ReactNativeJS` error or SQLite error | The logcat files (`-b main,system,crash,events`) streamed from before the first launch and again after any emulator restart; the ANR line in all the files (ActivityManager writes it under the system uid), the rest in the lines of the app's uid, shown as N or `u0_a<N minus 10000>` | The database uses `journal_mode` delete (`src/data/sqlite/connection.ts`), so a kill during a write gives the notice (539), a rollback journal recovered. A SQLite line whose code modulo 256 is 27 (notice) or 28 (warning) is recorded, not failed; any other SQLite code fails. Every other E line of the uid is recorded with a judgement |
| The Ledger is hidden while Add shows | A `uiautomator dump` taken with Add shown and the form untouched, against the Ledger dump taken just before | Absent: the month title and the two totals exactly as the Ledger dump shows them, "Đã chi", "Đã thu", and the notes cafe-sang and luong-thang (ASCII, because `adb input text` types ASCII only). Expected: the tab labels, the category names of the picker and the date line. 'could not get idle state' is repeated up to 3 times |
| No reading message after a save | The screenshots taken after each save | Only what a screenshot shows is claimed; a message shorter than the gap between screenshots is not |
| One tap on Lưu saves with the keyboard open | Any one of `mInputShown=true`, the InputMethod window visible in `dumpsys window windows`, or a screenshot with the soft keyboard (the screenshot decides); the row count after the tap | `show_ime_with_hard_keyboard` 1 first; then `hw.keyboard=no` in the AVD's `config.ini`, after a backup of that file, because the AVD is shared with another project on this Mac; the file is restored byte for byte at the end of the session |
| A kill leaves the entry once or not at all | The row count and the Đã chi total read before and after each run, a different amount per delay | A difference of 1 is a kill after `COMMIT`; 0 is 'not stored' (the kill came first, or the tap was not delivered: `input` and `am` are two processes) and nothing more is claimed. The proof for both sides is the storage suite's kill tests (`src/data/kill.node.test.ts`) |
| A typed draft survives a font size change | The form after the change | A `wm_create_activity` or `wm_relaunch_activity` line of the events buffer says whether the activity was recreated; it is recorded; the values are compared either way; the Jest remount tests cover the logic |
| The process ends on a swipe from recents | `pidof` before and after, once `dumpsys activity recents` shows the task gone (the swipe is repeated up to 3 times) | If the task is gone and the platform keeps the process, the swipe-away copy is untrue for this build: the criterion fails and the copy must name Force stop (a new rev), which is a defect of the copy, not of the measurement |
| The clock moves over a month end | Screenshots of the month and the form's date, in the year of the Mac's date, epoch computed for `persist.sys.timezone` | `cmd alarm set-time` or Settings by hand; either way counts and is recorded. The resync after automatic time is a recorded cleanup step, not judged; the session length decides nothing |

## Edit and delete readiness

- The store takes an initial value and an optional target (`id`, `revision`) for edit; kind stays fixed for a saved entry.
- Results are handled by result, not by command, so update and delete reuse the table.
