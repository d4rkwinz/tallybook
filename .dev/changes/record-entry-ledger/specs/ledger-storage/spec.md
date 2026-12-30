# Delta for Ledger Storage

The merge critique of PR 7, item F8: the sentence "The opener is not connected to `App` in this change." becomes false when the composition root opens the ledger database, so it is deleted. Nothing else in the requirement changes.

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
