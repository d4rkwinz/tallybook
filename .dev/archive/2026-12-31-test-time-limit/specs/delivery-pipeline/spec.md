# Delta for Delivery Pipeline

## MODIFIED Requirements

### Requirement: Strict type checking and unit tests
The system SHALL compile with TypeScript `strict: true`. It SHALL provide `npm run typecheck` (`tsc --noEmit`) and `npm test` (Jest with the jest-expo preset), and both SHALL pass on the head. The Jest configuration SHALL set `testTimeout` to 30000 ms, so that a test or hook without a limit of its own fails after 30 s and not before; a test with its own limit keeps it. After the Jest run, `npm test` SHALL run the clock zone tests as separate Jest processes with `TZ` set on the child process to Asia/Ho_Chi_Minh, America/Los_Angeles and Pacific/Kiritimati. Each run SHALL include a guard test that checks the January and July offsets of that zone, and the runner SHALL fail when a run fails or runs fewer tests than expected.

#### Scenario: Strict mode on
- WHEN `npx tsc --showConfig` runs
- THEN the output contains `"strict": true`

#### Scenario: Checks pass locally
- WHEN a person runs `npm run typecheck` and `npm test` on the head
- THEN both exit 0

#### Scenario: The limit holds both ways
- WHEN one Jest process on the repository configuration runs `src/testing/timeLimit.fixture.ts`, whose two tests set no limit of their own
- THEN its JSON output reports exactly 2 tests: `waits 6 s of real time and passes` passed after at least 5900 ms, and `never ends and fails at the configured limit` failed with `Exceeded timeout of 30000 ms`, and the process ends by itself within 120 s

#### Scenario: The limit is needed
- WHEN the same configuration without `testTimeout`, written to a temporary file, runs `waits 6 s of real time and passes`
- THEN its JSON output reports that test failed with `Exceeded timeout of 5000 ms`

#### Scenario: Nothing weakened
- WHEN the head is compared with the merge base of the head and origin/main
- THEN no test file is changed, removed or renamed, no added test file or fixture holds a skip, focus or todo, no tracked file calls `retryTimes`, `package-lock.json` is unchanged, no existing file under `.github/`, `scripts/` or `src/testing/` is changed, removed or changed in type, and `package.json` differs only by `testTimeout`

#### Scenario: Clock tests in three zones
- WHEN `npm test` runs, locally or as `npm test -- --ci` in CI
- THEN the clock zone tests run once in each of Asia/Ho_Chi_Minh, America/Los_Angeles and Pacific/Kiritimati, and the output contains `zone runs passed: Asia/Ho_Chi_Minh, America/Los_Angeles, Pacific/Kiritimati`

#### Scenario: A zone run fails
- WHEN the zone runner runs and local today reads the UTC date, or the zone test file is missing
- THEN the runner exits non-zero and shows the failed zone run
