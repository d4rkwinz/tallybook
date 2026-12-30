# Architecture Blueprint: entry-storage

## Design Summary
`data` owns one expo-sqlite connection behind a driver interface, reached through one opener per JavaScript context, serializes every call in one queue, writes through an own `BEGIN IMMEDIATE` runner with three results that replaces a broken connection, and stores entries once per operation ID with hashed receipts. One storage suite runs on `node:sqlite` and, through a dev-only entry, on Android.

## File Blueprint

### Files to CREATE
| File | Purpose | Phase |
|------|---------|-------|
| `src/data/sqlite/driver.ts`, `queue.ts`, `runner.ts`, `connection.ts`, `expoDriver.ts` | Driver, queue, runner, pragmas, expo adapter | 1 |
| `src/data/sqlite/runner.test.ts`, `connection.test.ts` | Tests | 1 |
| `src/data/testing/nodeDriver.ts`, `cachedFactory.ts`, `faultDriver.ts` | Test drivers | 1 |
| `src/data/migrations.ts`, `openDatabase.ts`, `ledgerDatabase.ts` and their tests | Migration 1, opener, `ledgerDatabase()` (own module, so `openDatabase.ts` imports no expo package) | 2 |
| `src/platform/operationId.ts`, `sha256.ts`, `operationId.test.ts` | ID and hash adapters | 3 |
| `src/data/commandDigest.ts`, `decodeEntry.ts` and tests | Digest text, row decoder | 3 |
| `src/data/entryRepository.ts` | Create, resolve, reads | 3 |
| `src/data/testing/storageSuite.ts`, `src/data/storageSuite.node.test.ts` | Shared suite and its Jest runner | 3 |
| `src/data/testing/killChild.fixture.ts`, `src/data/kill.node.test.ts` | Process death on Node | 4 |
| `src/data/testing/deviceSuiteEntry.tsx` | Device runner | 5 |
| `scripts/device-storage-suite.sh`, `scripts/verify-apk.suite.test.ts` | Device driver (force-stops the app before it removes the suite files); release check test | 5 |

### Files to MODIFY
| File | Modifications | Phase |
|------|---------------|-------|
| `package.json`, `package-lock.json` | `expo-sqlite ~57.0.6`, `expo-crypto ~57.0.4` | 0 |
| `index.ts` | `if (__DEV__ && process.env.EXPO_PUBLIC_STORAGE_SUITE === '1') require(suite) else require(App)` | 5 |
| `scripts/verify-apk.sh` | Release bundle present, non-empty, without `tallybook-storage-suite` | 5 |
| `TECHSTACK.md`, `docs/context.md`, `DATA_MODEL.md`, `docs/setup.md`, `.dev/project.md` | Deviation, decision log, schema, procedure, state | 6 |

## Data Model and Interface Changes
Migration 1 as in `design.md`, "Schema". Repository interface:

```ts
type EntryOutcome =
  | { entry: StoredEntry; reason?: undefined }
  | { entry: null; reason: 'deleted' | 'stored-value-problem' };
type SaveResult =
  | ({ status: 'committed'; replayed: boolean } & EntryOutcome)
  | { status: 'not-committed'; reason: CreateRefusal | 'storage-error' | 'device-error' }
  | { status: 'unknown' };
type ResolveResult = ({ status: 'committed' } & EntryOutcome) | { status: 'not-committed' } | { status: 'unknown' };
type CreateRefusal = 'operation-reused' | 'overflow' | 'stored-value-problem' | AmountValueError | LocalDateError | 'future'
  | 'unknown-kind' | 'unknown-category' | 'category-kind-mismatch' | 'too-long';
createEntry(command: CreateEntryCommand): Promise<SaveResult>;
resolveOperation(operationId: string): Promise<ResolveResult>;
listMonth(month: LocalMonth): Promise<{ ok: true; entries: StoredEntry[] } | { ok: false; reason: 'stored-value-problem'; ids: string[] } | { ok: false; reason: 'storage-error' }>;
monthTotals(month: LocalMonth): Promise<{ ok: true; expense: number; income: number } | { ok: false; reason: 'stored-value-problem' | 'overflow'; ids: string[] } | { ok: false; reason: 'storage-error' }>;
```

Opener: `ledgerDatabase()` (one per JavaScript context) and `createDatabaseOpener(openDriver, options)` (tests) → `{ getState(), subscribe(listener), retry(), settled(), write(work, hooks?), read(work), close(), repository }` with states `opening | ready | failed (error) | too-new (version) | closed`. `ledgerDatabase()` is in `src/data/ledgerDatabase.ts` and reads today through `readToday()`.

## Errors and Edge Cases
See the failure table in `proposal.md` and the record-entry contract in `design.md`.

## Testing
- Unit: runner, queue, broken-connection replacement, connection, digest, decoder, opener and `ledgerDatabase()` on the Node driver, the cached factory and the fault driver.
- Shared suite: create, overlap, overflow, receipt outliving its entry, resolve failures, real engine failures (deferred foreign key, `max_page_count`), round trip with Vietnamese text, order and F1 totals, out-of-range rows; Jest on `node:sqlite`, the device on expo-sqlite, plus device-only cases for the UUID, the digest literal and the suite's name prefix.
- Tester round: stored columns, description as typed, hash and ID failures, reasons not from messages, the suite's name prefix, missing and empty files, a queued close; Node only, a locked database with `timeout: 0`. Out-of-range values are SQL literals.
- Process death: Node child Jest process killed by `SIGKILL` at a runner hook; device app process killed by the host script at a `PAUSE` line, with a journal listing.
- Release absence: `verify-apk.sh` on the real release APK in CI.
- Mutants a test must catch: no queue; `ROLLBACK` without the began-and-open check; a `COMMIT` error reported as `not-committed`; keeping a broken connection; no close before `failed`; a second opener; validation before the receipt lookup; `not-committed` for a found receipt; raw digest without NFC; SQL `SUM` for totals; pragma inside a transaction; `synchronous` FULL.

## Implementation Phases

### Phase 0: Contract and base
**Tasks**:
- [ ] 0.1 Rebase on main after PR 5; propose the contract
- [ ] 0.2 Install `expo-sqlite`, `expo-crypto`

**Completion Criteria**: ACCEPT ack; pins match SDK 57

### Phase 1: Driver, queue and runner
**Tasks**:
- [ ] 1.1 Driver interface and test drivers — `src/data/sqlite/runner.test.ts`
- [ ] 1.2 Queue and runner — `src/data/sqlite/runner.test.ts`
- [ ] 1.3 Broken-connection replacement — `src/data/sqlite/runner.test.ts`
- [ ] 1.4 Connection settings — `src/data/sqlite/connection.test.ts`
- [ ] 1.5 Expo driver — device suite

**Completion Criteria**: runner and connection tests pass

### Phase 2: Migration and opener
**Tasks**:
- [ ] 2.1 Migration 1 and schema check — `src/data/migrations.test.ts`
- [ ] 2.2 Opener — `src/data/openDatabase.test.ts`
- [ ] 2.3 `ledgerDatabase()` — `src/data/openDatabase.test.ts`, `src/data/ledgerDatabase.test.ts`

**Completion Criteria**: migration and opener tests pass

### Phase 3: Repository
**Tasks**:
- [ ] 3.1 Operation ID and hash — `src/platform/operationId.test.ts`
- [ ] 3.2 Digest — `src/data/commandDigest.test.ts`
- [ ] 3.3 Decoder — `src/data/decodeEntry.test.ts`
- [ ] 3.4 Shared suite and Jest runner — `src/data/storageSuite.node.test.ts`
- [ ] 3.5 Repository — `src/data/storageSuite.node.test.ts`

**Completion Criteria**: suite passes on Node

### Phase 4: Process death on Node
**Tasks**:
- [ ] 4.1 Kill fixture and test — `src/data/kill.node.test.ts`

**Completion Criteria**: three kill tests pass

### Phase 5: Device half
**Tasks**:
- [ ] 5.1 Device entry and gate — CI and device run
- [ ] 5.2 Release check — `scripts/verify-apk.suite.test.ts`
- [ ] 5.3 Host script — tester's device run

**Completion Criteria**: Node tests pass; `android-debug-build` green; device criteria pass in the tester's session

### Phase 6: Docs
**Tasks**:
- [ ] 6.1 `TECHSTACK.md`, `docs/context.md`, `DATA_MODEL.md`, `docs/setup.md`, `.dev/project.md`

**Completion Criteria**: links resolve; prototype digest unchanged

## Risks and Mitigations
See `proposal.md`, Risks.

## Open Questions
- None (see `proposal.md`).
