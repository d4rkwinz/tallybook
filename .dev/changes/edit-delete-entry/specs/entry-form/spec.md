# Delta for Entry Form

The form edits and deletes a stored entry through the same phase table as Add. The copy in quotes is listed in proposal.md: texts marked prototype come from `prototype/lam-dem.html`, and the others are drafts for the owner. Owner questions 1 to 13 are open. The rules below that depend on them are lead defaults until answered.

## ADDED Requirements

### Requirement: Edit form
A draft opened from an entry SHALL show the title "Giao dịch" / "Entry", the stored amount as digit text, the category (expenses only), the stored date through `formatEntryDate`, and the note. It SHALL have no kind toggle. It SHALL also show "Xóa giao dịch" / "Delete entry". Lưu SHALL send an update command with the target's ID and revision. The date sent SHALL be the date shown. A date equal to the stored date SHALL NOT be refused as future. Lưu with nothing changed SHALL send nothing and end the draft without a notice. Back, the back arrow and the Ledger tab SHALL leave an unchanged form without a write, and SHALL ask "Bỏ các thay đổi?" / "Discard your changes?" with "Tiếp tục sửa" / "Keep editing" and "Bỏ" / "Discard" when it is changed.

#### Scenario: Cancel writes nothing
- WHEN an entry is opened, its amount is changed, back is pressed and "Bỏ" is chosen
- THEN no update is sent and the stored row is unchanged

#### Scenario: Zone change keeps the date
- WHEN an entry dated 2027-05-21 is opened while local today is 2027-05-20 (a zone west of the one it was recorded in) and only the amount is changed
- THEN the command carries 2027-05-21 and commits

### Requirement: Delete with confirmation
"Xóa giao dịch" SHALL open the confirmation "Xóa giao dịch", which shows the category badge, the note or the category name, and the amount, then "Xóa" and "Hủy". "Hủy" SHALL return to the form without a write. "Xóa" SHALL send a delete command with a new operation ID and the target's revision. In a locked phase, neither button SHALL act.

#### Scenario: Cancel then confirm
- WHEN the confirmation is opened and "Hủy" is pressed, then it is opened again and "Xóa" is pressed
- THEN the first sends nothing, and the second sends one delete

### Requirement: Results of an edit or a delete
Results SHALL follow the phase table of Add. A double tap SHALL send one command. Thử lại after a failure SHALL send the stored command unchanged. Thử lại after `unknown` SHALL resolve, and the resolve SHALL use `sameCommand` when the storage gives it. A failed edit SHALL keep the draft. `stale` SHALL show "Giao dịch này vừa thay đổi. Hãy quay lại Sổ và mở lại.". `gone` on an edit SHALL show "Giao dịch đã bị xóa.". After either, Lưu and Xóa SHALL send nothing, and leaving SHALL ask nothing. `gone` on a delete SHALL end the draft with that notice on the Ledger.

#### Scenario: Double tap and unknown
- WHEN Lưu is pressed twice in one frame, and in another run the update's `COMMIT` fails after it ran and Thử lại is pressed
- THEN one update is sent, and the retry sends no update and ends with "Đã lưu." and one changed row

#### Scenario: Changed in between
- WHEN an Add save ends `unknown`, the stored row is changed in SQL, and Thử lại is pressed
- THEN the draft ends with "Đã lưu.", not with the earlier-version notice

### Requirement: Held operation
While the Add draft or the edit draft is in `reopening`, `saving`, `unknown`, `resolving` or `reused`, a tap on any Ledger row SHALL open that held draft's form and SHALL NOT open the tapped entry.

#### Scenario: Unknown save then row tap
- WHEN an Add save is `unknown`, the person goes to the Ledger and taps a row
- THEN the locked Add form shows, and no edit draft opens
