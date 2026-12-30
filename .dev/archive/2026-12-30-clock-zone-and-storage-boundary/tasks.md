# Tasks: clock-zone-and-storage-boundary

## Progress: [9/9]

## 1. Today in the device zone

- [x] 1.1 Write `src/platform/today.test.ts` ("reads today again with the device zone at each call", "counts a failing zone reading as no zone"), then add `src/platform/today.ts` exporting `readToday()`, which catches an error of `deviceTimeZone()` and passes no zone to `localToday` · Test: `src/platform/today.test.ts`
- [x] 1.2 Import `readToday` from `./today` in `src/platform/useLocalToday.ts` and delete its private copy; change "keeps the minute timer running after a reading fails" in `src/platform/useLocalToday.test.tsx` so the failing tick resolves and the next tick still publishes the new date (name unchanged). The word `rejects` must not remain anywhere in that file, comments included: criterion `tick-zone-error-no-rejection` greps for it. Change no other test of the file (criterion `edited-tests-keep-their-other-lines`). Run the criterion command once and confirm the output holds `✓ <name>` · Test: `src/platform/useLocalToday.test.tsx`
- [x] 1.3 Add `src/app/App.zoneError.test.tsx` ("opens the Ledger when the zone reading fails on the first render"): `getCalendars` throws, `useLocales` gives `vi`, system time 2026-12-15T12:00:00Z, and the Ledger shows "Tháng 12, 2026" · Test: `src/app/App.zoneError.test.tsx`
- [x] 1.4 Add `src/platform/useLocalToday.zoneError.test.tsx` ("a minute tick whose zone reading throws resolves and the next tick publishes the new date"): fake timers, `deviceTimeZone` throws during one minute tick, advancing 60 s resolves without rejecting, then after the clock moves two days the next tick publishes the later date · Test: `src/platform/useLocalToday.zoneError.test.tsx`
- [x] 1.5 Add `src/platform/useLocalToday.today.test.tsx` ("reads today only through readToday at mount, foreground and each minute tick"): mock `readToday` of `./today` to return chosen dates, and mock `localToday` and `deviceTimeZone` to throw; the hook returns the mocked values at mount, on return to the foreground and on a minute tick · Test: `src/platform/useLocalToday.today.test.tsx`

## 2. Fallback order

- [x] 2.1 Write `src/platform/clock.order.test.ts` ("tries the given zone, then the default zone of Intl, then the Date getters"), then change `localToday` in `src/platform/clock.ts` to try `intlDate(now, timeZone)`, then `intlDate(now, undefined)` when a zone was given, then the getters. Leave `clock.test.ts` and `clock.zones.test.ts` unchanged (the zone runner needs exactly 4 tests there) · Test: `src/platform/clock.order.test.ts`

## 3. Storage boundary

- [x] 3.1 Write `src/testing/storageImports.test.ts` ("finds every import form of src/data and of a database package outside src/data, and only static ones in static mode"), then add `src/testing/storageImports.ts` with `sourceFiles` and `storageImports`. `storageImports` returns nothing for a file inside `src/data`, and flags the import forms from files in `src/app`, `src/features`, `src/platform` and `src/shared`. The test also covers a multi-line import, `expo-sqlite/next`, `node:sqlite` and `../../data/x` from `src/features/ledger` (flagged), a comment or a plain string that only names `expo-sqlite` (not flagged), findings that name the file and the specifier, and `.js` and `.jsx` files (scanned). The helper is itself a non-test file under `src`, so it holds no import specifier of `src/data` or of a database package, not even in a comment · Test: `src/testing/storageImports.test.ts`
- [x] 3.2 In `src/app/App.test.tsx`, replace the `package.json` and `from '...sqlite...'` assertions of "opens no database and renders no control" with `storageImports` over every non-test file under `src` outside `src/data` (so `src/app`, `src/features`, `src/platform`, `src/shared` and `src/testing`) and, in static-only mode, `index.ts`; no walk of the import graph (owner decision, see Notes); keep the name and the three no-control assertions, and change no other test of the file. The file must contain `storageImports` and must no longer contain the text `package.json`, as criterion `ledger-storage-boundary` greps · Test: `src/app/App.test.tsx`
- [x] 3.3 Before `[PR ready]`, run the cases of criterion `storage-boundary-catches-real-imports` once in a scratch copy of the head outside the repository (node_modules linked): the six bad files fail the App test naming file and specifier, and the three allowed cases (including the entry-storage gate in `index.ts`) pass. Then run the command of `scope-existing-tests-and-files` on the pushed head and read `git diff -U0 origin/main...HEAD` of the two edited test files for `edited-tests-keep-their-other-lines` · Test: `src/app/App.test.tsx`

---

## Notes

- Owner decision on the proposal's Open Question (lead review, 2026-12-30): no transitive walk. The direct check covers more instead: no non-test file under `src`, except files in `src/data` itself, imports `src/data` or a database package, and `index.ts` imports none statically. A database package may be listed in `package.json`. record-entry opens the rule for the composition root.

- Run Jest with `--maxWorkers=1` and Node 24.24.0 (`.nvmrc`) while entry-storage is being built on the same machine.
- Before the PR: `npm run typecheck`, `npm test` (with the zone runs), `node .github/pr-naming/standard.cjs check --branch 'fix/clock-zone-and-storage-boundary' --title '<title>'`, and `shasum -a 256 prototype/lam-dem.html` against the README.
- The spec delta merges into `.dev/specs/android-app/spec.md` at archive.
- Fault probes (scratch copy outside the repository): the six bad imports of `storage-boundary-catches-real-imports` each fail the App boundary test naming file and specifier, and the three allowed cases pass; `readToday` without the catch fails four tests (`counts a failing zone reading as no zone`, `opens the Ledger when the zone reading fails on the first render`, `keeps the minute timer running after a reading fails`, `a minute tick whose zone reading throws resolves and the next tick publishes the new date`); `localToday` without the default zone of `Intl` fails `tries the given zone, then the default zone of Intl, then the Date getters`; the old hook fails both new hook test files.

Verified: Complete 82c9a97 `npm test -- --maxWorkers=2`
