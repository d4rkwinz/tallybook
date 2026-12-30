# Architecture Blueprint: record-entry-ledger

## Design Summary

The root opens the ledger database; a view-model hook turns the opener's state and one snapshot per month into what the Ledger shows.

## File Blueprint

### Files to CREATE
| File | Purpose | Phase |
|------|---------|-------|
| `src/app/ledgerStorage.ts` | `ledgerStorage(): LedgerPort` = `ledgerDatabase()` | 2 |
| `src/features/ledger/ports.ts` | `LedgerPort`: `getState`, `subscribe`, `retry`, `repository.listMonth`, `repository.monthTotals` | 2 |
| `src/features/ledger/useLedgerMonth.ts` | View model | 2 |
| `src/shared/ui/KindToggle.tsx` | Toggle | 1 |
| `src/shared/i18n/ledgerCopy.ts` | Copy | 2 |
| `src/shared/rules/formatDayLabel.ts` | Day label | 1 |
| Test files named in `tasks.md` | Tests | 1, 2 |

### Files to MODIFY
| File | Modifications | Phase |
|------|---------------|-------|
| `src/app/App.tsx` | Root wiring, `ledgerMonth`, `kind` | 2 |
| `src/features/ledger/LedgerScreen.tsx` | Props, states, toggle, day groups | 2 |
| `src/shared/ui/TransactionRow.tsx`, `tokens.ts` | Corrections, token | 1 |
| Existing tests named in `proposal.md` | Retire or adjust | 2 |
| `.dev/project.md` | State | 2 |

## Data Model and Interface Changes

None in storage. New internal interfaces: `LedgerPort`, `LedgerScreen` props `month`, `kind`, `onKindChange`.

## Errors and Edge Cases

- Opener `opening`, `failed`, `too-new`, `closed`: state messages; retry only from failed.
- Snapshot not of the shown month: reading message, no amount, no row.
- `storage-error`: error with a read retry; `stored-value-problem`: IDs, no total; totals `overflow`: no total.
- Late snapshot for another month: dropped.
- A day sum that is not a safe integer: no sum for that day.

## Testing

Component tests with a scriptable fake port for the states, the reading state and the read results; whole-App tests on a real opener over `node:sqlite` for persistence and for rows and totals agreeing; a type check for the port at the root. By hand on the device: launch, toggle, both languages, font scale 2, restart.

## Implementation Phases

### Phase 1: Kit corrections
**Tasks**:
- [ ] 1.1 to 1.5 as in `tasks.md`

**Completion Criteria**: the kit criteria pass.

### Phase 2: Ledger on stored data
**Tasks**:
- [ ] 2.1 to 2.6 as in `tasks.md`

**Completion Criteria**: every criterion of `criteria.draft.json` passes.

## Risks and Mitigations
See `proposal.md`, Risks.

## Open Questions
- None.
