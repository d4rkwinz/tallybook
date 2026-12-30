# Delta for Ledger Storage

The merge critique of PR 7, item F8: the sentence "The opener is not connected to `App` in this change." becomes false when the composition root opens the ledger database, so it is deleted. Nothing else in the requirement changes.

The merge critique of PR 9, item F5: in "Three save results" the sentence that forbade a `resolveOperation` while a create with the same ID is pending contradicted the scenario "Calls run in call order". The sentence now says that such a call waits for the create; the scenario and the rest of the requirement are unchanged.

## MODIFIED Requirements

### Requirement: Database opener states
The system SHALL expose from the opener the states `opening`, `ready`, `failed` and `too-new`, notify subscribers on each change, and offer `retry()` that runs the whole open again only from `failed`. It SHALL also offer `close()`, a queued job that closes the connection and ends in the state `closed`; `settled()`, which resolves with the state once every job queued so far has settled; `write(work, hooks)`, which runs a write job through the runner and gives `not-committed` when the state is not `ready`; and `read(work)`, which runs a read job and rejects when the state is not `ready`. Every path that ends in `failed` or `too-new` SHALL close its connection before the state changes; the first error is the one reported, and an error of that close is not kept. `closed` is final: an open queued before or after `close()`, also by `retry()`, does nothing once the state is `closed`. A subscriber that throws SHALL NOT change the result of a save or the state of the opener: each subscriber is called inside a guard, its error is reported with `console.error`, which cannot throw into the opener, and the other subscribers are still called.

#### Scenario: Open, fail and retry with a cached handle
- WHEN the driver factory returns the same handle for a name that is still open, the first open fails and the retry succeeds
- THEN the states are `opening`, `failed`, `opening`, `ready`, and the failed connection is closed before the second open

#### Scenario: Retry is ignored outside failed
- WHEN `retry()` is called twice in a row from `failed`, or in `opening`, `ready` or `too-new`
- THEN the driver is opened once for the two calls, and not at all in the other states

#### Scenario: Missing, empty and current files
- WHEN the file is missing or has zero bytes
- THEN the opener ends in `ready` with `user_version` 1
- WHEN the file is a database at version 1 with both tables
- THEN it is used as is and keeps its rows

#### Scenario: A file that cannot be opened is kept
- WHEN the database file is not a SQLite database
- THEN the state is `failed`, the file bytes are unchanged and no other file is created in its place

#### Scenario: A subscriber that throws
- WHEN a subscriber throws on every state change and the connection breaks after `COMMIT` of a save
- THEN `createEntry` gives `unknown`, the opener reaches `ready` on a new connection, `resolveOperation` of the same ID gives `committed`, and the error is reported with `console.error`
- WHEN a subscriber throws on `ready` during a normal open
- THEN the opener stays `ready` on the same connection, the other subscribers are called, and a save commits

#### Scenario: Retry after close
- WHEN the opener is `failed`, and `close()` and then `retry()` are called without waiting
- THEN the opener ends in `closed` and opens no connection

### Requirement: Three save results
The system SHALL end every write as `committed`, `not-committed` or `unknown`. An error thrown by `COMMIT`, or by anything after it in the same job, and a `COMMIT` that resolves while a transaction is still reported open, SHALL give `unknown`. `not-committed` from `createEntry` says that this attempt wrote nothing; only `not-committed` from `resolveOperation` clears an earlier `unknown`. `resolveOperation(operationId)` SHALL read the receipt through the same queue and return `committed` when it exists, `not-committed` only after a receipt read that succeeded outside any transaction and found nothing, and `unknown` when the read fails or the opener is not ready. A call of `resolveOperation` for an ID while a `createEntry` with that ID is pending SHALL wait for that create and answer after it has settled. Because `createEntry` takes its queue slot when it is called and hashes inside it, jobs run in the order of the calls: a resolve or a month read sent after a create runs after that create has settled.

#### Scenario: COMMIT fails after the data is stored
- WHEN `COMMIT` succeeds in SQLite but the driver call then throws
- THEN the save result is `unknown`, and `resolveOperation` with the same ID returns `committed` with the one stored entry

#### Scenario: COMMIT fails before the data is stored
- WHEN `COMMIT` throws without committing
- THEN the save result is `unknown`, `resolveOperation` returns `not-committed`, and no entry or receipt is stored

#### Scenario: A failing resolve stays unknown
- WHEN an entry is stored and the receipt read throws
- THEN `resolveOperation` returns `unknown`, and `committed` once the driver works again
- WHEN the entry read throws after a matching receipt was found in `createEntry`
- THEN the create returns `unknown`, never `not-committed`

#### Scenario: Calls run in call order
- WHEN `createEntry(X)` is called and `resolveOperation(X)` is called directly after it, without waiting
- THEN the resolve answers `committed` with the entry the create stored
- WHEN the create is refused (amount 0) and the resolve is sent the same way
- THEN the resolve answers `not-committed`
- WHEN `listMonth` of the entry's month is called directly after a create, without waiting
- THEN the list holds the new entry

#### Scenario: Real engine failures
- WHEN `COMMIT` is refused by a deferred foreign key in the suite's own database
- THEN the save is `unknown`, `resolveOperation` returns `not-committed`, and the next save commits
- WHEN `max_page_count` is reached during a save
- THEN the save is `not-committed`, entries equal receipts, and the same operation ID commits after the limit is raised
