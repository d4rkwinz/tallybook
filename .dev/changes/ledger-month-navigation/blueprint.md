# Architecture Blueprint: ledger-month-navigation

## Design Summary
Glyph buttons in the kit, an optional prop on the Ledger, and one limit function in the shell. The stall line also after 15 s of opening (L9) and an old-amount line under the stall line of a held refresh (L10). No storage change.

## File Blueprint

### Files to CREATE
| File | Purpose | Phase |
|------|---------|-------|
| `src/shared/i18n/monthNavigationCopy.ts` (+ test) | Names | 1 |
| `src/shared/ui/MonthStepper.tsx` (+ test) | Buttons | 1 |
| `src/app/navigation.test.ts` | `pastOrNull` | 2 |
| `src/features/ledger/LedgerScreen.navigation.test.tsx` | Screen | 2 |
| `src/app/App.navigation.test.tsx`, `App.navigation.clock.test.tsx`, `App.navigation.outcome.test.tsx` | Shell | 2 |
| `src/shared/i18n/ledgerOldAmountsCopy.test.ts` | Old-amount sentence | 1 |
| `src/features/ledger/LedgerScreen.opening.test.tsx`, `LedgerScreen.oldAmounts.test.tsx` | L9 and L10 | 2 |

### Files to MODIFY
| File | Modifications | Phase |
|------|---------------|-------|
| `src/features/ledger/LedgerScreen.tsx` | Prop, live title, scroll to top, stall line below the opening message, old-amount line | 2 |
| `src/features/ledger/useLedgerMonth.ts` | Opening timer and carry-over | 2 |
| `src/shared/i18n/ledgerCopy.ts` | `ledgerOldAmountsCopy` | 1 |
| `src/app/navigation.ts`, `src/app/AppShell.tsx` | `pastOrNull`, shell lines of design.md | 2 |
| `docs/context.md`, `README.md`, `.dev/project.md` | Rows and state | 3 |

## Data Model and Interface Changes
`LedgerScreenProps.navigation?`. `LedgerMonthState` keeps its shape (`stalled` is also true after 15 s of opening). No storage change: no file of `src/data` changes.

## Errors and Edge Cases
See design.md, The shell: first month 0001-01, today moving back, two presses in one frame, late reads, a stale rendered today.

## Testing
See criteria.draft.json and design.md, Proofs.

## Implementation Phases

### Phase 1: Kit
**Tasks**:
- [ ] 1.1 Copy · Test: `src/shared/i18n/monthNavigationCopy.test.ts`
- [ ] 1.2 `MonthStepper` · Test: `src/shared/ui/MonthStepper.test.tsx`
- [ ] 1.3 Old-amount copy · Test: `src/shared/i18n/ledgerOldAmountsCopy.test.ts`

**Completion Criteria**: kit boundary passes.

### Phase 2: Ledger and shell
**Tasks**:
- [ ] 2.1 Screen · Test: `src/features/ledger/LedgerScreen.navigation.test.tsx`
- [ ] 2.2 `pastOrNull` · Test: `src/app/navigation.test.ts`
- [ ] 2.3 Shell · Test: `src/app/App.navigation.test.tsx`, `src/app/App.navigation.clock.test.tsx`
- [ ] 2.4 Outcome · Test: `src/app/App.navigation.outcome.test.tsx`
- [ ] 2.5 Advice while opening · Test: `src/features/ledger/LedgerScreen.opening.test.tsx`
- [ ] 2.6 Old amounts · Test: `src/features/ledger/LedgerScreen.oldAmounts.test.tsx`

**Completion Criteria**: every existing test unchanged and passing.

### Phase 3: Docs
**Tasks**:
- [ ] 3.1 Docs · Check: `docs-digest`

## Risks and Mitigations
See proposal.md.

## Open Questions
- None.
