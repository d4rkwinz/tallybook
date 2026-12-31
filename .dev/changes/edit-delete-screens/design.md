# Design: edit-delete-screens

Read at `387163d` (`feat/record-entry-day`). Storage is that of edit-delete-commands.

## 1. Overview

A row tap opens the entry in a second instance of the draft store, holding the stored entry as its target. The Add form's phase table serves both drafts. Results, banners, notices and the outcome slot follow the Add flow, with the exceptions below. The critique's points M3 to M7, S5, S7, S9 and S10 are placed in the sections named after them.

## 2. Two drafts, and the ways out (M3; condition of the coordinating agent)

Names: the **Add draft** and the **edit draft**. A draft is **locked** in `reopening`, `saving`, `unknown`, `resolving` and `reused`. A draft is **held** when it is locked or in `notSaved`.

Rules. Rules 1 and 2 wait for the owner (Q-A, question 9); the others are lead defaults.

1. **Row tap** (Q-A (a), question 9): if the edit draft is in any phase but `none`, `notSaved` included, a row tap opens the edit draft's form. Otherwise, if the Add draft is locked, it opens the Add form. Otherwise it opens the tapped entry.
2. **Ghi** (Q-A (b)): if the edit draft is held, Ghi opens the edit form. Otherwise Ghi opens Add as today.
3. **Outcome while the other form is shown:** an outcome of one draft that arrives while the other draft's form is shown does not change the tab. The Ledger is read again and the notice waits there. `showOutcome` (`src/app/navigation.ts:71`) gets a variant that keeps `tab`.
4. **Both drafts left:** one banner each, the edit's first. Each "Mở lại" opens its own form, except that while the edit draft is locked the Add banner's "Mở lại" opens the edit form (rule 2 applied to the banner).
5. **Mount:** a locked draft is shown first, the edit draft before the Add draft. Otherwise the Ledger shows.
6. **Ghi on a changed edit form:** Ghi leaves the edit form by the rule of back. It asks "Bỏ các thay đổi?", and "Bỏ" ends the edit draft and opens Ghi. "Tiếp tục sửa" stays on the edit form.

The critique says that the Ghi rule removes its points 2 to 4. That is only partly true, and here is the case it does not cover. An Add draft can be in `notSaved` (left after a definite failure) when the person opens an edit, because rule 1 lets a row open while the Add draft is only held, not locked. The edit can then become locked, and Add's banner "Mở lại" would show the Add form while an edit outcome can still arrive. Rules 3 to 5 cover that case. They are small, so they stay.

**Ways out.** The criterion `ways-out` walks every phase that an edit draft can reach, and checks that the way named below is on the screen:

| Phase of the edit draft | Way out on the screen |
| --- | --- |
| `editing` | Lưu, Xóa giao dịch, back (with the question when changed) |
| `refused` | correct the field and press Lưu; back → "Bỏ" |
| `refused` with `target.lost` | back, which asks nothing and ends the draft; the Ledger has been read again |
| `retryable` | Thử lại; back → "Bỏ" (nothing was written) |
| `notSaved` | the banner's "Mở lại" or a row tap → the form in `retryable` → Thử lại or "Bỏ"; then Ghi records a new entry |
| `idError` | Thử lại (a new ID); back → "Bỏ" |
| `saving`, `reopening`, `resolving`, `reused` | wait: "Vẫn đang lưu…" / "Vẫn đang xóa…", then after 15 s the advice to open the app again (`editStallAdvice`, `deleteStallAdvice`) |
| `unknown` | Thử lại (a resolve); after the second unknown, the advice to open the app again (`editUnknownAgain`, `unknownDeleteAgain`) |

From `notSaved`, `retryable` and `refused`, Ghi first shows the edit form (rule 2 applies only to `notSaved`; in `retryable` and `refused` the form is on the screen already). "Bỏ" ends the draft, and Ghi then opens a new entry. So a failed edit never blocks recording without a way out.

## 3. The phase table and the store (M5)

What changes in `src/features/entry/draftPhases.ts`:

| Item | Change |
| --- | --- |
| `PHASES`, `TABLE_EVENTS`, `REASON_MESSAGES` | unchanged (pinned). New `EDIT_EVENTS` (`openEntry`, `delete`, `updated`, `deleted`) and `EDIT_REASON_MESSAGES` (`stale`, `gone`) |
| `DraftState` | adds `target: { entry, revision, lost: 'stale' \| 'gone' \| null } \| null` and `editCommand: TaggedEditCommand \| null`, where `TaggedEditCommand = { tag: 'update', …UpdateEntryCommand } \| { tag: 'delete', …DeleteEntryCommand }`. `command: EntryCommand \| null` stays for create, as tests pin it. There is no `deleting` field: the tag says it |
| `Call` / `InFlight` | adds `update` and `delete` |
| `save()` | with a target, builds the update command: the kind from the target, the date shown sent, the future check skipped for a date equal to the stored one, nothing changed → ended, no call |
| `tryAgain()` (its create call at `:511`) and `reopened()` (`:606`) | send `editCommand` by its tag when there is a target, else `command` as today |
| `created()` → `answered(state, call, id, result)` | one body for the three calls. `stale`/`gone` set `target.lost`. A delete answered `gone` ends with the outcome `gone` |
| `resolved()` | takes `sameCommand` when present. With a target, a resolve always passes the command, so it is always present |
| `committed()` | for a delete, the date, month and kind come from `target.entry`, so "Đã xóa." and the refresh happen |
| `edit()` | ignored while `target.lost` is set (M4) |
| `leave()` | asks when `target ? isChanged(state) : isTyped(fields)`; with `target.lost` it asks nothing |
| `Outcome.notice` | adds `deleted` and `gone` |

In `EntryForm.tsx`, `fieldDate()` (`:72`) and `advice()` (`:78`) read the date of `editCommand` for an update and of `target.entry` for a delete. Today they read `command.localDate`, which is undefined after a failed delete.

`src/features/entry/draftStore.ts`: `run()` handles `update` and `delete` through `deps.editRepository` and resolves with `resolveCommand(editCommand)`. New `openEntry(entry, revision)` and `remove()`. The Add store's resolve passes its command to `resolveOperation(operationId, command)`, so `sameCommand` decides there too. `entryMatchesCommand` stays only for fakes that give no `sameCommand`. `EntryPort` is unchanged. The edit store takes `EntryPort & { repository: EntryEditRepository }`, and `ledgerStorage()` proves that the opener fits.

`LedgerEntry` gains `revision`, and `testing/fakePort.tsx` defaults it to 1. A sketch of these types passed `tsc` except for the expected line in `EntryForm.tsx:106`, and the 182 tests of `src/features`, `src/shared` and `src/app/AppShell*` passed unedited (first draft, Node 24.24.0). The critique's own sketch, with pressable rows, the read on `unknown` and the resolve with its command, passed 127 suites with 418 tests.

## 4. `stale` and `gone` (M4)

`stale` and `gone` each bump the Ledger's refresh once. While `target.lost` is set, the fields, Lưu and Xóa giao dịch are disabled, and the message stays until the person leaves. After the read settles, the row has the new revision. Opening it again starts a new edit draft on the current values.

## 5. The confirmation (M7)

"Xóa giao dịch" opens a page in the edit pane, titled "Xóa giao dịch". It shows the stored category badge, the stored note (or the category name) and the stored amount from `target.entry`, also when the form has unsaved changes. Then "Xóa" and "Hủy". Back, through the shell's `hardwareBackPress` handler, does what Hủy does. The Ledger tab and Ghi first close it, then follow the rule of the form. Its open state lives in the form's React state, so a remount closes it and sends nothing. In a locked phase neither button acts.

## 6. What the person sees

| Situation | Form | Ledger |
| --- | --- | --- |
| Row tapped | "Giao dịch": amount, category (expense only; an income shows none), date line, note, then Lưu and Xóa giao dịch, with no kind toggle | |
| Edit saved | ends | the entry's month and kind (question 1), "Đã lưu.", read again |
| Delete committed | ends | same month, row gone, "Đã xóa.", focus there (D4) |
| Slow, 2 s | "Vẫn đang lưu…" / "Vẫn đang xóa…" | after leaving: save or delete banner with "Mở lại" |
| 15 s | `editStallAdvice` / `deleteStallAdvice`, with the month named when it is not the current one | `editBannerAdvice` / `deleteStallAdvice` |
| Failed | "Chưa lưu được. Bản nháp vẫn còn." / "Chưa xóa được.", with Thử lại; second: `editNotSavedAgain` / `notDeletedAgain` | "Giao dịch chưa được lưu." / "…xóa." |
| Unknown | "Chưa chắc đã lưu." / "Chưa chắc đã xóa.", with Thử lại; second: `editUnknownAgain` / `unknownDeleteAgain` | read again; banner |
| No ID | `editIdError` / `deleteIdError`, with Thử lại | |
| Stale / gone (edit) | message, form locked | read again |
| Gone (delete) | ends | "Giao dịch đã bị xóa." |
| Future date kept in next month | ends | the current month with "Đã lưu." and no row (Q-D) |

## 7. The date rule on the edit form (M6)

At each press of Lưu or Thử lại, the date read from the rendered date field equals the date sent and, when it commits, stored. This holds for the unchanged date, a chosen date, midnight passing with the form open (a target's date never follows today, because `chosenDate` is set at open), Thử lại after `storage-error` (the stored command's date), a stored future date (kept), and a chosen date made future, which stores nothing and shows "Ngày này chưa tới. Hãy chọn ngày khác.".

Zones: `scripts/jest-time-zones.cjs` runs only `src/platform/clock.zones.test.ts`, and the App tests replace `readToday`. So `App.editZone.test.tsx` uses the real `readToday` (`src/platform/today.ts:17`, over `localToday`) with Jest's fake system time at 2027-05-21T02:00Z. It is run by the criterion's own command in three processes, with `TZ` set to Asia/Ho_Chi_Minh, America/Los_Angeles and Pacific/Kiritimati. In Los Angeles local today is 2027-05-20, so the stored 2027-05-21 is a future date that is kept.

## 8. Accessibility (S7)

Rows: `TransactionRow` with `onPress` already has the button role, the name from `accessibleRowName` and the focus outline. After a delete, focus moves to "Đã xóa." with `AccessibilityInfo.sendAccessibilityEvent(node, 'focus')`, as `EntryForm.tsx:184` does; `setAccessibilityFocus` is deprecated in the installed React Native. Focus after an edit is dropped (critique, point 8). The confirmation's title is a header. "Xóa giao dịch" and "Xóa" use the destructive button.

## 9. Size

About 1.5 days, plus one device session. The critique advises against a further split, because AC-03 needs edit and delete together and a split would need a second device session.
