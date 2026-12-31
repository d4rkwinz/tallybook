# Codebase Analysis: test-time-limit

Generated: 2026-12-31
Scope: Tests must not fail only because the machine is slow. CI on main (0d237b7) is red on Jest's 5000 ms limit.

## Code Facts

Measurements: `npx jest --ci --maxWorkers=1`, each cold run with a new empty `--cacheDirectory` of its own (the shared Jest cache was not cleared). The two failing CI files were measured on Node 24.24.0, the version in `.nvmrc` (under mise). The first round and the full runs used Node 26.13.0, before Node 24.24.0 was found on the machine; they are marked as such. No load was made on purpose, but other work on the machine kept the load average between 17 and 121 during the runs, so the absolute times are high; the cold and warm ratios are the result.

- [Direct] CI run 52882459015 on 0d237b7 failed in both attempts on the 5000 ms limit only. Attempt 1: `LedgerScreen month › shows F1 by day under each kind toggle in both languages` (1 failed, 257 passed). Attempt 2: the same test (suite 10.161 s) and `useLedgerMonth › reads getState again on a change and ignores the argument` (suite 6.115 s); 2 failed, 256 passed — ran: `gh run view 52882459015 --log-failed` and `--attempt 1`
- [Direct] Jest has no `testTimeout`: the resolved global config has `testTimeout: undefined`, so the default 5000 ms applies to every test and hook without its own limit — `package.json:16-22`; ran: `npx jest --showConfig`
- [Direct] `setupFilesAfterEnv` is empty; the preset sets only `setupFiles` (the React Native and jest-expo setups) and the React Native test environment — ran: `npx jest --showConfig`
- [Direct] CI runs `npm test -- --ci` after `npm ci` with `actions/setup-node` `cache: npm` only; no step restores a Jest cache, so every CI run transforms with a cold cache — `.github/workflows/ci.yml:24-30`
- [Direct] On Node 24.24.0, first test cold / warm (other tests median cold / warm): LedgerScreen.month 7889 / 637 ms (71 / 47 ms), file 12.3 s cold and 2.5 s warm; useLedgerMonth 7214 / 610 ms (20 / 18 ms), file 12.7 s cold and 1.9 s warm. Both fail cold and pass warm — ran: `mise` Node 24.24.0 first in PATH, `npx jest --ci --maxWorkers=1 --cacheDirectory <new dir> --json <file>`, twice per file
- [Direct] Node 26.13.0, the same method: the slow time is the first test of a React Native file with a cold transform cache. Cold vs warm, first test / median of the other tests of the file (ms): LedgerScreen.month 8925 / 59 vs 518 / 41; useLedgerMonth 7039 / 21 vs 485 / 16; App.persist 6533 / 136 vs 1365 / 126; App 6829 / 63 vs 624 / 65; LabelledInput 2845 / 3 vs 436 / 11; TransactionRow 812 / 74 vs 96 / 48. The four first tests over 5000 ms failed cold and passed warm — ran: `npx jest --ci --maxWorkers=1 --cacheDirectory <new dir> --json <file>`, twice per file
- [Supported] (Node 26.13.0) Cause: React Native loads its components on first use, so Babel transforms them inside the first test that renders; with a scratch `--setupFilesAfterEnv` file that only reads `View`, `Text`, `TextInput`, `ScrollView`, `FlatList`, `SectionList`, `VirtualizedList`, `Pressable`, `Modal` and a few more from `react-native`, the cold first tests drop to 103, 97, 432 and 249 ms while the file times stay the same (14.4, 15.2, 13.8, 18.2 s cold) — ran: the same command with `--setupFilesAfterEnv <scratch preload file>`; and `.dev/archive/2026-12-31-apk-check-hardening/proposal.md:85` (the same finding on an earlier head: 9413 and 7633 ms cold, 569 ms warm)
- [Direct] The request's cause "getByRole over a large tree" does not hold: the later tests of the same files, which use the same queries, take a median of 16 to 136 ms and at most 587 ms — ran: the per-file runs above
- [Direct] The request's cause "real waiting" does not hold for the failing tests: with a warm cache the same first tests take 485 to 1365 ms — ran: the per-file runs above. Two other tests wait 200 ms of real time on purpose — `src/shared/ui/Button.test.tsx:42`, `src/shared/ui/TransactionRow.test.tsx:163`
- [Direct] (Node 26.13.0) Full cold run, 1 worker: 258 tests, 2 failed (both cases of the `it.each` in LedgerScreen.month: the `vi` case timed out after 7765 ms, the `en` case then failed in 61 ms with `Unable to find an element with role: radio, name: Spent`), suite 249 s; 24 tests took 2000 ms or more and 11 took 5000 ms or more, all but the LedgerScreen.month one with their own limit — ran: `npx jest --ci --maxWorkers=1 --cacheDirectory <new dir> --json <file>`
- [Direct] Tests that need more than 5 s already set their own limit, which a global `testTimeout` does not change: 120_000 in `src/data/kill.node.test.ts:89,107,120`, `src/data/testing/deviceSuite.test.ts:143`, `scripts/device-storage-suite.test.ts:115`, `scripts/device-storage-suite.spill.test.ts:233`; 30_000 in `src/data/openDatabase.test.ts:216`, `src/data/sqlite/runner.silentFaults.node.test.ts:171`, `scripts/device-storage-suite.spill.test.ts:123`, `scripts/verify-apk.test.ts:11`; 90_000 in `scripts/verify-apk.hardening.test.ts:7`, `scripts/verify-apk.suite.test.ts:12`
- [Direct] The tests that prove a time limit of the app use Jest fake timers, which do not read `testTimeout` — `src/platform/useLocalToday.test.tsx:27`, `src/platform/useLocalToday.today.test.tsx:27`, `src/platform/useLocalToday.tickOrder.test.tsx:13`, `src/platform/useLocalToday.zoneError.test.tsx:18`, `src/platform/today.test.ts:8`, `src/app/App.zoneError.test.tsx:32`, `src/data/ledgerDatabase.test.ts:42`
- [Direct] No test is retried, and none expects a Jest timeout — searched: `grep -rnE "retryTimes|Exceeded timeout|jest.setTimeout|testTimeout"` in `src scripts`
- [Direct] Child Jest processes read the same root config, so they get the same limit: the zone runner — `scripts/jest-time-zones.cjs:17-21`; the kill child — `src/data/kill.node.test.ts:31-37`
- [Direct] Precedent for a fixture run in a child Jest process: `src/data/testing/killChild.fixture.ts:9-12`, run by `src/data/kill.node.test.ts:31-37` with `--testMatch`
- [Direct] One test mocks a React Native internal: `jest.mock('react-native/Libraries/Utilities/useWindowDimensions', …)` — `src/shared/ui/TransactionRow.test.tsx` (searched: `grep -rn "jest.mock("` in `src scripts`)
- [Direct] Pinned contract record-entry-form rev 3 (ACCEPTED) has `test-integrity`: `git diff --quiet "$base" HEAD -- package.json package-lock.json` with `base=$(git merge-base origin/main HEAD)`, and `existing-tests-unchanged`: every test file at that merge base is unchanged on its head — ran: `orpus contract show record-entry-form`
- [Direct] Pinned contract ledger-refresh-and-kit rev 3 (ACCEPTED) has `existing-tests-unchanged` (every test file at 53e086e equals 53e086e or origin/main on its head) and `new-tests-not-skipped`, which greps `20_?000` in `src/app/App.today.test.tsx` — ran: `orpus contract show ledger-refresh-and-kit`
- [Direct] `git merge-tree --write-tree` of a scratch head (0d237b7 plus `testTimeout` and the fixture) with feat/ledger-refresh-and-kit 864f715 is clean; with feat/record-entry-form 944147b it lists the same 9 conflicts as 0d237b7 alone, none in `package.json`; in both merged trees `package.json` is byte-equal to the scratch head. Neither branch changes `package.json` since its merge base with main — ran: `git merge-tree --write-tree --name-only` in a scratch clone, `git diff --quiet <merge-base> origin/<branch> -- package.json`
- [Direct] The repository has only `.test.ts` (56) and `.test.tsx` (21) test files; no `.test.js`, `.cjs`, `.spec` or `__tests__` — ran: `git ls-files` filtered by `(^|/)__tests__/|\.(test|spec)\.[cm]?[jt]sx?$`
- [Direct] Both pinned contracts require the CI job typecheck-and-test green on their head (`ci-typecheck-and-test`) — ran: the same commands
- [Direct] The delivery-pipeline spec names `npm test` with the jest-expo preset and says nothing of a time limit — `.dev/specs/delivery-pipeline/spec.md:20-37`

## Execution Flow
1. **Entry**: `.github/workflows/ci.yml` job typecheck-and-test: `npm test -- --ci` on a fresh runner with no Jest cache.
2. **Step**: `package.json` `jest`: preset jest-expo, default limit 5000 ms per test and hook.
3. **Step**: the first test of a file that renders React Native components reads them from `react-native`, whose getters require and Babel-transform the component modules inside that test.
4. **Step**: on a cold cache and a busy runner that first test passes 5000 ms and fails; the later tests of the file take tens of ms.
5. **Step**: `scripts/jest-time-zones.cjs` (posttest) and the kill child start more Jest processes on the same config.

## Affected Files
| File | Why |
|------|-----|
| `package.json` | Add `testTimeout` to the `jest` block |
| `src/testing/timeLimit.fixture.ts` | New: a 6 s test and a never-ending test, run only by the criteria commands |
| `.dev/specs/delivery-pipeline/spec.md` | Requirement text gains the limit (at archive) |
| `docs/context.md` | Decision log entry for the limit |

## Conventions to Follow
- A child Jest run of a fixture that the normal `testMatch` does not pick up, as `src/data/kill.node.test.ts:31-37` runs `src/data/testing/killChild.fixture.ts`
- A test that needs more than the default sets its own limit as the last argument of `it` — `src/data/kill.node.test.ts:89`
- Test helpers live in `src/testing` — `.dev/project.md` (Architecture)

## Tests Covering the Flow
- Every Jest test runs under the limit; the measured slow first tests are in `src/features/ledger/LedgerScreen.month.test.tsx`, `src/features/ledger/useLedgerMonth.test.tsx`, `src/app/App.persist.test.tsx`, `src/app/App.test.tsx`, `src/shared/ui/LabelledInput.test.tsx`, `src/shared/ui/TransactionRow.test.tsx`
- No test checks the Jest configuration today
