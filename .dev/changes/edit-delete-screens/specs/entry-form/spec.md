# Delta for Entry Form

The system edits and deletes a stored entry through the same phase table as Add, on the commands of edit-delete-commands. The copy in quotes is listed in proposal.md: texts marked prototype come from `prototype/lam-dem.html`, and the others are drafts. Rules that wait for the owner are marked so. The coordinating agent decided questions 2, 4, 6, 7, 8 and 10 and the ways-out condition on 2026-12-31; that is its decision, not the owner's.

## ADDED Requirements

### Requirement: Edit form
The system SHALL open a draft from an entry showing the title "Giao dịch" / "Entry", the stored amount as digit text, the category (none for an income), the stored date through `formatEntryDate`, the note, Lưu and "Xóa giao dịch" / "Delete entry", with no kind toggle. Lưu SHALL send an update command with the target's ID and revision and the date shown. A date equal to the stored date SHALL NOT be refused as future. Lưu with nothing changed SHALL send nothing and end the draft without a notice. Back, the back arrow and the Ledger tab SHALL leave an unchanged form without a write. On a changed form they SHALL ask "Bỏ các thay đổi?" / "Discard your changes?" with "Tiếp tục sửa" / "Keep editing" and "Bỏ" / "Discard" (question 3, waits for the owner).

#### Scenario: Cancel writes nothing
- WHEN an entry is opened, its amount is changed, back is pressed and "Bỏ" is chosen
- THEN no update is sent and the stored row is unchanged

#### Scenario: Income on the edit form
- WHEN an income entry is opened
- THEN no category picker and no kind toggle show, and Lưu sends the category `income`

### Requirement: The date shown is the date stored
At each press of Lưu or Thử lại on the edit form, the system SHALL send the date that the date field shows, and a committed update SHALL store that date. This SHALL hold for the unchanged date, a chosen date, midnight passing with the form open, Thử lại after `storage-error`, a stored future date (kept), and a chosen date made future, which stores nothing and shows "Ngày này chưa tới. Hãy chọn ngày khác.". With the real `readToday`, an entry dated 2027-05-21 SHALL keep that date when only its amount changes, in Asia/Ho_Chi_Minh, America/Los_Angeles and Pacific/Kiritimati at 2027-05-21T02:00Z.

#### Scenario: Zone west of UTC
- WHEN TZ is America/Los_Angeles, the system time is 2027-05-21T02:00Z (local today 2027-05-20), and the amount of an entry dated 2027-05-21 is changed
- THEN the update carries 2027-05-21 and commits

### Requirement: Delete with confirmation
"Xóa giao dịch" SHALL open the confirmation "Xóa giao dịch", which shows the stored category badge, the stored note or category name and the stored amount, also when the form has unsaved changes, then "Xóa" and "Hủy". "Hủy" and back SHALL return to the form without a write. The Ledger tab and Ghi SHALL close it and then follow the rule of the form. A remount SHALL close it and send nothing. "Xóa" SHALL send one delete with a new operation ID and the target's revision. In a locked phase, neither button SHALL act.

#### Scenario: Stored values over typed ones
- WHEN 45.000 is stored, 4.500 is typed, and "Xóa giao dịch" is pressed
- THEN the confirmation shows 45.000 ₫

#### Scenario: Back on the confirmation
- WHEN the confirmation is open and back is pressed
- THEN the form shows again with its typed values and nothing is sent

### Requirement: Results of an edit or a delete
Results SHALL follow the phase table of Add. A double tap SHALL send one command. Thử lại after a failure SHALL send the stored command unchanged. Thử lại after `unknown` SHALL resolve with the command and decide by `sameCommand`. A failed edit SHALL keep the draft. `stale` SHALL show "Giao dịch này vừa thay đổi. Hãy quay lại Sổ và mở lại.", and `gone` on an edit "Giao dịch đã bị xóa.". Both SHALL bump the Ledger's refresh once, and while `target.lost` is set the fields, Lưu and Xóa giao dịch SHALL be disabled, the message SHALL stay, and leaving SHALL ask nothing. `gone` on a delete SHALL end the draft with "Giao dịch đã bị xóa." on the Ledger.

#### Scenario: Stale then open again
- WHEN an update answers `stale`, the person goes back, and opens the entry again and saves
- THEN the Ledger shows the new amount without a press, and the second save commits

#### Scenario: Changed in between
- WHEN an update ends `unknown`, the row is changed in SQL, and Thử lại is pressed
- THEN the draft ends with "Đã lưu.", decided by `sameCommand`

### Requirement: Two drafts and the ways out
A row tap SHALL open the edit draft's form when that draft is in any phase but `none`, `notSaved` included; otherwise the Add form when the Add draft is locked; otherwise the tapped entry (question 9 and Q-A, waits for the owner). Ghi SHALL open the edit form while the edit draft is locked or in `notSaved` (Q-A, waits for the owner). An outcome that arrives while the other draft's form is shown SHALL NOT change the tab. With both drafts left, one banner each SHALL show, the edit's first. On mount a locked draft SHALL show first, the edit before Add. Ghi on a changed edit form, then "Bỏ", SHALL open Ghi. Every phase that an edit draft can reach SHALL show a way out: Thử lại, dropping the change when nothing was written, or the advice to open the app again. From `notSaved`, `retryable` and `refused` the person SHALL be able to drop the change and then record a new entry.

#### Scenario: Failed edit, then Ghi
- WHEN an edit failed with `storage-error` and the person left it, then presses Ghi
- THEN the edit form shows in `retryable`; "Bỏ" ends it, and the next Ghi opens a new entry

#### Scenario: Late outcome over the Add form
- WHEN an Add draft in `notSaved` is open on Ghi and an earlier edit commits
- THEN the Add form stays, and the Ledger shows "Đã lưu." when the person returns
