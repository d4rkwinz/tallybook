# Tasks: test-time-limit

## Progress: [3/3]

## 1. Limit and fixture

- [x] 1.1 Add `src/testing/timeLimit.fixture.ts` (node environment; `waits 6 s of real time and passes` and `never ends and fails at the configured limit`, no own limits); run the `limit-holds` command of `criteria.json` with `/bin/sh` and see it fail (both tests fail at 5000 ms) · Test: `limit-holds` command
- [x] 1.2 Add `"testTimeout": 30000` to the `jest` block of `package.json`; run the `limit-holds`, `limit-needed` and `nothing-weakened` commands with `/bin/sh` (after a commit), `npm run typecheck` and `npm test` · Test: the three commands

## 2. Record

- [x] 2.1 Add a decision log entry to `docs/context.md`: the four lead defaults by name (global limit replaces the preload plan; 30 s; no child Jest run in `npm test`, the fixture run only by command; a Jest cache in CI is a later change), the cause and the Node 24 measurements; check relative links and `shasum -a 256 prototype/lam-dem.html` against README.md

---

## Notes

- Do not edit any existing test file: record-entry-form rev 3 and ledger-refresh-and-kit rev 3 check that.
- No Gradle, emulator or adb.
