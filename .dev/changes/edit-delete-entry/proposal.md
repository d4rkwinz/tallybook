# Proposal: Edit and delete an entry

**Status**: draft

## Summary

A tap on a Ledger row opens the entry in the form. The person changes the amount, category, date or note and saves, or deletes the entry after a confirmation. Cancel changes nothing. An edit into another month takes the entry out of the old month's total and counts it once in the new month (AC-03). A change of the device's zone never changes a recorded date. Both commands meet AC-04: one intent gives one durable result under a double tap, a retry after an unknown commit, a process kill, or a fault in `BEGIN`, `UPDATE`/`DELETE`, the receipt or `COMMIT`. Totals are never half changed, and a failed save keeps the draft. This is the last money change of M1. It stands on `feat/record-entry-day` at `387163d` (PR 15 with the form, 3a with the month buttons, 3b with the calendar). It ships as two pull requests: the commands first, then the screens.

## Motivation

`docs/delivery.md` (M1) asks to move the 45,000 VND expense to April and another category, check that May then shows 125,000 VND spent, change the zone, cancel the deletion, then confirm it and check that April no longer has it. Today an entry cannot be changed. A wrong entry stays wrong, or the person adds a second, correcting entry, and the month total then counts it twice. The M1 breakdown critique (M4) names update and delete commands with an expected revision, a receipt written with the change, one transaction, and both months read again as missing work. The PR 15 merge critique ("Notes for the next changes") found that a retry after `unknown` compares the entry as it is now with the first command. If the entry was changed or deleted in between, the app gives a false answer. This change closes that gap for create, update and delete.

## Requirements

### Problem Statement
A person cannot correct or remove an entry they have recorded.

### Target Users
A person who records personal spending and income in VND on an Android phone, in Vietnamese or English.

### User Stories
1. As a person, I want to correct the amount, category, day or note of an entry, so that my months add up.
2. As a person, I want to delete an entry I recorded by mistake, after a confirmation, so that it no longer counts.
3. As a person, I want a slow, failed or unsure change to keep my work and never apply twice, so that I can trust the totals.

### Success Criteria
- [ ] A tap on a Ledger row opens that entry in the form, with its amount, category, date and note. Its kind cannot change. "Hủy", back and the Ledger tab leave without a write (Edit form).
- [ ] The F1 fixture: after the 45,000 Food expense of 2027-05-19 is moved to 2027-04-30 and Shopping, May shows 125,000 spent and April 45,000 under Shopping. The entry is stored once, with revision 2 and its first `seq` (ledger-storage: Update; AC-03).
- [ ] Delete asks first. "Hủy" keeps the entry. "Xóa" removes it, and its month total drops by its amount (Delete with confirmation; AC-03).
- [ ] Each command is one transaction with one receipt. A fault in `BEGIN`, `UPDATE`/`DELETE`, the receipt insert or `COMMIT`, and a kill before or after `COMMIT`, leave either the old row and no receipt or the new state and one receipt, never anything between (ledger-storage: Update, Delete; AC-04).
- [ ] A double tap, Thử lại after `unknown`, and a remount all give one result. A failed edit keeps the draft (Results of an edit or a delete; AC-04).
- [ ] A retry after `unknown` decides "Đã lưu." or "Đã xóa." from the receipt's digest, not from the entry as it is now. This holds for create, update and delete (ledger-storage: Resolve against the command; PR 15 merge critique).
- [ ] While any save, edit or delete is unsettled, a tap on a row opens that unsettled form, so no second change can start on top of it (Held operation).
- [ ] When a save, edit or delete becomes unknown, the Ledger reads its month again (ledger-screen: Read again on an unknown result).
- [ ] A recorded date survives a zone change: an entry dated 2027-05-21 and edited west of UTC, where local today is 2027-05-20, keeps 2027-05-21 when only its amount changes (Edit form; fixed already in docs/context.md).
- [ ] Rows are buttons with the row's existing accessible name. After a delete, accessibility focus moves to "Đã xóa." (Accessibility).
- [ ] One device session covers the AC-03 flow with F1 in both languages, a zone change, and TalkBack on a row and after a delete (tasks 3.6).

### Constraints
- Settled by the owner (`docs/context.md`): VND only, at most 9,999,999,999 VND per entry, no future-dated entries, device-only storage.
- Fixed already (`docs/context.md`, the coordinating agent's task brief; not reopened): the kind of a saved entry cannot change (provisional default of 2026-12-30). An entry whose date became a future day through a zone change can still have its amount corrected: the future check applies only when the date is changed. Receipts (`mutation`) are read before any check. Every write goes through the one queue and runner. The owner's rule "the date on the screen is the date stored" ("Ngày đang hiện trên form, đồng ý đổi hai tiêu chí"). The calendar of 3b: every past day, no future day (owner decision of 2026-12-31).
- The phase table in `src/features/entry/draftPhases.ts` is pinned by tests. `PHASES` has 11 entries, the keys of `TABLE_EVENTS` are fixed, and `REASON_MESSAGES` has 17 keys (`draftPhases.test.ts:491`, `:513`, `:782`). No existing test changes. A sketch of the type changes passes `tsc` and the 182 tests of `src/features`, `src/shared` and `src/app/AppShell*` unedited (design.md, Proofs).
- No migration: `entry.revision` and the `mutation` table of migration 1 carry both commands (design.md, Schema).
- Lead defaults: a new whole-App test uses the project's 30 s Jest limit. Every new text is listed in both languages below. The Vietnamese copy is a draft for the owner.

### Open Questions
The owner questions are listed under "Owner questions". They are not decided here. The lead defaults are listed apart.

## Copy

Every text this change adds, in Vietnamese and English. Texts marked "prototype" appear in `prototype/lam-dem.html:170-177`. The others are draft copy for the owner.

| Key | Vietnamese | English | Source |
| --- | --- | --- | --- |
| editTitle | Giao dịch | Entry | prototype |
| deleteEntry | Xóa giao dịch | Delete entry | prototype (button and confirmation title) |
| deleteConfirm | Xóa | Delete | prototype |
| deleteCancel | Hủy | Cancel | prototype |
| entryGone | Giao dịch đã bị xóa. | This entry was deleted. | prototype |
| entryChanged | Giao dịch này vừa thay đổi. Hãy quay lại Sổ và mở lại. | This entry has just changed. Go back to the Ledger and open it again. | draft |
| deleted | Đã xóa. | Deleted. | draft |
| discardChanges | Bỏ các thay đổi? | Discard your changes? | draft |
| discardChangesKeep | Tiếp tục sửa | Keep editing | draft |
| stillDeleting | Vẫn đang xóa… | Still deleting… | draft |
| notDeleted | Chưa xóa được. | Not deleted. | draft |
| notDeletedAgain | Vẫn chưa xóa được. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại và xem Sổ. | Still not deleted. Swipe Tallybook away from recent apps, open it again, and look at the Ledger. | draft |
| unknownDelete | Chưa chắc đã xóa. | Not sure it was deleted. | draft |
| unknownDeleteAgain | Vẫn chưa biết đã xóa chưa. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại và xem Sổ. | Still not sure it was deleted. Swipe Tallybook away from recent apps, open it again, and look at the Ledger. | draft |
| bannerDeleting | Đang xóa một giao dịch… | Still deleting an entry… | draft |
| bannerUnknownDelete | Chưa chắc giao dịch đã được xóa. | Not sure an entry was deleted. | draft |
| bannerNotDeleted | Giao dịch chưa được xóa. | An entry was not deleted. | draft |
| adviceEditEnd | rồi mở lại và xem Sổ. / rồi mở lại và xem {month} trong Sổ. | open it again, and look at the Ledger. / open it again, and look at {month} in the Ledger. | draft: replaces "…trước khi nhập lại." in the advice of an edit or a delete (owner question 8) |

An edit reuses the accepted save texts as they are: "Lưu", "Vẫn đang lưu…", "Chưa lưu được. Bản nháp vẫn còn.", "Chưa chắc đã lưu.", "Thử lại", "Đã lưu.", the three save banners with "Mở lại", and every field message. The edit form's date line uses `formatEntryDate` of 3b.

## Scope

### In Scope
- PR 1, `edit-delete-commands`: `updateEntry` and `deleteEntry` in `src/data/entryRepository.ts`, their digests in `commandDigest.ts`, and resolve against a command for all three command types. Storage suite cases, fault and kill tests, and device suite case names.
- PR 2, `edit-delete-screens`: the Ledger row as a control, the edit form and the delete confirmation in `src/features/entry`, the phase table extension named in design.md, a second draft store instance, the shell's edit pane, notices, banners and the read on `unknown`, the copy above, whole-App tests, and the docs.

### Out of Scope
- Repairing or deleting an entry whose stored data cannot be read (owner question 13).
- Changing an entry's kind. Search. Budget, recurring and M3 links (AC-09, AC-10).
- iOS. API 24 (checked at the M1 exit, lead default 10 of 3b).

## Departures from the approved prototype

- The prototype's date input is limited to the current month. Here the edit form uses the 3b calendar (owner decision of 2026-12-31).
- The prototype writes the category name into an empty note. Here an empty note stays empty (provisional default of 2026-12-30).
- After a save the prototype returns to the Ledger with no notice. Here "Đã lưu." shows (owner agreed for Add, lead default 9 of PR 15), and after a delete "Đã xóa." shows (owner question 2).
- The texts marked "draft" in Copy, and owner questions 1 to 12.

## Owner questions

Each item is visible, and is neither in the prototype nor answered in `docs/context.md`. The recommendation comes after the arrow. Marks: **[money/day]** how money or a day is counted, **[loss]** data loss, **[dup]** duplicates.

1. After an edit is saved, the Ledger moves to the month and the Đã chi/Đã thu tab where the entry now is, with "Đã lưu." (and "Về tháng hiện tại" when that month is in the past). → Yes, the same rule as a new entry (L2). **[money/day]**
2. After a delete, the Ledger stays on that month, the row is gone, "Đã xóa." shows in the slot above it, and TalkBack moves there. → Yes.
3. Leaving a changed edit form asks "Bỏ các thay đổi?" with "Tiếp tục sửa" and "Bỏ"; an unchanged form leaves without a question. → Yes; "Bỏ giao dịch đang nhập?" would sound like deleting the entry. **[loss]**
4. Lưu on an edit form where nothing was changed writes nothing and returns to the Ledger without "Đã lưu.". → Yes.
5. If the entry changed after the form was opened (for example the Ledger still showed old amounts), Lưu and Xóa save nothing and the form says "Giao dịch này vừa thay đổi. Hãy quay lại Sổ và mở lại."; the typed change is lost when the person leaves. → Yes; it cannot overwrite a change the person did not see. **[loss]**
6. Deleting an entry that is already gone (a second delete) ends on the Ledger with "Giao dịch đã bị xóa." instead of an error. → Yes. **[dup]**
7. The delete texts while slow, failed or unsure, on the form and in the banners, as listed in Copy ("Vẫn đang xóa…", "Chưa xóa được.", "Chưa chắc đã xóa.", "Đang xóa một giao dịch…", and the rest). → Yes. **[loss]**
8. The advice after 15 s, or after a second unsure result, of an edit or a delete ends "…rồi mở lại và xem Sổ." (or names the month the entry moves to) instead of "…trước khi nhập lại.". → Yes, because entering again is not the risk of an edit. **[dup]**
9. While a save, edit or delete is unsettled, a tap on any Ledger row opens that unsettled form, not the tapped entry. → Yes; this stops two changes from stacking and keeps the unsure-result check honest. **[dup]**
10. The Ledger reads its month again as soon as a save, edit or delete becomes unsure, so it shows what is stored while the banner says it is unsure. → Yes. **[dup]**
11. Known limit like L8: if the app is killed during an edit or a delete, it says nothing after the restart. The change is either fully applied or not applied at all, and the person must look at the Ledger. → Accept for the first version. **[loss]**
12. An entry whose date became a future day after a zone change shows that day on the edit form, and keeps it on Lưu; the calendar dims it like any future day and it cannot be chosen again once another day is picked. → Yes. **[money/day]**
13. The Ledger of a month with an entry that cannot be read shows only the error and the entry ID, so that entry cannot be opened. Should the first version offer "Xóa" next to that ID? → No, not in M1: it would delete for good an entry the person cannot see, and it costs about half a day plus a separate delete without a revision check; keep the error until a repair change. **[loss]**

### Lead defaults (not owner decisions; apart from the questions)
- D1. Two PRs, commands first (Scope). PR 1 can run in parallel with a budget change that adds its own table; PR 2 cannot run in parallel with budget screens (design.md, Size and order).
- D2. A delete removes the row (no tombstone). Its receipt stays (design.md, Schema).
- D3. An edit or a delete of an entry that changed answers `stale`, and of an entry that is gone answers `gone`. Neither writes. The form then saves nothing more, and leaving it asks nothing.
- D4. A second draft store instance for edits (`src/app/entryEditDraft.ts`), on `globalThis` like the Add draft, so a remount finds it.
- D5. The edit form lives under the Ledger tab. Ghi on an edit form first leaves it by the same rule as back.
- D6. "Xóa giao dịch" can be pressed in `editing`, `refused` and `retryable`. It drops unsaved changes and a failed save's stored command, which is definitely not committed.
- D7. Rows keep their existing accessible name and get the button role, with no hint. After an edit or a delete, focus goes to the notice.
- D8. An entry moved to another day keeps its `seq`, so it sorts among that day's entries by creation (AC-01 order).

## Affected Areas

| Area | Files | PR |
| --- | --- | --- |
| Storage | `src/data/entryRepository.ts`, `commandDigest.ts`, `testing/storageSuite.ts`, `testing/killChild.fixture.ts`, `testing/deviceSuite.ts`, `kill.node.test.ts` (new cases in new files where pinned) | 1 |
| Entry feature | `src/features/entry/ports.ts`, `draftPhases.ts`, `draftStore.ts`, `EntryForm.tsx`, new `DeleteConfirm.tsx` | 2 |
| Ledger | `src/features/ledger/ports.ts` (`revision` on `LedgerEntry`), `LedgerScreen.tsx` (`onRowPress`), `testing/fakePort.tsx` | 2 |
| Shell | `src/app/AppShell.tsx`, `navigation.ts`, `App.tsx`, new `entryEditDraft.ts`, `ledgerStorage.ts` | 2 |
| Copy | new `src/shared/i18n/entryEditCopy.ts` | 2 |
| Docs | `docs/context.md`, `docs/setup.md`, `README.md`, `.dev/project.md`, `DATA_MODEL.md` (update and delete receipts) | 2 |

## Dependencies
- `feat/record-entry-day` at `387163d` (PR 15, 3a, 3b), not merged yet. PR 1 rebases onto main once that merges. PR 2 stacks on PR 1.

## Risks

| Risk | Mitigation |
| --- | --- |
| A retry after `unknown` reads an entry changed in between and gives a false notice (PR 15 merge critique) | Resolve against the command's digest (design.md). The held-operation rule stops in-app changes in between. Criteria `resolve-digest` and `held-operation` |
| An edit into another month counts the entry twice or loses it | One `UPDATE` in one transaction, so there is no copy and delete. The month total check excludes the entry itself. Criterion `update-move-month` |
| A stale form overwrites a change it did not see | Expected revision checked inside the write. Criterion `update-stale-gone` |
| The pinned phase table breaks | New events in `EDIT_EVENTS` with their own completeness test. `PHASES`, `TABLE_EVENTS` and `REASON_MESSAGES` unchanged. Criterion `existing-tests-unchanged` |
| A zone change moves a recorded date | The form sends the stored date unless the person picks another. The future check runs only on a changed date. Criterion `zone-keeps-date` run in three TZ processes |

## Decision Rationale (WHY)

### Why one `UPDATE` and not delete-then-create for a month change?
The entry keeps its ID and `seq`, M3's settlement can point at it, and there is no state in which it exists twice or not at all.

### Why the receipt's digest for a retry after `unknown`?
The receipt is the only record of what was committed under an operation ID. The entry can change later, so comparing against it answers the wrong question.

### Why two PRs?
The commands are about one day of work and are safe alone: no screen calls them. The screens are about a day and a half. Each half can be reviewed against its own criteria.
