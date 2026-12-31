# Delta for Ledger Storage

Update and delete commands next to create, on the schema of migration 1, and a resolve that compares the receipt with a command. There is no migration. Every rule here is a lead default unless it is marked as settled or fixed already (proposal.md, Constraints).

## ADDED Requirements

### Requirement: Update an entry once per operation ID
The repository SHALL provide `updateEntry({ operationId, entryId, expectedRevision, amount, categoryCode, localDate, description })`, which runs as one write job through the one queue and runner. In that job it SHALL read the receipt before any check. With no receipt, it SHALL refuse with `gone` when the row is missing, with `stored-value-problem` and `[entryId]` when the row does not decode, and with `stale` when the stored revision differs from `expectedRevision`. It SHALL validate with the rules of create, checking the category against the stored kind. It SHALL run the future check only when `localDate` differs from the stored date. It SHALL check the target month total of the stored kind without the entry itself. Only then SHALL it update the row with `revision = revision + 1`, leave `seq`, `createdAt` and `kind` unchanged, and insert the receipt `update-entry`, all in the same transaction. The digest text SHALL be `['update-entry', 1, entryId, expectedRevision, amount, 'VND', categoryCode, localDate, description NFC]`.

#### Scenario: Edit across months
- WHEN F1 is stored and the 45,000 Food expense of 2027-05-19 at revision 1 is updated to 2027-04-30 and `shopping`
- THEN the result is committed with revision 2 and the same `seq`, May totals 125,000 spent, April totals 45,000, the entry exists once, and there is one `update-entry` receipt

#### Scenario: Stale and gone
- WHEN an update is sent with an old revision, and in another run for an entry ID that is not stored
- THEN the result is not-committed `stale`, or `gone`; no row changes and no receipt is written

#### Scenario: Future date only when changed
- WHEN local today is 2027-05-20 and the stored date is 2027-05-21, and the update changes only the amount
- THEN it commits with the date 2027-05-21; an update that sets 2027-05-22 is refused with `future`

#### Scenario: Month total without itself
- WHEN the target month holds entries of the kind whose sum plus the new amount exceeds 9,007,199,254,740,991 only if the moved entry were counted twice
- THEN the update commits; when the sum without the entry plus the new amount exceeds it, the result is `overflow` and nothing changes

#### Scenario: Identical retry
- WHEN the same update command is sent again after it committed
- THEN the result is committed with `replayed: true`, and the row and the receipt count are unchanged

### Requirement: Delete an entry once per operation ID
The repository SHALL provide `deleteEntry({ operationId, entryId, expectedRevision })`, which reads the receipt first, refuses `gone` and `stale` as update does, and then deletes the row and inserts the receipt `delete-entry` in the same transaction. The row SHALL be removed for good. The receipt SHALL stay, with the entry ID as `resultId`. A delete SHALL NOT check the clock or a month total.

#### Scenario: Delete and its retry
- WHEN an entry is deleted, and the same command is sent again
- THEN the first result is committed with `entry: null, reason: 'deleted'`, the second the same with `replayed: true`; the month total drops by the amount once, and one receipt exists

#### Scenario: Second delete with a new ID
- WHEN the entry is already gone and a delete with a new operation ID is sent
- THEN the result is not-committed `gone` and no receipt is written

### Requirement: Edit commands are atomic under faults and kills
For update and delete, a fault in `BEGIN`, in the `UPDATE` or `DELETE`, in the receipt insert, or in `COMMIT` before it runs SHALL leave the old row and no receipt. A fault after `COMMIT` ran SHALL give `unknown`, which a resolve settles as committed. A process kill before `COMMIT` SHALL leave the old row, and a kill after `COMMIT` SHALL leave the new state with one receipt. No state SHALL exist in which the entry is in both months, in neither, or changed without its receipt.

#### Scenario: Fault matrix
- WHEN each of the five faults is set for update and for delete
- THEN the stored rows, the receipt count and both month totals equal either the state before or the state after, and the result says which

#### Scenario: Kill
- WHEN the process is killed before and after `COMMIT` of an update across months and of a delete
- THEN after reopening, the file holds the before or the after state matching the kill point

### Requirement: Resolve against a command
The repository SHALL provide `resolveCommand(command)` for update and delete commands, and `resolveOperation(operationId, command?)` for create. With a command, a committed answer SHALL carry `sameCommand`, which is true exactly when the receipt's type and digest equal those of the command. A hash failure SHALL give `unknown`. Without a command, `resolveOperation` SHALL behave as before.

#### Scenario: Entry changed or deleted after the commit
- WHEN a create, an update and a delete each commit, and the entry is then changed (or deleted) directly in SQL before the resolve
- THEN each resolve with its command answers committed with `sameCommand: true`; a resolve with a different command under the same ID answers `sameCommand: false`
