# Codebase Analysis: clock-zone-and-storage-boundary

Generated: 2026-12-30
Scope: F1 to F4 of the PR 5 merge critique. Replace the database assertions of the App test with a storage boundary that stays true after entry-storage, export `readToday` from `src/platform`, contain a failing zone reading, and give `localToday` a fallback to the default zone of `Intl` before the `Date` getters.

## Code Facts

- [Direct] Base is `main` at 84ec183 with PR 5 in it; the branch has no commit of its own — ran: `git rev-parse HEAD origin/main`
- [Direct] "opens no database and renders no control" fails on any package name matching `sqlite|realm|watermelondb|mmkv` in `package.json`, and on any `from '...sqlite...'` in `index.ts` or any non-test file under `src` — `src/app/App.test.tsx:120-133`
- [Direct] The same test asserts no button, no link and no `TextInput` on the Vietnamese Ledger — `src/app/App.test.tsx:135-139`
- [Direct] The spec scenario "No storage or entry actions" says no database is opened and no control adds, edits or navigates — `.dev/specs/android-app/spec.md:93-95`
- [Direct] A boundary scanner already exists for `src/shared/rules`: it reads specifiers after `from`, `import` and `require(`, and resolves relative ones against `src` — `src/shared/rules/boundary.test.ts:19-31`; its database pattern is `sqlite|realm|watermelondb|mmkv` — `src/shared/rules/boundary.test.ts:33`
- [Direct] No `src/data` directory exists; `src/app` holds `App.tsx` and `i18n/language.ts`, `src/features` holds `ledger/LedgerScreen.tsx` as non-test files — ran: `find src/features src/app -type f`
- [Direct] `index.ts` imports only `expo` and `./src/app/App` — `index.ts:1-3`
- [Direct] `readToday` is a private function of the hook: `localToday(new Date(), deviceTimeZone())` — `src/platform/useLocalToday.ts:10-12`; it is used for the initial state and for each refresh — `src/platform/useLocalToday.ts:15,21`
- [Direct] `deviceTimeZone()` returns `getCalendars()[0]?.timeZone ?? undefined` with no `try` — `src/platform/locale.ts:9-11`
- [Direct] The only `try` on the clock path is around the `Intl` reading inside `clock.ts` — `src/platform/clock.ts:23-30`; `deviceTimeZone()` is called outside it — `src/platform/useLocalToday.ts:11`
- [Direct] `localToday` tries the given zone once and then goes to the `Date` getters; the default zone of `Intl` is never tried when a zone was given — `src/platform/clock.ts:32-43`
- [Direct] `localToday` still throws a RangeError when the getters give a date outside 0001-9999 — `src/platform/clock.ts:39-41`
- [Direct] The test "keeps the minute timer running after a reading fails" expects the failing tick to reject with "zone read failed" — `src/platform/useLocalToday.test.tsx:139-151`
- [Direct] `useLocalToday.test.tsx` mocks `./locale`, so any module that imports `./locale` gets the mock — `src/platform/useLocalToday.test.tsx:7`
- [Direct] The only caller of `useLocalToday` is `App`; nothing else calls `localToday` or `deviceTimeZone` — searched: `grep -rn "localToday|deviceTimeZone|readToday|useLocalToday" src index.ts` (non-test files)
- [Direct] The zone runner requires exactly 4 tests in `src/platform/clock.zones.test.ts` — `scripts/jest-time-zones.cjs:10-11`; so the F4 test cannot be added to that file
- [Direct] `clock.test.ts` "falls back to the local getters for an unknown zone" passes a rejected zone and expects the machine-zone date — `src/platform/clock.test.ts:20-23`; in a Jest process the default zone of `Intl` and the getters use the same `TZ`, so it still passes after F4
- [Direct] The archived design says the save path SHALL read `localToday(new Date(), deviceTimeZone())` again — `.dev/archive/2026-12-30-money-date-rules/design.md:41`
- [Direct] The critique found that the entry-storage design calls the clock with no zone (F2), and that `getCalendars` throwing makes the first render of `App` throw (F3) — merge critique of PR 5, F2 and F3 (team notes, outside the repository)
- [Direct] CI job `typecheck-and-test` runs `npm test -- --ci`, which includes the zone runs — `.github/workflows/ci.yml:16-30`
- [Direct] No backlog integration — ran: `ls backlog` (no such directory)
- [Unknown] Does the Jest `--verbose` output on this repository print `✓ <test name>` for a passing test, as the two `command` criteria expect? — searched: `grep '"contains"'` in `.dev/archive/2026-12-30-money-date-rules/criteria.draft.json` (no prior criterion uses that form); not run, because the worktree has no `node_modules` yet

## Execution Flow

1. **Entry**: `index.ts`: registers `App`.
2. **Step**: `src/app/App.tsx:App`: calls `useLocalToday()` and formats the month.
3. **Step**: `src/platform/useLocalToday.ts:useLocalToday`: initial state from `readToday()`, a refresh when the effect starts, on each minute tick and on return to the foreground.
4. **Step**: `src/platform/useLocalToday.ts:readToday` (private): `localToday(new Date(), deviceTimeZone())`.
5. **Step**: `src/platform/locale.ts:deviceTimeZone`: reads `getCalendars()`; may throw in theory.
6. **Step**: `src/platform/clock.ts:localToday`: `Intl` in the given zone, else the `Date` getters.

## Affected Files

| File | Why |
|------|-----|
| `src/platform/today.ts` (new) | Exported `readToday()`, with the zone error contained (F2, F3) |
| `src/platform/useLocalToday.ts` | Uses `readToday` from `./today`; private copy removed (F2) |
| `src/platform/clock.ts` | Fallback order: given zone, default `Intl` zone, getters (F4) |
| `src/testing/storageImports.ts` (new) | Test-only scanner for imports of `src/data` and database packages (F1) |
| `src/app/App.test.tsx` | Package and import assertions replaced by the scanner (F1) |
| `src/platform/useLocalToday.test.tsx` | The failing-tick test expects no rejection (F3) |
| `.dev/specs/android-app/spec.md` | Through the delta: scenario "No storage or entry actions" and a new clock requirement (at archive) |

## Conventions to Follow

- Tests sit next to their code as `*.test.ts(x)` — `.dev/project.md` Testing; e.g. `src/platform/clock.test.ts`.
- Boundary scans use `readdirSync` walks and relative-path resolution against `src` — `src/shared/rules/boundary.test.ts:7-31`.
- Fake timers and `jest.setSystemTime` for clock tests — `src/platform/useLocalToday.test.tsx:28-31`.
- Platform modules wrap device APIs; `src/shared/rules` stays pure — `.dev/project.md` Architecture.

## Tests Covering the Flow

- `src/app/App.test.tsx`: Ledger text per language, and "opens no database and renders no control".
- `src/app/App.month.test.tsx`: month label follows `useLocalToday`.
- `src/platform/useLocalToday.test.tsx`: foreground, midnight, clock and zone change, cleanup, effect re-read, failing reading.
- `src/platform/clock.test.ts`: machine zone, explicit zone, unknown zone, unusable `Intl` reading.
- `src/platform/clock.zones.test.ts`: the three zone runs (exactly 4 tests).
- `src/platform/locale.test.ts`: `deviceTimeZone` reads the first calendar at each call.
- `src/shared/rules/boundary.test.ts`: pure rules, nothing imports `src/app`.
