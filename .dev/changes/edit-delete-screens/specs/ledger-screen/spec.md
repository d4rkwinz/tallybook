# Delta for Ledger Screen

The system lets rows open the entry, and reads the Ledger again when a change is unsure, stale or gone. Question 1 waits for the owner; questions 2 and 10 were decided by the coordinating agent on 2026-12-31 (its decision, not the owner's).

## ADDED Requirements

### Requirement: Rows open the entry
Each row SHALL be a button with its existing accessible name and the focus outline, and a tap SHALL pass the entry with its revision to the shell. After a committed edit, the Ledger SHALL show the entry's month and kind with "Đã lưu." (question 1, waits for the owner). After a committed delete, it SHALL stay on the month with "Đã xóa." / "Deleted.", and accessibility focus SHALL move there with `sendAccessibilityEvent(node, 'focus')`. Both SHALL read the month again.

#### Scenario: Row role and name
- WHEN the F1 month is shown in Vietnamese
- THEN the 45,000 row has the button role and the name it has today

#### Scenario: Delete lowers the total
- WHEN the 45,000 Food expense of May is deleted
- THEN May shows 125,000 spent, the row is gone, "Đã xóa." shows and the focus event is sent to it

### Requirement: Read again on an unknown, stale or gone result
When the Add draft or the edit draft enters `unknown`, or an edit or a delete answers `stale` or `gone`, the shell SHALL bump the Ledger's refresh once.

#### Scenario: Unknown save
- WHEN a save's `COMMIT` fails after it ran
- THEN the Ledger reads its month again and shows the new row under the unsure banner
