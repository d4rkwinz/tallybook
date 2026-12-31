# Proposal: Edit and delete an entry on the screen

**Status**: draft

## Summary

A tap on a Ledger row opens the entry in the form. The person changes the amount, category, date or note and saves, or deletes the entry after a confirmation. Cancel changes nothing. An edit into another month leaves the old month's total and counts once in the new month (AC-03). A recorded date survives a zone change. Every edit and delete meets AC-04 through the commands of edit-delete-commands, and every unsettled state has a way out. This is PR 2 of the old edit-delete-entry proposal. It stands on `feat/record-entry-day` at `387163d` (PR 15, 3a, 3b) and on edit-delete-commands. It waits for those to merge and for the owner's answers listed below.

## Motivation

AC-03 and the M1 check in `docs/delivery.md` move the 45,000 VND expense to April and another category, check that May then shows 125,000 VND spent, change the zone, cancel the deletion, confirm it, and check that April no longer has it. edit-delete-commands gives storage the commands. This change gives the person the way to use them without losing an edit, getting stuck, or recording an entry twice.

## Requirements

### Problem Statement
A person cannot correct or remove an entry they have recorded.

### Target Users
A person who records personal spending and income in VND on an Android phone, in Vietnamese or English.

### User Stories
1. As a person, I want to correct the amount, category, day or note of an entry, so that my months add up.
2. As a person, I want to delete an entry recorded by mistake, after a confirmation, so that it no longer counts.
3. As a person, I want a slow, failed or unsure change to keep my work, never apply twice, and always leave me a way on, so that I can trust the totals and keep recording.

### Success Criteria
- [ ] A row tap opens the entry in the form (Edit form). Cancel writes nothing. AC-03 with F1 holds through the whole App (`ac03-whole-app`).
- [ ] The confirmation shows the stored values, also over unsaved changes. Back on it does what Hủy does (`delete-confirm`).
- [ ] A double tap, Thử lại after a failure, Thử lại after `unknown`, and a remount each give one result. A failed edit keeps its draft (`edit-results`).
- [ ] After `stale` or `gone` the Ledger reads again, and the person can open the entry again and save (`edit-results`).
- [ ] The date on the screen at each press is the date sent and stored (`edit-date-shown-is-stored`), and a zone change keeps it (`zone-keeps-date`, three zones).
- [ ] Two drafts at once follow the rules of design.md section 2 (`two-drafts`). Every phase that an edit draft can reach shows a way out (`ways-out`).
- [ ] The phase table has an expectation for every event in every reachable phase, with an update and with a delete stored (`edit-phase-table`).
- [ ] Every text a person sees in an edit or a delete is shown where the design says (`edit-visible-texts`, `copy-parity`).
- [ ] One device session covers the AC-03 flow in both languages, a zone change, two quick taps on "Xóa giao dịch", and TalkBack (`device-edit-delete`).

### Constraints
- Settled by the owner (`docs/context.md`): VND only, at most 9,999,999,999 VND, no future-dated entries, device-only storage. The date on the screen is the date stored ("Ngày đang hiện trên form, đồng ý đổi hai tiêu chí"). The app's own calendar (3b).
- Provisional default set by the coordinating agent: the kind of a saved entry cannot change.
- Given as fixed by the coordinating agent in its brief of 2026-12-31, not an owner decision: an entry whose date became future through a zone change can still have its amount corrected.
- **Decided by the coordinating agent on 2026-12-31, within what the owner had approved; its decision, not the owner's:** questions 2, 4, 6, 7, 8 and 10 of the first draft, as recommended there. Question 7 was agreed for the first-draft texts. S5 of the critique changes those texts (Copy, marked "S5"), so the new texts go back to the coordinating agent.
- **Decided by the coordinating agent, a condition of this change, not an owner decision:** every unsettled state of an edit or a delete has a way out, which is Thử lại, dropping the change when it is certain that nothing was written, or the approved advice to open the app again. A failed edit never blocks recording a new entry without such a way out. From a definitely not committed edit (`notSaved`, `retryable`, `refused`), the person can drop the change and then use Ghi.
- The phase table is pinned: `PHASES` (11), `TABLE_EVENTS` and `REASON_MESSAGES` (17) stay (`draftPhases.test.ts:491`, `:513`, `:782`). No existing test changes.
- Lead defaults: new whole-App tests use the project's 30 s Jest limit. Every new text is listed in both languages. The Vietnamese copy is a draft for the owner.

### Open Questions
The questions for the owner are listed below. The rules that depend on them are marked "waits for the owner" in the spec and the design.

## Copy

Texts marked "prototype" are in `prototype/lam-dem.html:170-177`. The others are drafts. "S5" marks the texts that replace or add to those of question 7 after the critique.

| Key | Vietnamese | English | Source |
| --- | --- | --- | --- |
| editTitle | Giao dịch | Entry | prototype |
| deleteEntry | Xóa giao dịch | Delete entry | prototype (button and confirmation title) |
| deleteConfirm | Xóa | Delete | prototype |
| deleteCancel | Hủy | Cancel | prototype |
| entryGone | Giao dịch đã bị xóa. | This entry was deleted. | prototype |
| entryChanged | Giao dịch này vừa thay đổi. Hãy quay lại Sổ và mở lại. | This entry has just changed. Go back to the Ledger and open it again. | draft (question 5, owner) |
| deleted | Đã xóa. | Deleted. | draft (question 2, coordinating agent) |
| discardChanges | Bỏ các thay đổi? | Discard your changes? | draft (question 3, owner) |
| discardChangesKeep | Tiếp tục sửa | Keep editing | draft (question 3, owner) |
| stillDeleting | Vẫn đang xóa… | Still deleting… | draft (question 7) |
| notDeleted | Chưa xóa được. | Not deleted. | draft (question 7) |
| notDeletedAgain | Vẫn chưa xóa được. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại và xem Sổ. | Still not deleted. Swipe Tallybook away from recent apps, open it again, and look at the Ledger. | draft (question 7) |
| unknownDelete | Chưa chắc đã xóa. | Not sure it was deleted. | draft (question 7) |
| unknownDeleteAgain | Vẫn chưa biết đã xóa chưa. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại và xem Sổ. | Still not sure it was deleted. Swipe Tallybook away from recent apps, open it again, and look at the Ledger. | draft (question 7) |
| bannerDeleting | Đang xóa một giao dịch… | Still deleting an entry… | draft (question 7) |
| bannerUnknownDelete | Chưa chắc giao dịch đã được xóa. | Not sure an entry was deleted. | draft (question 7) |
| bannerNotDeleted | Giao dịch chưa được xóa. | An entry was not deleted. | draft (question 7) |
| deleteStallAdvice | Việc xóa chưa xong. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại và xem Sổ. | This delete has not finished. Swipe Tallybook away from recent apps, open it again, and look at the Ledger. | S5: the form's 15 s advice and the banner's advice of a delete |
| editStallAdvice | Việc lưu chưa xong. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại và xem Sổ. Thay đổi sẽ mất nếu chưa được lưu. | This save has not finished. Swipe Tallybook away from recent apps, open it again, and look at the Ledger. Your change is lost if it was not saved. | S5: the form's 15 s advice of an edit |
| editBannerAdvice | Việc lưu chưa xong. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại và xem Sổ. | This save has not finished. Swipe Tallybook away from recent apps, open it again, and look at the Ledger. | S5: the banner's advice of an edit |
| editUnknownAgain | Vẫn chưa biết đã lưu chưa. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại và xem Sổ. | Still not sure it was saved. Swipe Tallybook away from recent apps, open it again, and look at the Ledger. | S5: the second unknown of an edit |
| editNotSavedAgain | Vẫn chưa lưu được. Nếu vẫn lỗi, hãy ghi nhớ thay đổi này, rồi vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây và mở lại. | Still not saved. If this continues, note your change, then swipe Tallybook away from recent apps and open it again. | S5: the second failure of an edit |
| editIdError | Không bắt đầu sửa được giao dịch này. | Could not start editing this entry. | S5: no operation ID for an edit |
| deleteIdError | Không bắt đầu xóa được giao dịch này. | Could not start deleting this entry. | S5: no operation ID for a delete |
| adviceEditMonth | …rồi mở lại và xem {month} trong Sổ. | …open it again, and look at {month} in the Ledger. | the month variant of the four advices above (question 8): the month of the stored command, or of the stored entry for a delete, when it is not the current month |

An edit reuses the accepted texts "Lưu", "Vẫn đang lưu…", "Chưa lưu được. Bản nháp vẫn còn.", "Chưa chắc đã lưu.", "Thử lại", "Đã lưu.", the save banners with "Mở lại", "Bỏ" and every field message.

## Scope

### In Scope
- The phase table extension and the second store (design.md section 3). The edit form, the confirmation, the row press. The shell: edit pane, banners for both drafts, notices, the read on `unknown`, `stale` and `gone`, the rules for two drafts, the ways out.
- The copy above. Whole-App tests. `docs/context.md`, `docs/setup.md`, `README.md`, `.dev/project.md`. One device session.

### Out of Scope
- Storage (edit-delete-commands). Changing the kind. Search. Budget and M3.
- An entry that cannot be read (question 13): it leaves this change and becomes a change of its own if the owner wants it.
- Moving focus after an edit: nothing needs it, so it is dropped (critique, point 8).

## Departures from the approved prototype

- The 3b calendar replaces the prototype's month-bound date input (owner decision of 2026-12-31).
- An empty note stays empty (provisional default).
- "Đã lưu." after an edit (as for Add, owner agreed) and "Đã xóa." after a delete (question 2, decided by the coordinating agent).
- The draft texts of Copy and the rules behind questions 1 to 12 and Q-A to Q-D.

## Questions for the owner

Marks: **[money/day]**, **[loss]**, **[dup]**.

Answered by the coordinating agent on 2026-12-31 (its decision, not the owner's): **2** ("Đã xóa." on the month, focus there), **4** (Lưu with no change writes nothing), **6** ("Giao dịch đã bị xóa." on a second delete), **7** (delete texts; the S5 texts above go back to it), **8** (advice ends "…xem Sổ."), **10** (read on unsure). Left this change: **13**.

Open, with the owner:
1. After an edit is saved, the Ledger moves to the month and kind where the entry now is, with "Đã lưu." (and "Về tháng hiện tại" when it is past). → Yes. **[money/day]**
3. Leaving a changed edit form asks "Bỏ các thay đổi?" with "Tiếp tục sửa" and "Bỏ"; an unchanged form leaves without asking. → Yes. **[loss]**
5. If the entry changed after the form opened, nothing is saved, the fields lock, the form says "Giao dịch này vừa thay đổi. Hãy quay lại Sổ và mở lại.", and the Ledger reads again; the typed change is lost when the person leaves. → Yes. **[loss]**
9. While a save, an edit or a delete is unsettled, a tap on a row opens that unsettled form instead of the tapped entry. → Yes. **[dup]**
11. Known limit like L8: after a kill during an edit or a delete, nothing is said after the restart; the change is applied fully or not at all. → Accept for the first version. **[loss]**
12. An entry whose date became future after a zone change keeps that date on the edit form and on Lưu; once another day is picked, the future day cannot be chosen again. → Yes. **[money/day]**
- **Q-A [loss].** (a) An edit that failed after the person left the form: a tap on another row opens the failed edit first. (b) While an edit or a delete is unsettled, Ghi opens that form too, instead of a new entry. From a failed edit the person can press "Bỏ" and then record a new entry. → Yes to both.
- **Q-B [loss].** A delete is final: no undo, no bin; the one confirmation is the only guard. → Yes for M1.
- **Q-C [loss].** "Xóa giao dịch" on a changed form drops the typed changes, and the confirmation shows the stored amount. → Yes.
- **Q-D [money/day].** When the kept future date of question 12 lies in next month, the Ledger cannot show that month yet: after Lưu it stays on the current month with "Đã lưu." and without the row. → Accept as a known limit of the first version.

### Lead defaults (not owner decisions)
- D1. A second draft store instance (`src/app/entryEditDraft.ts`) on `globalThis`, so a remount finds it.
- D2. The edit form lives under the Ledger tab.
- D3. "Xóa giao dịch" can be pressed in `editing`, `refused` and `retryable` (behind Q-C).
- D4. Rows keep their accessible name and get the button role, with no hint. After a delete, focus goes to "Đã xóa." with `AccessibilityInfo.sendAccessibilityEvent(node, 'focus')`, the call `EntryForm.tsx:184` uses.
- D5. An entry moved to another day keeps its `seq`, so it sorts by creation among that day's entries (AC-01).

## Affected Areas

| Area | Files |
| --- | --- |
| Entry | `src/features/entry/ports.ts`, `draftPhases.ts`, `draftStore.ts`, `EntryForm.tsx`, new `DeleteConfirm.tsx` |
| Ledger | `src/features/ledger/ports.ts` (`revision`), `LedgerScreen.tsx` (`onRowPress`), `testing/fakePort.tsx` |
| Shell | `src/app/AppShell.tsx`, `navigation.ts`, `App.tsx`, `ledgerStorage.ts`, new `entryEditDraft.ts` |
| Copy | new `src/shared/i18n/entryEditCopy.ts` |
| Docs | `docs/context.md`, `docs/setup.md`, `README.md`, `.dev/project.md` |

## Dependencies
- PR 15, 3a and 3b merged (`feat/record-entry-day` at `387163d` today). edit-delete-commands merged. The owner's answers to 1, 3, 5, 9, 11, 12 and Q-A to Q-D. One device session.
- Not in parallel with budget screens: both change `AppShell.tsx`, `navigation.ts` and `LedgerScreen.tsx`. A budget storage-only change can run beside it.

## Risks

| Risk | Mitigation |
| --- | --- |
| A failed edit is lost behind a second draft | Rules of design.md section 2, criterion `two-drafts` |
| A person is stuck with a failed edit and cannot record | Ways out, criterion `ways-out` |
| `stale` turns into a circle | Read again on `stale` and `gone`, fields locked, criterion `edit-results` |
| The edit branch of the table drifts from Add | Every event in every reachable phase with an update and a delete stored, criterion `edit-phase-table` |
| The date shown and the date stored differ | `edit-date-shown-is-stored`, `zone-keeps-date` |
| A delete removes what the person did not see | The confirmation shows stored values, criterion `delete-confirm` |

## Decision Rationale (WHY)

### Why one phase table for both?
The table already holds every rule of AC-04. A second copy would drift; the criterion `edit-phase-table` makes the shared one carry both.

### Why the Ghi rule (Q-A)?
It means one unsettled change at a time wherever the person goes. It closes most of the two-draft cases in one sentence. The remaining case, an Add draft in `notSaved` beside an edit, keeps three small rules (design.md section 2).
