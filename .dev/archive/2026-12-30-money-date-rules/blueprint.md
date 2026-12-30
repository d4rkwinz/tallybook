# Architecture Blueprint: money-date-rules

## Design Summary

Add pure, tested rules for VND amounts, local dates and months, and entry fields in `src/shared/rules`, move the shared types out of `src/app`, and give App a platform clock that reads local today in the device zone on foreground and once a minute. Details, tables, the probe and the lead decisions are in `design.md`.

## File Blueprint

### Files to CREATE
| File | Purpose | Phase |
|------|---------|-------|
| `src/shared/rules/boundary.test.ts` | Pure rules; nobody imports `src/app` | 1 |
| `src/shared/rules/language.ts` | `LANGUAGES`, `Language` | 1 |
| `src/shared/i18n/strings.ts`, `strings.test.ts` | Moved from `src/app/i18n/` | 1 |
| `src/shared/rules/amount.ts`, `amount.test.ts` | `parseAmount`, `checkAmount` | 2 |
| `src/shared/rules/checkedMath.ts`, `checkedMath.test.ts` | Checked arithmetic | 2 |
| `src/shared/rules/formatAmount.ts`, `formatAmount.test.ts` | Grouped digits | 2 |
| `src/shared/rules/localDate.ts`, `localDate.test.ts` | LocalDate, LocalMonth, future check | 3 |
| `src/shared/rules/formatMonth.ts`, `formatMonth.test.ts` | Moved from `src/app/i18n/`, all 12 months | 3 |
| `src/shared/rules/entry.ts`, `entry.test.ts` | Kinds, category codes, pairing, description | 4 |
| `src/platform/clock.zones.test.ts` | Offset guard and local-date tests per zone | 5 |
| `scripts/jest-time-zones.cjs` | Runs the zone tests in three zones and checks the count | 5 |
| `src/platform/useLocalToday.ts`, `useLocalToday.test.tsx` | Refreshing local today | 5 |
| `src/app/App.month.test.tsx` | The month label follows local today | 5 |

### Files to MODIFY
| File | Modifications | Phase |
|------|---------------|-------|
| `src/app/i18n/language.ts`, `language.test.ts` | Import `Language` from shared, `DeviceLanguageCode` from platform | 1 |
| `src/platform/locale.ts` | Declares `DeviceLanguageCode`; adds `deviceTimeZone()` | 1, 5 |
| `src/features/ledger/LedgerScreen.tsx`, `LedgerScreen.test.tsx` | Import updates | 1 |
| `src/platform/clock.ts`, `clock.test.ts` | `localToday(now, timeZone)` replaces `currentLocalMonth` | 5 |
| `src/app/App.tsx`, `App.test.tsx` | `useLocalToday`, `monthOf`, moved `formatMonth`; clock mock update | 5 |
| `package.json` | `posttest` and `testPathIgnorePatterns` only | 5 |
| `docs/context.md`, `docs/delivery.md` (owner-review) | Coordinator defaults, pending decisions, M1 dependency | 6 |
| `DATA_MODEL.md`, `TECHSTACK.md` | No open bound or matrix; codes checked outside `CHECK` | 6 |
| `docs/setup.md`, `.dev/project.md` | Zone runs and single-file runs; `shared/` exists | 6 |

## Data Model and Interface Changes

No storage. New TypeScript interfaces in `src/shared/rules` (see `design.md` Components). `LocalMonth` changes from `{ year, month }` to the string `YYYY-MM`; its only users are `formatMonth`, the clock and App, all changed here. `currentLocalMonth` is removed.

## Errors and Edge Cases

- Amount text: one reason per input in the order empty, sign, exponent, fraction, malformed, zero, too-large; an invalid ceiling throws a RangeError (programmer error).
- Amount number: `not-safe-integer`, `negative`, `zero`, `too-large`.
- Arithmetic: `overflow` or `unsafe-operand`, never a partial total; the sum folds left and stops at the first failure.
- Dates: `malformed` or `invalid-date`; `future` only on create or a changed date; month steps beyond 0001-01 or 9999-12 throw.
- Entry: `unknown-category`, `category-kind-mismatch`, `too-long` with the text unchanged.
- Clock: a missing device zone uses the default zone of `Intl`; an unknown zone that makes `Intl` throw falls back to the local getters; the minute tick re-arms itself after every run, also when the timer fires early.
- Zone runner: a run that fails, or runs fewer tests than expected, or finds no test file, stops the runner with a non-zero exit.

## Testing

Unit tests next to each module, named in `tasks.md`; table tests compare the whole result table; zone runs through `posttest`; the hook tested with fake timers, a set system time and mocked `AppState` and `deviceTimeZone`; App tested with a mocked clock hook. By hand: the probe once before the contract, and C28 on Pixel_API_36.

## Implementation Phases

### Phase 0: Probe and contract
**Tasks**:
- [x] 0.1 Device probe and its edit (row A)
- [ ] 0.2 Rebase and contract

**Completion Criteria**: the probe lines are in `tasks.md` Notes; the tester ACKs the contract.

### Phase 1: Shared types and boundary
**Tasks**:
- [ ] 1.1 Boundary test, type moves, import updates (`src/shared/rules/boundary.test.ts`)

**Completion Criteria**: `npm run typecheck` and `npm test` exit 0.

### Phase 2: Amount rules
**Tasks**:
- [ ] 2.1 Parser and numeric check (`src/shared/rules/amount.test.ts`)
- [ ] 2.2 Checked arithmetic (`src/shared/rules/checkedMath.test.ts`)
- [ ] 2.3 Formatting (`src/shared/rules/formatAmount.test.ts`)

**Completion Criteria**: the three test files pass.

### Phase 3: Date rules
**Tasks**:
- [ ] 3.1 LocalDate and LocalMonth (`src/shared/rules/localDate.test.ts`)
- [ ] 3.2 Month names (`src/shared/rules/formatMonth.test.ts`)

**Completion Criteria**: both test files pass.

### Phase 4: Entry rules
**Tasks**:
- [ ] 4.1 Kinds, codes, pairing, description (`src/shared/rules/entry.test.ts`)

**Completion Criteria**: the test file passes.

### Phase 5: Clock and App
**Tasks**:
- [ ] 5.1 Zone-aware local today (`src/platform/clock.zones.test.ts`)
- [ ] 5.2 Zone runner and `package.json`
- [ ] 5.3 Refreshing hook (`src/platform/useLocalToday.test.tsx`)
- [ ] 5.4 App month (`src/app/App.month.test.tsx`)

**Completion Criteria**: `npm test` prints the zone line and exits 0.

### Phase 6: Docs and handoff
**Tasks**:
- [ ] 6.1 Docs
- [ ] 6.2 Gates and C28
- [ ] 6.3 PR

**Completion Criteria**: every gate recorded; `orpus check` read.

## Risks and Mitigations
| Risk | Mitigation |
|------|------------|
| Hermes caches the `Date` zone offset until restart (confirmed by the probe, row A) | `localToday` formats with `Intl` in the zone read from `getCalendars()`, both live in the probe; the local getters are only the last fallback |
| `Intl` with `timeZone` on Hermes at API 24 is unproved | Local-getter fallback for an unknown zone; API 24 at the milestone check |
| Overlap with standalone-test-build | Small hunks, rebase before the contract |

## Open Questions
- None. See `proposal.md` Constraints for the lead decisions.
