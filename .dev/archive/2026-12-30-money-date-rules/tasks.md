# Tasks: money-date-rules

## Progress: [15/16]

## 0. Probe and contract (before any code)

- [x] 0.1 Run the device probe of `design.md` once on Pixel_API_36, with the existing debug APK and Metro from a scratch copy, and apply the row of "What each probe result changes" to the design, the `android-app` spec and C28. Check: the raw `TBPROBE` lines are in Notes, and `git status --short` shows no change outside `.dev/changes/money-date-rules/`
- [x] 0.2 Propose the contract now, on the current base, without waiting for standalone-test-build (lead decision, 2026-12-30). After standalone-test-build merges, merge `origin/main` into this branch (no rebase, no force-push) and recheck the `package.json`, `docs/setup.md`, `.dev/project.md` and `docs/context.md` hunks before `[PR ready]`. Propose the contract from `.dev/changes/money-date-rules/criteria.draft.json` with `orpus contract propose --id money-date-rules --branch feat/money-date-rules --file <criteria> --owner-review`; the PR edits the owner-review files `docs/context.md` and `docs/delivery.md` (`.orpus/config.toml:24`). Wait for the tester's ACCEPT, and propose a new rev after a CHANGES ack. Check: `orpus contract show money-date-rules` shows the ACCEPT ack

## 1. Shared types and boundary (tests first)

- [x] 1.1 Write `src/shared/rules/boundary.test.ts` with "keeps rules pure and src/app imported by nobody" (scan files with `node:fs`, like `src/app/App.test.tsx:46-54`). Run red. Move `LANGUAGES` and `Language` to `src/shared/rules/language.ts`, `DeviceLanguageCode` to `src/platform/locale.ts`, and `Strings` with the tables and their test to `src/shared/i18n/strings.ts` and `src/shared/i18n/strings.test.ts` (`git mv`). Update every importer: `src/app/i18n/language.ts`, `src/app/i18n/language.test.ts`, `src/app/App.tsx`, `src/platform/locale.ts`, `src/platform/clock.ts`, `src/features/ledger/LedgerScreen.tsx`, `src/features/ledger/LedgerScreen.test.tsx`. Check: `npm run typecheck` exits 0 · Test: `src/shared/rules/boundary.test.ts`

## 2. Amount rules (tests first)

- [x] 2.1 Write `src/shared/rules/amount.test.ts` from every row of the Vietnamese, English and numeric tables in `design.md`. Use one `it` per criterion that compares the whole result table with the expected table: "accepts plain and grouped digits, outer spaces and a trailing dong sign", "never reads the grouping of the other language as an amount", "rejects malformed input", "gives one reason in the documented order", "applies the default and a given ceiling" (parser and `checkAmount`) and "applies the reason order and blank forms" (the reason-order rows of `design.md`, with the inputs per language, and `checkAmount` for -1.5 and -Infinity). Run red, then implement `parseAmount` and `checkAmount` in `src/shared/rules/amount.ts` with the check order of `design.md` · Test: `src/shared/rules/amount.test.ts`
- [x] 2.2 Write `src/shared/rules/checkedMath.test.ts` with "adds, subtracts and sums safe integers" and "reports overflow and unsafe operands without a partial total" and "reports an unsafe operand before an overflow" (the operand rows of `design.md`). Run red, then implement `src/shared/rules/checkedMath.ts` with the left fold · Test: `src/shared/rules/checkedMath.test.ts`
- [x] 2.3 Write `src/shared/rules/formatAmount.test.ts` with "groups digits per language and rejects an invalid value" and "round-trips in one language and is rejected in the other" (fixed values and 200 values from a seeded generator). Run red, then implement `src/shared/rules/formatAmount.ts` without `Intl` · Test: `src/shared/rules/formatAmount.test.ts`

## 3. Date rules (tests first)

- [x] 3.1 Write `src/shared/rules/localDate.test.ts` from the date tables in `design.md`, with "accepts Gregorian dates and gives a reason for the rest", "parses, orders and steps months" and "checks the future on create and on a date change only". Run red, then implement `src/shared/rules/localDate.ts` with no `Date` · Test: `src/shared/rules/localDate.test.ts`
- [x] 3.2 Move `src/app/i18n/formatMonth.ts` and its test to `src/shared/rules/formatMonth.ts` and `src/shared/rules/formatMonth.test.ts` (`git mv`), change the input to `LocalMonth`, and write "names all 12 months in both languages and rejects others". Run red on the new signature, then implement · Test: `src/shared/rules/formatMonth.test.ts`

## 4. Entry rules (tests first)

- [x] 4.1 Write `src/shared/rules/entry.test.ts` with "accepts the two kinds and the seven category codes only", "pairs the income category with income entries only" and "limits a description to 100 code points after NFC without changing it". Run red, then implement `src/shared/rules/entry.ts` · Test: `src/shared/rules/entry.test.ts`

## 5. Clock and App (tests first)

- [x] 5.1 Write `src/platform/clock.zones.test.ts`: a guard that compares the offsets of `new Date(2027, 0, 15)` and `new Date(2027, 6, 15)` with the expected pair for `EXPECTED_TZ` (Asia/Ho_Chi_Minh -420/-420, America/Los_Angeles 480/420, Pacific/Kiritimati -840/-840), and the local date at 00:30 and 23:30 local time through `localToday` with and without the zone argument. Update `src/platform/clock.test.ts` for `localToday` (machine zone, explicit zones, unknown zone falls back). Run red, then replace `currentLocalMonth` with `localToday(now, timeZone)` in `src/platform/clock.ts` and add `deviceTimeZone()` to `src/platform/locale.ts` · Test: `src/platform/clock.zones.test.ts`
- [x] 5.2 Write `scripts/jest-time-zones.cjs`. For each of Asia/Ho_Chi_Minh, America/Los_Angeles and Pacific/Kiritimati it runs `spawnSync(process.execPath, [<local jest/bin/jest.js>, 'src/platform/clock.zones.test.ts', '--ci', '--json', '--outputFile', <temp file>, '--testPathIgnorePatterns', '/node_modules/'])` with `TZ` and `EXPECTED_TZ` set only in the child's `env`, files first and the option last. It fails with the child's exit code, or with 1 and a message about the test count when the number of PASSED tests in the JSON (`numPassedTests`) differs from the expected count, so a skipped or missing test fails the run. On success it prints `zone runs passed: Asia/Ho_Chi_Minh, America/Los_Angeles, Pacific/Kiritimati`. In `package.json` add only `"posttest": "node scripts/jest-time-zones.cjs"` and the Jest option `"testPathIgnorePatterns": ["/node_modules/", "\\.zones\\.test\\.tsx?$"]`. Check: `npm test` prints the line and exits 0, the three steps of C20 and both steps of `zone-runs-count-and-guard` hold in a scratch copy, and `npm test -- --ci` prints the same line
- [x] 5.3 Write `src/platform/useLocalToday.test.tsx` with "refreshes today when the app returns to the foreground", "refreshes today at local midnight while open", "follows a clock or zone change within a minute while open" and "removes its listener and timer on unmount" (fake timers with a set system time, mocked `AppState` and a mocked `deviceTimeZone`). Run red, then implement `src/platform/useLocalToday.ts`: a refresh when the effect starts, a refresh on AppState `active`, and one self-renewing timeout of `60000 - (Date.now() % 60000)` · Test: `src/platform/useLocalToday.test.tsx`
- [x] 5.4 Write `src/app/App.month.test.tsx` with "updates the shown month when local today moves to the next month". Run red, then switch `src/app/App.tsx` to `useLocalToday`, `monthOf` and the moved `formatMonth`, and update the clock mock in `src/app/App.test.tsx`. The three tests "shows the empty Ledger in the device language", "shows the month of the local clock in each language" and "opens no database and renders no control" keep these exact names, because the contract names them · Test: `src/app/App.month.test.tsx`

## 6. Docs and handoff

- [x] 6.1 Docs.
  - In `docs/context.md` add the coordinator-default entries of the `delivery-pipeline` spec, each marked "Default set by the coordinating agent, not an owner decision", and update Pending decisions.
  - Align `DATA_MODEL.md` (the open bound in Money and time; one sentence that category codes are checked in the rules and the repository, not in `CHECK`), `TECHSTACK.md` (every line that calls the device matrix or the bound open or not agreed, today lines 9, 13 and 24) and `docs/delivery.md` (the M1 dependency says the provisional defaults are recorded and the owner can overrule them).
  - In `docs/setup.md` add three sentences: `npm test` runs the zone runs after Jest; `npx jest <file>` runs one file without them; `--ignore-scripts` skips them.
  - In `.dev/project.md` update the Architecture paragraph (`shared/rules` and `shared/i18n` exist).
  - Check: relative links resolve, and C27 prints `out-of-scope-untouched`
- [x] 6.2 Run on the head: the naming checks for the branch, the title and each commit subject, `shasum -a 256 prototype/lam-dem.html` against README, the dev-workflow `dev-spec.js validate`, `npm ci`, `npm run typecheck` and `npm test`; `npx tsc --showConfig`; and on Pixel_API_36, if the lead grants the emulator, `clock-refresh-on-device` and `clock-zone-change-foreground-on-device`. Check: every result recorded for `[PR ready]`; a gate that cannot run is reported as not run
- [ ] 6.3 Commit with `type(scope): summary` subjects (for example `feat(rules): check VND amounts and local dates`), push `feat/money-date-rules`, open the PR with the body from `.orpus/templates/pr-body.md` marked owner-review, and send `[PR ready]`. Check: `orpus check <pr>`

---

## Notes

- TDD: every task of phases 1 to 5 writes and runs its tests red before the code.
- Test names contain no square brackets, and criteria run whole files, so no `-t` filter is needed.
- Every row of the tables in `design.md` has a test in contract revision 1.
- Probe 0.1, 2026-12-30: emulator from 05:37:32Z to 05:42:31Z, Pixel_API_36 (Android 16), debug APK built from main, Metro from a scratch copy outside the repository, zone changed with `adb shell cmd alarm set-timezone`. The app pid was 3876 before and after each step. Result: row A of the probe table; the design, the `android-app` spec and C28 stay as written. Raw lines from `adb logcat -s ReactNativeJS:V` (the logcat clock shows the device zone at write time):
  - `12-30 12:41:01.582  3876  3922 I ReactNativeJS: TBPROBE {"tag":"tick","t":1798609261574,"app":"active","off":-420,"local":"2026-12-30-12-41","cal":"Asia/Ho_Chi_Minh","intlDefault":"Asia/Ho_Chi_Minh","intlCal":"12/30/2026, 12:41","nfc":true,"nfcLen":10,"hermes":"object"}`
  - `12-29 21:41:11.627  3876  3922 I ReactNativeJS: TBPROBE {"tag":"tick","t":1798609271609,"app":"active","off":-420,"local":"2026-12-30-12-41","cal":"America/Los_Angeles","intlDefault":"America/Los_Angeles","intlCal":"12/29/2026, 21:41","nfc":true,"nfcLen":10,"hermes":"object"}`
  - `12-29 21:41:36.277  3876  3922 I ReactNativeJS: TBPROBE {"tag":"appstate-background","t":1798609296271,"app":"background","off":-420,"local":"2026-12-30-12-41","cal":"America/Los_Angeles","intlDefault":"America/Los_Angeles","intlCal":"12/29/2026, 21:41","nfc":true,"nfcLen":10,"hermes":"object"}`
  - `12-29 21:41:47.872  3876  3922 I ReactNativeJS: TBPROBE {"tag":"appstate-active","t":1798609307748,"app":"active","off":-420,"local":"2026-12-30-12-41","cal":"America/Los_Angeles","intlDefault":"America/Los_Angeles","intlCal":"12/29/2026, 21:41","nfc":true,"nfcLen":10,"hermes":"object"}`
  - `12-29 21:41:57.788  3876  3922 I ReactNativeJS: TBPROBE {"tag":"tick","t":1798609317776,"app":"active","off":-420,"local":"2026-12-30-12-41","cal":"America/Los_Angeles","intlDefault":"America/Los_Angeles","intlCal":"12/29/2026, 21:41","nfc":true,"nfcLen":10,"hermes":"object"}`
- Probe 0.1, debug banner: the warning behind "Open debugger to view warnings" is the Expo dev client's `Cannot connect to Expo CLI.` with `URL: 10.0.2.2:8081` and `Error: undefined`, logged at the return from the background while Metro ran with `CI=1`. Not fixed here.
- Lead decision 0.2, 2026-12-30: the contract is proposed on base b5e6881 without waiting for standalone-test-build. When standalone-test-build merges, `origin/main` is merged into this branch and the `package.json`, `docs/setup.md`, `.dev/project.md` and `docs/context.md` hunks are rechecked before `[PR ready]`.
- Apply base: 8a76714a40ce8a662b238f2675527743d3b3bf48
- Mode: tdd
- Review: external
- Test command: npm test -- --maxWorkers=2 (Node 24.24.0 from .nvmrc)
- Companion skills: loaded none; not installed react-native-skills
- Divergence 1.1: `LocalMonth` leaves `src/app/i18n/formatMonth.ts` for `src/shared/rules/localDate.ts` in this task, still as the `{ year, month }` object, because `src/platform/clock.ts` imports it and the boundary test forbids that import. Task 3.1 replaces it with the branded string.
- Divergence 1.1: `src/app/appConfig.test.ts` also imported the old strings path and is updated. The boundary test file holds a second test, "defines Language, LocalMonth and Strings outside src/app".
- Probe 1.1: `src/platform/clock.ts:1`: import `LocalMonth` from `../app/i18n/formatMonth` again -> `keeps rules pure and src/app imported by nobody` fails

### Reconciliation: Phase 1 (2026-12-30)
**Planned tasks**: 1
**Completed**: 1
**Discovered tasks**: None
**Risks identified**: None
**Plan adjustments**: None. Typecheck and the full suite pass; no new TODO comment.

- Tests 2.1: the parser tables also hold the English analogues the criteria name ("the same with commas in en": `1,,234`, `045,000`, two trailing ₫, `VND`, a tab, a newline) and the reasons with outer spaces and a trailing ₫ (amount-reasons).
- Probe 2.1: `src/shared/rules/amount.ts:64`: `digits > ceilingDigits` becomes `>=` -> `applies the default and a given ceiling` fails
- Probe 2.2: `src/shared/rules/checkedMath.ts:6`: the operand check uses `Number.isFinite` -> `reports an unsafe operand before an overflow` fails
- Probe 2.3: `src/shared/rules/formatAmount.ts:11`: groups of four digits instead of three -> `round-trips in one language and is rejected in the other` fails

### Reconciliation: Phase 2 (2026-12-30)
**Planned tasks**: 3
**Completed**: 3
**Discovered tasks**: None
**Risks identified**: None
**Plan adjustments**: None. Typecheck and the full suite pass; no new TODO comment.
- Divergence 3.1: `LocalMonth` is now the branded string, so the interim `{ year, month }` object moves to `CalendarMonth` in `src/platform/clock.ts` until task 3.2 (formatMonth takes `LocalMonth`) and task 5.1 (`localToday` replaces `currentLocalMonth`) remove it. `parseLocalMonth` returns `invalid-date` for month 00 or 13 and `malformed` for a bad form, as `parseLocalDate` does.
- Probe 3.1: `src/shared/rules/localDate.ts:17`: the leap year drops the 400-year rule -> `accepts Gregorian dates and gives a reason for the rest` fails
- Divergence 3.2: the three earlier formatMonth tests keep their names with `LocalMonth` inputs; the number check becomes the `parseLocalMonth` check. `currentLocalMonth` now returns a `LocalMonth`, so `src/platform/clock.test.ts` and the clock mock in `src/app/App.test.tsx` use month strings, and `CalendarMonth` is gone. Task 5.1 replaces `currentLocalMonth` and task 5.4 the App mock.
- Probe 3.2: `src/shared/rules/formatMonth.ts:24`: the month is read from `slice(6, 7)` -> `names all 12 months in both languages and rejects others` fails

### Reconciliation: Phase 3 (2026-12-30)
**Planned tasks**: 2
**Completed**: 2
**Discovered tasks**: None
**Risks identified**: None
**Plan adjustments**: None. Typecheck and the full suite pass; no new TODO comment.
- Tests 4.1: `checkEntryKind` returns `unknown-kind` for any other text (transfer, empty, `Expense`); `checkDescription` returns the text unchanged in both results.
- Probe 4.1: `src/shared/rules/entry.ts:46`: the count skips NFC -> `limits a description to 100 code points after NFC without changing it` fails

### Reconciliation: Phase 4 (2026-12-30)
**Planned tasks**: 1
**Completed**: 1
**Discovered tasks**: None
**Risks identified**: None
**Plan adjustments**: None. Typecheck and the full suite pass; no new TODO comment.
- Divergence 5.1: the jest `testPathIgnorePatterns` entry of task 5.2 lands here, so that `npm test` stays green at this commit without the zone variables; task 5.2 adds `posttest` and the runner. `src/platform/locale.test.ts` is added for `deviceTimeZone`. App reads `monthOf(localToday())` until task 5.4, and its clock mock returns a `LocalDate`.
- Tests 5.1: the zone file has 3 tests (guard, with the zone argument, without it), each over 00:30 and 23:30 on 15 January and 21 May 2027. Since review item 6 it has 4: the unknown-zone fallback over the same times, and the runner expects 4.
- Probe 5.1: `src/platform/clock.ts:26`: the date is read from `toISOString()` -> `reads the local date at 00:30 and 23:30 with the zone argument` fails in all three zones
- Proof 5.2, scratch copy outside the repository with Node 24.24.0, each edit confirmed in the file before the run: baseline exit 0 with the zone line; `localToday` reading `toISOString().slice(0, 10)` exit 1 (the two local-date tests fail); the zone test file renamed exit 1; one `it.skip` exit 1 with "passed 2 tests, expected 3"; the America/Los_Angeles child with `TZ=UTC` exit 1 with the offset guard failing in that run; restored exit 0. A first attempt at the skip step used a GNU-only `sed` form that left the file unchanged on macOS; it was redone with `perl` and the edit checked.
- Probe 5.2: n/a by the task rule (no single test path; the code is a script outside the src area); the scratch proofs above break the script's inputs instead.
- Test change 5.3, after RED: the RED cleanup test asserted `jest.getTimerCount()` is 1 before unmount and 0 straight after it. React and the test renderer keep their own timers pending (with an empty hook: 3 after render, 4 after unmount, 0 once they run), so no code could pass it. The test now asserts a timer before unmount, then runs the pending timers after unmount and asserts 0: a hook that leaked its timeout re-arms it on that run. Checked: without `clearTimeout` the test fails with 1. The criterion's check, 0 timers after unmount and the subscription removed, is unchanged.
- Probe 5.3: `src/platform/useLocalToday.ts:34`: the refresh listens for `background` instead of `active` -> `refreshes today when the app returns to the foreground` fails
- Tests 5.4: the month test mocks `useLocalToday` with a state hook that the test moves from 2026-12-31 to 2027-01-01 inside `act`, so App re-renders as it would on the minute tick. `src/app/App.test.tsx` now mocks `useLocalToday`; its six tests keep their names.
- Probe 5.4: `src/app/App.tsx:15`: App keeps the first value of `useLocalToday()` in its own state -> `updates the shown month when local today moves to the next month` fails

### Reconciliation: Phase 5 (2026-12-30)
**Planned tasks**: 4
**Completed**: 4
**Discovered tasks**: None
**Risks identified**: The PR 4 tester shares this Mac, so Jest runs one file or one full run at a time with one worker; no test timed out.
**Plan adjustments**: None. Typecheck and `npm test -- --maxWorkers=1` pass (55 tests and the three zone runs); no new TODO comment.
- Docs 6.1: eight default rows in a new decision log section of `docs/context.md` dated 2026-12-30, each with the status "Default set by the coordinating agent, not an owner decision"; Pending decisions no longer asks to confirm the bound or the matrix. `TECHSTACK.md` lines 9, 13 and 24, `DATA_MODEL.md` (bound, and category codes checked in the rules and the repository, not in CHECK) and `docs/delivery.md:7` point to the recorded defaults. The `docs/setup.md` sentences were checked: `npm test --ignore-scripts -- <file>` and `npx jest <file>` run no zone run. Relative links: 67 checked, 0 missing. C27 prints `out-of-scope-untouched`.

### Gates before PR 4 merges (head 9cd7d56, Node 24.24.0, npm 11.21.3)
- Naming: `standard.cjs test` passed; branch and title check exit 0; 13 commit subjects, 0 failed.
- Prototype digest matches README: 16b5e7742ff9433f4f28b6e631a9521f54e75a0881b482b4cdef2ad2c8310f54.
- `dev-spec.js validate` exit 0 (5 specs, 0 failed).
- `npm ci` exit 0, `package-lock.json` unchanged. `npm run typecheck` exit 0. `npx tsc --showConfig` contains `"strict": true`.
- `npm test -- --maxWorkers=1` and `npm test -- --ci --maxWorkers=1` exit 0: 55 tests, then the three zone runs and the zone line. One worker because the PR 4 tester shares this Mac; no test timed out.
- The 27 test criteria pass by file and name; the command criteria zone-runs, zone-runs-ci-form, typecheck-local, strict-mode and out-of-scope-untouched pass.
- zone-runs-catch-utc and zone-runs-count-and-guard, scratch copy with `npm ci`: baseline 0; UTC fault 1; renamed file 1; `it.skip` 1 with the count message; LA child in UTC 1 with the guard failing; restored 0.
- Not run: `npm run android:prebuild`, `npm run android:build`, `npm run android:verify`, clock-refresh-on-device, clock-zone-change-foreground-on-device (no Gradle or emulator for this worker), and ci-typecheck-and-test (no push yet).
- Rerun all gates on the head after `origin/main` with PR 4 is merged in (task 0.2).

- Merge 0.2, 2026-12-30: `origin/main` at d9791d7 (standalone-test-build, PR 4) merged with no conflict as c6b4631. Rechecked by hand: `package.json` keeps PR 4's `android:build` and `android:verify` scripts and this change's `posttest` and Jest `testPathIgnorePatterns`; `docs/setup.md` keeps the zone-run sentences and PR 4's two-APK, test-APK and backup sections; `.dev/project.md` keeps the new Architecture paragraph and PR 4's build-command rows; `docs/context.md` keeps PR 4's four decision rows (with the pending APK publishing decision unchanged) before the provisional-defaults section.
- Gates 6.2 on the merged head a075355 (Node 24.24.0, npm 11.21.3, 2 Jest workers): naming test, branch and title, 16 subjects with 0 failed; prototype digest matches; `dev-spec.js validate` 5 specs, 0 failed; `npm ci` exit 0 with the lockfile unchanged; typecheck exit 0; `"strict": true`; `npm test` and `npm test -- --ci` exit 0 with 67 tests and the zone line; 27 test criteria and 5 command criteria pass; zone runner proof after `npm ci` in a scratch copy: baseline 0, UTC fault 1, renamed 1, skip 1, LA in UTC 1, restored 0. Not run: Android prebuild, build and verify, and the two device criteria (no Gradle or emulator for this worker); the CI criterion runs after the push.
- Task 6.3 stays unticked here: `commit-task.js` does not tick a task in an archived list, and a checkbox is not ticked by hand. The push, the PR, CI on the head and `[PR ready]` follow the archive; their results are in the PR and the `[PR ready]` message.

### Review round 1 on PR 5 (FIX-FIRST at 2ea3ccd, 8 items, 2026-12-30)
- Item 1: `localToday` parses the Intl reading inside the `try` and uses the local getters when it gives no valid date; the minute timer schedules the next minute before it refreshes. New tests: "falls back to the local getters when Intl gives no usable date" (clock) and "keeps the minute timer running after a reading fails" (hook). Both failed on the old code.
- Item 2: the outer spaces and the trailing ₫ are removed with an index loop. New test "reads a long paste of spaces without a slowdown": 50,000-space pastes with a 1 s bound; the old code took 17.3 s on the first row, the new code 34 ms for all eight. Test change after RED: the row `1` + 50,000 NBSP + `₫` expected `malformed`, but lead decision 1 removes one trailing ₫ and every space before it, so it is 1, as the old code also gave; the RED run had stopped at the time bound of the first row.
- Item 3: the date test accepts the last day of each month of 2027 and 2028-02-29 and rejects the day after each.
- Item 4: `1234.567` (vi) and `1234,567` (en) are `malformed` rows.
- Item 5: the cleanup test runs two minute ticks before unmount.
- Item 6: the zone file checks the unknown-zone fallback at 00:30 and 23:30; 4 tests per zone.
- Item 7: the runner requires 4 passed of 4 total tests.
- Item 8: new test "reads today again when its effect starts, after a midnight that passed during the first render".
- Scratch proof, a copy outside the repository: each named fault was put in its file, the edit confirmed, and the new test failed: the old timer order (1), the old parse after the `try` (1), only April with 30 days, August with 30 days, a 31-day month taking day 32 (3), four digits before a group (4), a cleanup that clears only the first timeout (5), a fallback reading the UTC date (6, runner exit 1), a skipped guard with an added empty test (7, runner exit 1 with "passed 4 of 5"), no refresh when the effect starts (8). The restored copy passed.
- No dependency, `app.json` or native file changed.

Verified: Incomplete e0611b3 `npm test -- --maxWorkers=1` - only task 6.3 (push, PR and CI) is open; the last run passed after review round 1
