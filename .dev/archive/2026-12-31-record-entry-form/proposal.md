# Proposal: Record an expense or an income for today

**Status**: approved

## Summary

A person taps Add, enters an expense or an income for local today, saves, and sees it on the Ledger with the right month totals and "Đã lưu." / "Saved.", also after a restart, in Vietnamese or English. Two taps on Save store one entry. In one process, a save is never stored twice and never lost without a word. If the process ends during a save, the entry is stored once or not at all, the draft is lost, and the app gives no message; the person must look at the Ledger. This change adds the two tabs, the Add form, its draft store and every save result of the storage result table. It is the second of three changes (lead default): it needs ledger-refresh-and-kit, and record-entry-date adds another day, past months and month navigation. It covers AC-01 for today without search, AC-02 for entries and AC-04 for create.

## Motivation

After record-entry-ledger the Ledger shows stored months, but nobody can record an entry. The storage layer gives `createEntry` and `resolveOperation` and binds the form to a result table (archived entry-storage `design.md`, "Interface to record-entry"). The critiques of record-entry, storage-guards, PR 11 and record-entry-form found where a form can store twice or lose an entry: leaving a running save, a retry with a failed opener (M1), a kill during a save (M2), a result that arrives when no shell listens (M3), an `unknown` without a way out (M5), and open cells of the phase table (M6). Keeping this change to local today removes the hardest of them, a past-month entry typed again in good faith after a kill (M2).

## Requirements

### Problem Statement
Nobody can record an expense or an income yet.

### Target Users
A person who records personal spending and income in VND on an Android phone, in Vietnamese or English.

### User Stories
1. As a person, I want to add today's expense or income with its amount, category and note, so that my month is recorded.
2. As a person, I want a save that fails, is uncertain or is still running to keep my draft and never store it twice, also when I leave the form, so that I lose nothing and count nothing twice.
3. As a person, I want to be asked before a typed entry is thrown away.
4. As a person, I want to see "Saved." and my new total at once, and to be told how to get out when a save does not finish.

### Success Criteria
- [ ] Two taps on Save give one `createEntry`; the opener state is read at the press (Phases and events).
- [ ] "Try again" with a failed opener locks the form before `retry()`; no edit, Discard or second tap during it stores anything (Opener state on the form; M1).
- [ ] After `unknown` only `resolveOperation` decides; a failed opener is retried first; the second `unknown` in a row gives the restart advice (After unknown; M5).
- [ ] A result that arrives between an unmount and a mount of the shell is kept until a shell takes it (One draft store per JavaScript context; M3).
- [ ] Leaving a held save and pressing Add shows the same locked form; late results are shown, also a late refusal (Leaving the form).
- [ ] "Saved." after every save; a held refresh shows the advice after 15 s (Ledger after a save).
- [ ] The shown date follows local today until a field is edited; the command takes local today at the press of Save; a retry keeps the stored command, and its month is shown (The entry form; should-fix 3).
- [ ] `operation-reused`, the four `unknown` cases and the failed opener leave exactly one row on a real opener through the whole App.
- [ ] On the emulator: the release build saves (the first release proof of the hash and the operation ID), survives kills and a swipe from recents, and follows the clock moved over a month end.

### Constraints
- Settled by the owner: VND only, at most 9,999,999,999 VND per entry, no future-dated entries, device-only storage (`docs/context.md:19`).
- Expo SDK 57 with minimum Android API 24 is the current default; the owner has not objected, but it is not a formal approval (`docs/context.md:17`).
- Recorded defaults of the coordinating agent, not owner decisions (`docs/context.md:35-42`): two tabs in M1; fixed categories, income uses `income`; a note of at most 100 characters after NFC; a saved entry's kind cannot change.
- Lead defaults, not owner decisions:
  1. Three changes in order: ledger-refresh-and-kit, record-entry-form, record-entry-date. This one records entries for local today only. Past months are allowed from record-entry-date on, not before.
  2. A draft with an unsettled save does not end when the person leaves, and Add opens it again. This replaces, for this case, the default "A draft lives only while its form is open" (`docs/context.md:41`) and two rows of the storage result table.
  3. A typed draft asks before it is discarded; an unchanged form leaves without a question.
  4. No live grouping in the amount field; the parsed amount shows below the field.
  5. Category as a radio picker (from ledger-refresh-and-kit).
  6. A small navigation state in `src/app`, without a navigation library; decided again at the start of M2.
  7. The Ledger stays mounted under Add.
  8. The advice comes after 15 s and names the action: swipe the app away from recent apps (M4).
  9. "Đã lưu." / "Saved." after every save.
  10. Every text is listed below in both languages; the Vietnamese copy is a draft for the owner.
  11. New whole-App tests have a 20 s limit from the start; no existing test's limit is raised.
  12. The form follows the prototype's title "Ghi nhanh" and back arrow.
  13. The build of this change is not given to the owner before the M1 exit check.
  14. A process that ends during a save gives no message after the restart (M2); the person must look at the Ledger.
- Binding interface: the result table of the archived entry-storage `design.md`; `SaveResult`, `ResolveResult`, `CreateEntryCommand` and `CreateRefusal` of `src/data/entryRepository.ts`.

### Open Questions
1. **Month end and the advice.** A save at 23:59 on the last day of a month, killed and restarted after midnight, is stored in the old month, which the Ledger cannot show until record-entry-date adds month navigation. Recommendation: accept for the team builds of M1 (lead default 13 keeps them from the owner); record-entry-date closes it.
2. **TalkBack on the device.** Whether the image holds TalkBack is not known; the device criterion checks the accessibility tree with `uiautomator dump` instead, and asks for a TalkBack pass only as a recorded note.

## Copy

All texts of this change, both languages. The launcher name is Sổ Kỳ in Vietnamese and Tallybook in English. Texts of the Ledger come from ledger-refresh-and-kit.

### Shell and tabs

| Key | Vietnamese | English |
|---|---|---|
| Ledger tab | Sổ | Ledger |
| Add tab, visible | Ghi | Add |
| Add tab, accessible name (prototype) | Ghi giao dịch | Record an entry |
| Saved notice | Đã lưu. | Saved. |
| Back to the current month (after a retry past a month end) | Về tháng hiện tại | Back to the current month |
| Banner, saving | Đang lưu một giao dịch… | Still saving an entry… |
| Banner, unknown | Chưa chắc giao dịch đã được lưu. | Not sure an entry was saved. |
| Banner, not saved | Giao dịch chưa được lưu. | An entry was not saved. |
| Banner action | Mở lại | Open it |
| Banner, 15 s | Việc lưu chưa xong. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại và xem Sổ trước khi nhập lại. | This save has not finished. Swipe Tallybook away from recent apps, open it again, and look at the Ledger before you enter it again. |
| Discard question | Bỏ giao dịch đang nhập? | Discard this entry? |
| Discard, keep | Tiếp tục nhập | Keep editing |
| Discard, confirm | Bỏ | Discard |

### Form

| Key | Vietnamese | English |
|---|---|---|
| Title (prototype) | Ghi nhanh | Quick entry |
| Back arrow (prototype) | Quay lại | Back |
| Kind | Chi / Thu | Expense / Income |
| Amount label | Số tiền (₫) | Amount (₫) |
| Parsed amount line | 450.000 ₫ | 450,000 ₫ |
| Category label | Danh mục | Category |
| Date label and value | Ngày: Hôm nay, 21 tháng 5 | Date: Today, May 21 |
| Note label | Ghi chú | Note |
| Note placeholder (prototype) | Không bắt buộc | Optional |
| Save (prototype) | Lưu | Save |
| Try again | Thử lại | Try again |
| Still saving (2 s) | Vẫn đang lưu… | Still saving… |
| Stall advice (15 s) | Việc lưu chưa xong. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại và xem Sổ trước khi nhập lại. Bản nháp này sẽ mất. | This save has not finished. Swipe Tallybook away from recent apps, open it again, and look at the Ledger before you enter it again. This draft will be lost. |
| ID source failed | Không tạo được giao dịch mới. | Could not start a new entry. |

### Field and refusal messages

| Reason | Vietnamese | English |
|---|---|---|
| `empty` | Hãy nhập số tiền. | Enter an amount. |
| `sign` | Không nhập dấu trước số tiền. | Do not type a sign before the amount. |
| `exponent` | Không dùng dạng số mũ như 1e5. | Do not use a power form such as 1e5. |
| `fraction` | Số tiền không có phần lẻ dưới một đồng. | The amount cannot have a part below one đồng. |
| `malformed` (prototype) | Chỉ nhập số tiền bằng đồng. | Enter the amount in đồng, with digits only. |
| `zero` | Số tiền phải lớn hơn 0. | The amount must be more than 0. |
| `too-large` (prototype) | Tối đa 9.999.999.999 ₫. Hãy kiểm tra lại số tiền. | At most 9,999,999,999 ₫. Check the amount. |
| `future` | Ngày này chưa tới. Hãy lưu lại để dùng ngày hôm nay. | This date has not come yet. Save again to use today. |
| `too-long` | Ghi chú tối đa 100 ký tự. | A note holds at most 100 characters. |
| `lone-surrogate` | Ghi chú có ký tự không lưu được. Hãy xoá ký tự đó rồi lưu lại. | The note has a character that cannot be saved. Delete it and save again. |
| `overflow` | Tổng của tháng này sẽ quá lớn, nên không lưu được giao dịch này. | This month's total would be too large, so this entry cannot be saved. |
| `stored-value-problem` | Sổ có giao dịch có dữ liệu không đọc được, nên không lưu được. Mã giao dịch: | The ledger holds entries whose data cannot be read, so this entry cannot be saved. Entry IDs: |
| `not-safe-integer`, `negative`, `malformed` date, `invalid-date`, `unknown-kind`, `unknown-category`, `category-kind-mismatch` | Giao dịch này có dữ liệu không lưu được. | This entry has data that cannot be saved. |
| `operation-reused`, resolved committed | Một bản trước của giao dịch này đã được lưu. | An earlier version of this entry was saved. |
| `storage-error`, `device-error`, first | Chưa lưu được. Bản nháp vẫn còn. | Not saved. Your entry is still here. |
| `storage-error`, `device-error`, second in a row | Vẫn chưa lưu được. Nếu vẫn lỗi, hãy ghi lại giao dịch này, rồi vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây và mở lại. | Still not saved. If this continues, note this entry, then swipe Tallybook away from recent apps and open it again. |
| `unknown`, first | Chưa chắc đã lưu. | Not sure it was saved. |
| `unknown`, second in a row | Vẫn chưa biết đã lưu chưa. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại và xem Sổ trước khi nhập lại. | Still not sure it was saved. Swipe Tallybook away from recent apps, open it again, and look at the Ledger before you enter it again. |

The opener states on the form use the Ledger's texts (`ledgerCopy.opening`, `failed`, `tooNew`, `closed`, `retry`).

## Scope

### In Scope
- `src/features/entry/`: `ports.ts` (`EntryPort`), `draftStore.ts` (the store and its type, M3 outcome slot), `draftPhases.ts`, `EntryForm.tsx`.
- `src/app/entryDraft.ts`: only the `globalThis` instance (should-fix 5). `src/app/navigation.ts`, `AppShell.tsx`. `src/app/ledgerStorage.ts` typed as `LedgerPort & EntryPort`, still the only storage import.
- `src/shared/i18n/entryFormCopy.ts`, shell copy.
- The form's keyboard handling: a scroll view with keyboard avoidance and `keyboardShouldPersistTaps="handled"` (should-fix 1).
- Device session: save, back, keyboard, languages, font scale, release proof, kills, swipe from recents, recreation, clock over a month end (last).
- `docs/context.md` rows, `docs/setup.md` (device steps and draft copy), `README.md`, `.dev/project.md`.

### Out of Scope
- Another day, the date dialog and its dependency, past months, "Đã lưu vào {tháng}.", month navigation and the zone steps: record-entry-date.
- Refresh, announcements, read advice, input limits, category picker, today-moves-back tests: ledger-refresh-and-kit.
- Edit, delete, search, charts, budget, recurring, category glyphs, backup.
- A promise that the Ledger's scroll position survives Add: likely (critique, `ReactScrollView`), not proven, so not claimed.

## Departures from the approved prototype

For the design review and to be told to the owner; none is an owner decision.

| Departure | Why |
|---|---|
| A category picker of radio options in place of a select (`prototype/lam-dem.html:172`) | Accessible names and 48 dp targets; lead default 5 |
| No live grouping in the amount field (`prototype/lam-dem.html:261-263`); the parsed amount shows below the field | Regrouping moves the cursor and can hide a paste; lead default 4 |
| The amount error shows on Save, and Save stays enabled; the prototype shows it while typing and disables Save | A disabled Save tells a TalkBack user nothing, and a live region that speaks on each key is noise; the error moves focus to the field instead |
| The date is text (local today) in place of a date input | Lead default 1; record-entry-date brings the dialog |
| Two tabs, text only, in place of five tabs with icons | Recorded default for M1; glyphs need `react-native-svg` |
| The tab bar hides while the keyboard is open | Save stays reachable |
| No `maxlength` on the note (prototype 38) | The rule is 100 characters after NFC, checked on Save; a cut paste would lose text |
| A discard question, banners, "Đã lưu." and the advice | Leaving and stall rules |

Followed from the prototype: the title "Ghi nhanh" with the back arrow "Quay lại", the Save label "Lưu", the Add tab's accessible name "Ghi giao dịch", and the texts "Chỉ nhập số tiền bằng đồng." and "Tối đa 9.999.999.999 ₫. Hãy kiểm tra lại số tiền.".

## Affected Areas

| Area | Impact |
|------|--------|
| `src/app/App.tsx`, new `navigation.ts`, `AppShell.tsx`, `entryDraft.ts`; `ledgerStorage.ts` | Shell, tabs, back, draft instance, write port |
| New `src/features/entry/*` | Port, store, phase table, form |
| `src/shared/i18n/entryFormCopy.ts` | Copy above |
| `docs/context.md`, `docs/setup.md`, `README.md`, `.dev/project.md` | Decisions and state |

### Tests this change replaces or extends

| Existing item | Change | Why |
|---|---|---|
| `src/app/App*.test.tsx` of record-entry-ledger | Unchanged if they pass with the shell; if a later render of the tab bar needs `findBy`, that is a new rev of this proposal, not a silent edit | New shell |
| `LedgerScreen.month.test.tsx`, "has no control but the toggle and the retry" | Unchanged: banners and the notice belong to the shell | Keeps a pinned test |

## Dependencies
- ledger-refresh-and-kit merged (refresh, stall line, category picker, input limits).
- record-entry-ledger (PR 11) on main as one squash commit.
- No new package.

### Owner-review paths and orpus risks
- Contract with `--owner-review` and `--risk money`. Owner-review path: `docs/context.md`.
- Criteria name new test files only.

## Risks

| Risk | Mitigation |
|------|------------|
| "Try again" with a failed opener lets an edit or Discard race a save (M1) | Guard and `saving` before `retry()`; back to `retryable` without a call when the opener stays down |
| A process ends during a save (M2) | Stored once or not at all; no message after the restart (lead default 14); the person looks at the Ledger; a month-end save is Open Question 1 |
| A result arrives while no shell is mounted (M3) | The store keeps the outcome until a mounted shell takes it; no component callback is stored |
| "Close the app" leaves the process alive (M4) | The advice names the swipe from recent apps; a device step checks that `pidof` changes |
| `unknown` without a way out (M5) | `retry()` first for a failed opener; restart advice from the second `unknown` |
| A second `createEntry` after `unknown` says `not-committed` while the entry is stored (replayed) | Only `resolveOperation` decides |
| The keyboard covers Save on Android 16 edge-to-edge | Keyboard-avoiding scroll view; one tap on Save while the keyboard is open saves |
| A form left open overnight keeps yesterday's date | The shown date follows local today until a field is edited; the command takes today at the press |
| The release build has never run the hash or the ID source | The first device save is that proof |
| An `adb` call reaches the owner's phone | Every call names the emulator serial; the session stops otherwise |

## Decision Rationale (WHY)

### Why today only?
**Context:** after a kill the new process cannot tell whether a past-month entry was stored, and without month navigation the person cannot look (M2, ran: April held 90,000 for one 45,000 meal).
**Decision:** lead default 1: this change takes local today at the press of Save; another day comes with month navigation in record-entry-date.
**Alternatives:** keep past months and merge navigation before any build leaves the team.
**Trade-offs:** a person cannot record yesterday's coffee until record-entry-date.

### Why an unsettled draft outlives the form?
**Context:** ending the draft on leave stored 90,000 for one 45,000 meal (record-entry critique, M1).
**Decision:** lead default 2.
**Alternatives:** block leaving while a save runs; refused, because a save may never settle.
**Trade-offs:** departs from two rows of the storage table and a recorded default; the decision log records it.

### Why keep the outcome in the store?
**Context:** Android can recreate the activity while a save is held; the shell that started the save is gone (M3).
**Decision:** the store holds `{ month, kind, notice }` as state until a mounted shell takes it; it stores no callback.
**Alternatives:** a callback of the shell; loses the result.
**Trade-offs:** one more field in the store.

### Why advise a swipe from recent apps?
**Context:** back and Home keep the process, the queue and the locked draft (M4, read in the Expo template's `MainActivity.kt`).
**Decision:** lead default 8: name the swipe from recent apps, with the launcher name of each language; prove on the device that the process ends; if it does not, name "Force stop" in Settings.
**Trade-offs:** the person must act; the advice is honest about the lost draft.
