# Architecture Blueprint: test-time-limit

## Design Summary
Raise Jest's default limit to 30000 ms in `package.json`. A small fixture, run only by the tester's command criteria, proves the limit both ways. No existing test file changes and `npm test` runs nothing new.

## File Blueprint

### Files to CREATE
| File | Purpose | Phase |
|------|---------|-------|
| `src/testing/timeLimit.fixture.ts` | `@jest-environment node` docblock; `it('waits 6 s of real time and passes')` awaits a 6000 ms real `setTimeout`; `it('never ends and fails at the configured limit')` awaits a promise that never settles. Neither sets a limit. Not matched by the default `testMatch` | 1 |

### Files to MODIFY
| File | Modifications | Phase |
|------|---------------|-------|
| `package.json` | `"testTimeout": 30000` in `jest`, after `preset` | 1 |
| `docs/context.md` | Decision log entry: lead defaults 1 to 4 by name, the cause, the Node 24 measurements, the preload plan replaced | 2 |

## Data Model and Interface Changes
None.

## Errors and Edge Cases
- A test that never ends fails at 30 s with Jest's timeout message (`limit-holds`).
- With `testTimeout` removed, the 6 s test fails at 5000 ms (`limit-needed`), and `limit-holds` fails (both tests fail at 5000 ms).
- With a much larger value (600000 tried), the fixture's Jest process is killed at 120 s and `limit-holds` fails.
- A change to an existing file under `.github/`, `scripts/` or `src/testing/` fails `nothing-weakened`; a new file there (the fixture) is allowed.
- A test with its own limit (30_000, 90_000, 120_000) is not affected; hooks without their own limit get 30 s.
- Fake-timer tests do not read `testTimeout`.

## Testing
- No new Jest test (lead default 3). The proof is the three command criteria in `criteria.json`, each run with `/bin/sh`; each was run in a scratch clone with the config line (pass) and without it (fail).
- CI: the typecheck-and-test job green on the head.

## Implementation Phases

### Phase 1: Limit and fixture
**Tasks**:
- [ ] 1.1 Add `src/testing/timeLimit.fixture.ts`; run the `limit-holds` command and see it fail before the config change
- [ ] 1.2 Add `"testTimeout": 30000` to `package.json`; run the three criteria commands, `npm run typecheck` and `npm test`

**Completion Criteria**: the three commands print `limit-holds`, `limit-needed` and `nothing-weakened`; typecheck and tests pass.

### Phase 2: Record
**Tasks**:
- [ ] 2.1 Decision log entry in `docs/context.md`

**Completion Criteria**: the entry names the four lead defaults; relative links and the prototype digest checked.

## Risks and Mitigations
| Risk | Mitigation |
|------|------------|
| A later removal of the limit is caught only by red CI | Lead default 3, recorded in the decision log |
| `limit-holds` takes 38 to 66 s (tester, ambient and added load) against a 120 s bound | A kill at 120 s is reported as such |
| Merge conflict in `package.json` on a pinned branch | Take main's `jest` block unchanged |

## Open Questions
- None (see `proposal.md`).
