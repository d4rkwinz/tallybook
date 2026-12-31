# Proposal: One Jest time limit that a slow machine does not break

**Status**: approved

## Summary

Set `testTimeout` to 30000 ms in the Jest configuration of `package.json`, and add one small fixture, `src/testing/timeLimit.fixture.ts`, that only the tester runs by command to prove the limit both ways. No existing test file changes, and `npm test` runs nothing new.

## Motivation

CI on main (0d237b7) is red and stays red: run 52882459015 failed in both attempts only on Jest's default 5000 ms limit (attempt 1: `LedgerScreen month › shows F1 by day under each kind toggle in both languages`; attempt 2: the same test and `useLedgerMonth › reads getState again on a change and ignores the argument`). Every other test passed.

Measured on Node 24.24.0 (the version in `.nvmrc`) with one worker and an empty cache directory of its own: the first test takes 7889 ms (LedgerScreen.month) and 7214 ms (useLedgerMonth) with a cold Jest cache and 637 and 610 ms with a warm one, while the other tests of the same files take a median of 71 and 20 ms. Both files fail cold and pass warm. React Native loads its components on first use, so Babel transforms them inside the first test. CI restores no Jest cache, so every CI run is cold. Neither a large `getByRole` tree nor real waiting causes the failures (see `analysis.md`).

A timeout also causes a second failure: in a local cold run the `en` case of the same `it.each` failed in 61 ms after the `vi` case timed out.

## Requirements

### Problem Statement
Correct tests fail when the machine is slow or the Jest cache is cold, because the default 5000 ms limit is below the cold first-test time.

### Target Users
The developers and reviewers who rely on the typecheck-and-test job, and the open branches whose contracts need that job green.

### User Stories
1. As a developer, I want a correct test to pass on a slow runner with a cold cache so that a red CI job means a real fault.
2. As a reviewer, I want a test that never ends to still fail within a fixed limit so that a hang cannot pass or stall the job.

### Success Criteria
- [ ] Under the repository Jest configuration, a Jest process on the fixture reports exactly 1 passed test (the 6 s one) and 1 failed test with `Exceeded timeout of 30000 ms`, and ends by itself within 60 s
- [ ] The same configuration without `testTimeout` fails the 6 s fixture test with `Exceeded timeout of 5000 ms`
- [ ] No existing test file is changed, removed or renamed; no added test file holds a skip, focus or todo; nothing calls `retryTimes`; `package-lock.json` is unchanged and `package.json` differs only by `testTimeout`
- [ ] The CI job typecheck-and-test is green on the head

### Constraints
- No assertion is removed or weakened, no test is retried or skipped (request).
- Tests that prove a time limit of the app keep their fake timers and their meaning; they do not read `testTimeout` (analysis: fake-timer tests).
- A test with its own limit keeps it: the global value applies only where none is set (analysis: explicit limits). `src/app/App.today.test.tsx` on feat/ledger-refresh-and-kit keeps its 20 s limit.
- The value applies to hooks without their own limit too (Jest uses `testTimeout` as the hook default).
- The fixture is never matched by `npm test` (its name is not `*.test.*`); `npm test` starts no child Jest run for it (lead default 3).
- Every criterion command runs with `/bin/sh` and writes temporary files only under `mktemp -d`.
- No Gradle, emulator or adb; no personal paths, emails, session IDs or secrets (request).

### Open Questions
- None. The lead answered the four questions of the first draft as lead defaults: (1) the global limit replaces the earlier preload plan of `.dev/archive/2026-12-31-apk-check-hardening/proposal.md:85`, with no preload; (2) the value is 30 s; (3) no child Jest run in `npm test`, and the fixture is run only by the tester's commands; (4) a Jest cache in CI is a later change of its own.

## Scope

### In Scope

- `package.json`: `"testTimeout": 30000` in the `jest` block
- `src/testing/timeLimit.fixture.ts`: `waits 6 s of real time and passes` and `never ends and fails at the configured limit`, neither with a limit of its own, in the node test environment
- `docs/context.md`: a decision log entry naming the four lead defaults, the cause and the Node 24 measurements, and that the global limit replaces the preload plan
- `.dev/specs/delivery-pipeline/spec.md` at archive: the limit in "Strict type checking and unit tests"

### Out of Scope

- Any change to an existing test file, including the measured slow tests
- Preloading React Native components in a Jest setup file (replaced by the global limit, lead default 1)
- A Jest test that runs the fixture inside `npm test` (lead default 3)
- Separate change: a Jest cache in CI (lead default 4)

## Affected Areas

| Area | Impact |
|------|--------|
| `package.json` (`jest`) | Default limit 5000 → 30000 ms for tests and hooks without their own |
| `src/testing/timeLimit.fixture.ts` | New; run only by the criteria commands |
| `docs/context.md` | One decision log entry |
| Child Jest runs (zone runner, kill child) | Same limit, read from the same config |

## Dependencies

- None. Pinned contracts: `git merge-tree` of a scratch head (main plus this change) with today's feat/ledger-refresh-and-kit (864f715) merges cleanly; with feat/record-entry-form (944147b) it gives the same 9 conflicts as main alone, none in `package.json`. In both merged trees `package.json` is byte-equal to this change's. No existing test file changes, so `existing-tests-unchanged` of both contracts and `test-integrity` of record-entry-form rev 3 still pass once the branches merge main.

## Risks

| Risk | Mitigation |
|------|------------|
| A real hang now takes 30 s to fail | `limit-holds` proves it still fails with Jest's message naming 30000 ms; the CI job keeps `timeout-minutes: 15` |
| A later removal of the limit is not caught by a test in `npm test` (lead default 3). It shows only as red CI when a cold first test passes 5 s again; that happened in both attempts of run 52882459015, but PR 13 was green at 5 s, so the signal is likely, not certain | `limit-needed` and `nothing-weakened` catch it on this PR; a later PR that touches `package.json` is reviewed |
| `limit-holds` takes about 43 s (6 s + 30 s + Jest start) against its 60 s bound; on a very busy machine the start could eat the margin | The bound is the one the lead asked for; a kill at 60 s is reported as such, so a tester can tell it from a wrong limit |
| A pinned branch resolves a later merge conflict in `package.json` differently from main | record-entry-form `test-integrity` would then fail; take main's `jest` block as is |
| The cold first-test cost stays inside the tests | It is now well under the limit (worst measured 8.9 s on Node 26 at load average about 120) |

## Decision Rationale (WHY)

### Why one global `testTimeout`, proved by command only?

**Context:** The failures are the cold transform of React Native inside the first test, on a CI runner with no Jest cache.
**Decision:** One line of config, 30000 ms (lead defaults 1 and 2), and a fixture that the tester runs by command (lead default 3).
**Alternatives:** (1) Preload React Native in a setup file and keep 5 s: the files are no faster, the time moves outside every limit and every file inherits it; replaced by lead default 1. (2) A Jest test that runs the fixture in a child process: catches a later removal in `npm test`, but adds about 40 s of real waiting to every run; not chosen (lead default 3). (3) Cache Jest in CI: a real speed-up, but a cache miss is still cold; a later change (lead default 4). (4) Raise the limit only in the slow files: changes existing test files, which both pinned contracts forbid.
**Trade-offs:** A hang fails after 30 s instead of 5 s. A later removal of the limit is caught only by CI going red.
