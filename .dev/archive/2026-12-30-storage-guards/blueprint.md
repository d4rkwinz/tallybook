# Architecture Blueprint: storage-guards

## Design Summary
Small guards in the storage layer (runner, migration 1 with its read-back and old-file refusal, month reads, call order, description rule), three recovery cases added to the existing device suite phases, a syntax-tree import scanner, and documents that match the schema, all before record-entry connects Save.

## File Blueprint

### Files to CREATE
| File | Purpose | Phase |
|------|---------|-------|
| `src/data/sqlite/runner.beginCheck.test.ts` | Silent `BEGIN` through the runner and the opener | 1 |
| `src/data/sqlite/runner.silentFaults.node.test.ts` | Seeded fault run with fired counts | 1 |
| `src/data/migrations.dateCheck.test.ts` | Date `CHECK` of migration 1 | 2 |
| `src/data/migrations.silentStatements.test.ts` | Silent statement in migration 1 | 2 |
| `src/data/migrations.oldSchema.test.ts` | Older version 1 file refused | 2 |
| `src/data/entryRepository.callOrder.test.ts` | Resolve and month read after a create | 4 |
| `src/shared/rules/description.surrogate.test.ts` | `lone-surrogate` rule | 5 |
| `src/data/testing/storageGuardCases.ts` | `GUARD_CASES`, run on Node and on the device | 6 |
| `src/data/storageGuards.node.test.ts` | Runs each guard case as one Jest test | 6 |
| `scripts/device-storage-suite.spill.test.ts` | Host size check on a fake adb | 6 |
| `src/testing/storageImports.syntax.test.ts` | Scanner probes | 7 |
| `src/platform/useLocalToday.tickOrder.test.tsx` | Tick order | 7 |

### Files to MODIFY
| File | Modifications | Phase |
|------|---------------|-------|
| `src/data/testing/faultDriver.ts` | Fired-fault counts; close fault | 1 |
| `src/data/sqlite/runner.ts` | `inTransaction()` check after `BEGIN IMMEDIATE` | 1 |
| `src/data/sqlite/runner.test.ts`, `src/data/openDatabase.subscribers.test.ts` | The named line edits | 1 |
| `src/data/migrations.ts` | Date `CHECK`; read-back before `COMMIT`; old-file refusal in `checkSchema` | 2 |
| `src/data/entryRepository.ts` | Prefix month range; `monthTotals` date and currency; hash inside the slot; `lone-surrogate` refusal | 3-5 |
| `src/shared/rules/entry.ts` | `lone-surrogate` | 5 |
| `src/data/testing/storageSuite.ts` | `openSuiteDatabase` takes `migrationHooks`; `DEVICE_ONLY_CASES` | 6 |
| `src/data/testing/deviceSuite.ts`, `deviceSuite.test.ts` | Guard cases in phase 1; phases 3 to 5; total | 6 |
| `scripts/device-storage-suite.sh` | Size check on a `PAUSE` line with `grow-past` | 6 |
| `docs/setup.md` | Device procedure | 6 |
| `src/testing/storageImports.ts` | Syntax-tree walk | 7 |
| `DATA_MODEL.md`, `docs/context.md`, `.dev/project.md` | Date check; decision-log row; planned boundaries | 8 |

## Data Model and Interface Changes
- `MIGRATION_1`: `localDate TEXT NOT NULL CHECK (localDate GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]' AND date(localDate) IS localDate AND localDate >= '0001')`, in place; `SCHEMA_VERSION` stays 1.
- `checkSchema` returns `failed` with `version 1 made before the date check` for a version 1 file without that fragment.
- `CreateRefusal` and `DescriptionResult` gain `lone-surrogate`.
- `WriteResult` is unchanged; a silent `BEGIN` gives `not-committed` with `broken: true`.
- `openSuiteDatabase(env, name, deps, options?)` with optional `migrationHooks` (test code only).
- Device log: `PAUSE before-commit-spilled grow-past=<bytes> file=<name>`.

## Errors and Edge Cases
- `BEGIN` resolves, `inTransaction()` false or throws: `not-committed`, broken, no work, no `ROLLBACK`, connection replaced.
- `BEGIN` resolves on a handle where another transaction is open: not detectable; only the suite shares handles.
- A statement of migration 1 silently does nothing: the read-back throws, the migration rolls back, `retry()` migrates.
- Older version 1 file: `failed`, unchanged; removed by uninstalling.
- Rows that no month read reaches: named in the spec; refused by the `CHECK`.
- A hash that never settles: holds the queue (accepted cost, `design.md` item 4).
- Spill not reached on the device: the host script fails the run at that pause.
- Scanner: a file that does not parse still yields a tree with diagnostics; findings come from whatever nodes parse.

## Testing
See `design.md`, Testing.

## Implementation Phases

### Phase 1: Runner
**Tasks**:
- [ ] 1.1 Fault driver counts, `runner.beginCheck.test.ts`, `runner.silentFaults.node.test.ts`
- [ ] 1.2 The check and the named test edits

**Completion Criteria**: `npx jest --maxWorkers=1 src/data` passes; the fault run reports 0 violations and the minimum fired counts

### Phase 2: Migration 1
**Tasks**:
- [ ] 2.1 Date `CHECK` (`migrations.dateCheck.test.ts`)
- [ ] 2.2 Read-back (`migrations.silentStatements.test.ts`)
- [ ] 2.3 Old-file refusal (`migrations.oldSchema.test.ts`)

**Completion Criteria**: `migrations.test.ts`, `openDatabase.test.ts` and the kill tests pass unedited

### Phase 3: Month reads
**Tasks**:
- [ ] 3.1 Prefix range and `monthTotals` (`storageGuards.node.test.ts`)

**Completion Criteria**: existing month tests pass unedited

### Phase 4: Call order
**Tasks**:
- [ ] 4.1 Hash inside the slot (`entryRepository.callOrder.test.ts`)

**Completion Criteria**: the test passes and fails on the repository of `main`

### Phase 5: Description rule
**Tasks**:
- [ ] 5.1 `lone-surrogate` (`description.surrogate.test.ts`)

**Completion Criteria**: `entry.test.ts` passes unedited

### Phase 6: Guard cases and device suite
**Tasks**:
- [ ] 6.1 Guard cases (`storageGuards.node.test.ts`)
- [ ] 6.2 Device phases 3 to 5 (`deviceSuite.test.ts`)
- [ ] 6.3 Host size check (`device-storage-suite.spill.test.ts`)
- [ ] 6.4 `docs/setup.md`

**Completion Criteria**: Node run of five phases passes; script tests pass

### Phase 7: Scanner and clock
**Tasks**:
- [ ] 7.1 Syntax-tree scanner (`storageImports.syntax.test.ts`)
- [ ] 7.2 Tick order (`useLocalToday.tickOrder.test.tsx`)

**Completion Criteria**: existing boundary tests pass unedited

### Phase 8: Documents and handoff
**Tasks**:
- [ ] 8.1 `DATA_MODEL.md`, `docs/context.md`, `.dev/project.md`
- [ ] 8.2 Gates
- [ ] 8.3 Device session

**Completion Criteria**: every criterion in `criteria.draft.json` can be evaluated

## Risks and Mitigations
See `proposal.md`, Risks.

## Open Questions
- None; the lead decided the four questions of revision 1 (`proposal.md`, Open Questions).
