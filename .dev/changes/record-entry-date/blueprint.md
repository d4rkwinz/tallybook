# Architecture Blueprint: record-entry-date

## Design Summary
A kit calendar over pure integer rules gives the form a chosen `LocalDate`; the accepted rules of record-entry-form and the navigation of 3a are reused.

## File Blueprint

### Files to CREATE
| File | Purpose | Phase |
|------|---------|-------|
| `src/shared/rules/calendar.ts`, `formatEntryDate.ts` (+ tests) | Rules | 1 |
| `src/shared/i18n/entryDateCopy.ts` (+ test) | Copy | 1 |
| `src/shared/ui/FieldButton.tsx`, `CalendarDialog.tsx` (+ tests) | Kit | 1 |
| `src/features/entry/EntryForm.date.test.tsx` | Form | 2 |
| `src/app/App.calendar.test.tsx`, `App.pastMonth.test.tsx`, `App.advice.test.tsx` | Whole App | 2, 3 |

### Files to MODIFY
| File | Modifications | Phase |
|------|---------------|-------|
| `src/features/entry/EntryForm.tsx`, `draftStore.ts`, `draftPhases.ts` | Field, `chosenDate?`, message key, focus event, advice variant | 2, 3 |
| `src/app/AppShell.tsx` | Banner advice variant | 3 |
| `docs/context.md`, `docs/setup.md`, `README.md`, `.dev/project.md` | Rows, steps, state | 4 |

## Data Model and Interface Changes
None in storage. `DraftFields` gains `chosenDate?: LocalDate`; the field notice gains `date?: 'future-chosen'`; `DraftStore` gains `showToday(): LocalDate`; `formatDayLabel.ts` exports `formatPlainDay`.

## Errors and Edge Cases
See design.md: a chosen day after today (before the send and after a retry), a choice in a locked phase, a remount with the calendar open, the calendar opened after midnight, a value after the latest day, a narrow screen.

## Testing
See criteria.draft.json and design.md, Proofs.

## Implementation Phases

### Phase 1: Rules and kit
**Tasks**:
- [ ] 1.1 Rules · Test: `src/shared/rules/calendar.test.ts`, `src/shared/rules/formatEntryDate.test.ts`
- [ ] 1.2 Copy · Test: `src/shared/i18n/entryDateCopy.test.ts`
- [ ] 1.3 Kit · Test: `src/shared/ui/FieldButton.test.tsx`, `src/shared/ui/CalendarDialog.test.tsx`

**Completion Criteria**: boundaries pass.

### Phase 2: Form
**Tasks**:
- [ ] 2.1 Form · Test: `src/features/entry/EntryForm.date.test.tsx`, `src/app/App.calendar.test.tsx`

**Completion Criteria**: the form criteria pass; no existing test changed.

### Phase 3: Past months and advice
**Tasks**:
- [ ] 3.1 · Test: `src/app/App.pastMonth.test.tsx`, `src/app/App.advice.test.tsx`

**Completion Criteria**: scratch mutant run.

### Phase 4: Docs and device
**Tasks**:
- [ ] 4.1 Docs and the session · Check: `docs-digest`, the four device criteria

## Risks and Mitigations
See proposal.md.

## Open Questions
- None.
