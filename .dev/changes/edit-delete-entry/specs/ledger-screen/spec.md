# Delta for Ledger Screen

Rows open the entry, and the Ledger reads its month again when a change becomes unsure. These are lead defaults until owner questions 1, 2, 9 and 10 are answered.

## ADDED Requirements

### Requirement: Rows open the entry
Each row SHALL be a button with its existing accessible name and the focus outline, and a tap SHALL pass the entry with its revision to the shell. After a committed edit, the Ledger SHALL show the entry's month and kind with "Đã lưu.". After a committed delete, it SHALL stay on the month with "Đã xóa." / "Deleted.". In both cases it SHALL read the month again, and accessibility focus SHALL move to the notice.

#### Scenario: Row role and name
- WHEN the F1 month is shown in Vietnamese
- THEN the 45,000 row has the button role and the name it has today

#### Scenario: Delete lowers the total
- WHEN the 45,000 Food expense of May is deleted
- THEN May shows 125,000 spent, the row is gone, "Đã xóa." shows, and focus is set on it

### Requirement: Read again on an unknown result
When the Add draft or the edit draft enters `unknown`, the shell SHALL bump the Ledger's refresh once.

#### Scenario: Unknown save
- WHEN a save's `COMMIT` fails after it ran
- THEN the Ledger reads its month again and shows the new row while the banner says it is unsure
