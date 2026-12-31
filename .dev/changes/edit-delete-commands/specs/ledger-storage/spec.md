# Delta for Ledger Storage

The system gets update and delete commands next to create, on the schema of migration 1, and a resolve that compares a receipt with a command. There is no migration. The rules are lead defaults unless marked otherwise in proposal.md, Constraints.

## ADDED Requirements

### Requirement: Update an entry once per operation ID
The system SHALL provide `updateEntry({ operationId, entryId, expectedRevision, amount, categoryCode, localDate, description })` as one write job on the one queue and runner. The job SHALL read the receipt before any check. With no receipt, it SHALL refuse with `gone` for a missing row, with `stored-value-problem` and `[entryId]` for a row that does not decode, and with `stale` for a revision other than `expectedRevision`. It SHALL validate with the rules of create, with the category checked against the stored kind, and SHALL run the future check only when `localDate` differs from the stored date. It SHALL check the target month total of the stored kind without the entry itself. Then it SHALL run one `UPDATE entry` that sets `revision = revision + 1` and leaves `seq`, `createdAt` and `kind` unchanged, require the `changes` returned by `driver.run` to be 1, and insert the receipt `update-entry` in the same transaction. The digest text SHALL be `['update-entry', 1, entryId, expectedRevision, amount, 'VND', categoryCode, localDate, description NFC]`.

#### Scenario: Edit across months
- WHEN F1 is stored and the 45,000 Food expense of 2027-05-19 at revision 1 is updated to 2027-04-30 and `shopping`
- THEN the result is committed with revision 2 and the same `seq` and `createdAt`, May totals 125,000 spent and April 45,000, the entry is listed once, one `update-entry` receipt exists, and the driver log of the write holds one `UPDATE entry`, no `DELETE` and no `INSERT INTO entry`

#### Scenario: Stale and gone
- WHEN an update is sent with an old revision, and in another run for an entry ID that is not stored
- THEN the result is not-committed `stale`, or `gone`, and the entry and mutation tables are unchanged

#### Scenario: Future date only when changed
- WHEN `clock()` gives 2027-05-20, the stored date is 2027-05-21, and the update changes only the amount
- THEN it commits with 2027-05-21; an update that sets 2027-05-22 answers `future` and writes nothing

#### Scenario: Month total without itself
- WHEN an edit stays in its month, and the month total plus the new amount passes 9,007,199,254,740,991 only if the entry's old amount is counted too
- THEN the update commits; a move into a month whose total plus the amount passes the limit answers `overflow` and writes nothing

#### Scenario: Identical retry
- WHEN the same update command is sent again after it committed
- THEN the result is committed with `replayed: true`, and the rows and the receipt count are unchanged

#### Scenario: Two commands at once
- WHEN two commands for one entry at revision 1 start together with different operation IDs (an update and a delete, or two updates)
- THEN exactly one commits and the other answers `stale`, with one receipt of those operations; two updates with the same operation ID started together answer `replayed: false` and `replayed: true` with one receipt

#### Scenario: Unchanged update
- WHEN an update carries the stored amount, category, date and note
- THEN it commits with the revision plus 1 and one receipt

#### Scenario: Note in NFD
- WHEN an update carries its note in NFD, and the same command is sent again with the NFC text under the same operation ID
- THEN the note is stored as typed in NFD, and the second answer is committed with `replayed: true`

### Requirement: Delete an entry once per operation ID
The system SHALL provide `deleteEntry({ operationId, entryId, expectedRevision })`, which reads the receipt first, refuses `gone` and `stale` as update does, then runs one `DELETE FROM entry` whose `driver.run` `changes` must be 1, and inserts the receipt `delete-entry` in the same transaction. The row SHALL be removed for good, and the receipt SHALL keep the entry ID as `resultId`. A delete SHALL NOT check the clock or a month total.

#### Scenario: Delete and its retry
- WHEN an entry is deleted, and the same command is sent again
- THEN the first result is committed with `entry: null, reason: 'deleted'`, the second the same with `replayed: true`, the month total drops by the amount once, and one receipt exists

#### Scenario: Second delete with a new ID
- WHEN the entry is already gone and a delete with a new operation ID is sent
- THEN the result is not-committed `gone` and no receipt is written

#### Scenario: Replays after a delete
- WHEN an entry was updated and then deleted, and the update command and the create command are sent again
- THEN each answers committed with `replayed: true`, `entry: null` and `reason: 'deleted'`, and nothing is written

### Requirement: Edit commands are atomic under faults and kills
For update and delete, the system SHALL end every write in one of three states. A fault in `BEGIN`, in the write or in the receipt insert SHALL leave the state before with not-committed. `COMMIT` throwing before it runs SHALL leave the state before with `unknown`, and a resolve SHALL answer not-committed. `COMMIT` throwing after it ran SHALL leave the state after with `unknown`, and a resolve SHALL answer committed with `sameCommand: true`. A write that resolves without running SHALL give not-committed `storage-error` and no receipt. A kill before `COMMIT` SHALL leave the state before, and a kill after `COMMIT` SHALL leave the state after with one receipt.

#### Scenario: Fault matrix
- WHEN each fault is set for the update across months and for the delete
- THEN the rows, the receipt count and the May and April totals equal the state before or after, and the result, or for `unknown` the resolve, says which

#### Scenario: Silent write
- WHEN `UPDATE entry` or `DELETE FROM entry` resolves without running
- THEN the result is not-committed `storage-error`, the entry is unchanged and no receipt exists

#### Scenario: Kill
- WHEN the process is killed before and after `COMMIT` of the update across months and of the delete
- THEN after reopening, the file holds the state before or after that matches the kill point

### Requirement: Resolve against a command
The system SHALL provide `resolveCommand(command)` for update and delete commands, whose committed answer always carries `sameCommand: boolean`. `resolveOperation(operationId, command?)` SHALL carry the same field when a create command is given, and SHALL answer as before without one. `sameCommand` SHALL be true exactly when the receipt's type and digest equal those of the command. A hash or read failure SHALL answer `unknown`.

#### Scenario: Entry changed or deleted after the commit
- WHEN a create, an update and a delete each commit, and the entry is then changed (and in another run deleted) directly in SQL
- THEN each resolve with its own command answers committed with `sameCommand: true`, a resolve with another command under the same ID answers `sameCommand: false`, and the outcome reports the entry as it is now or `deleted`
