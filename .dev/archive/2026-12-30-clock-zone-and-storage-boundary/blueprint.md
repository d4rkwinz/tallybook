# Architecture Blueprint: clock-zone-and-storage-boundary

## Design Summary

Move the hook's private `readToday` into `src/platform/today.ts`, export it and catch a zone error there; make `localToday` try the default zone of `Intl` before the getters; and replace the package and import assertions of the App test with a test-only scanner that checks `src/app`, `src/features` and `index.ts` for imports of `src/data` and database packages.

## File Blueprint

### Files to CREATE

| File | Purpose | Phase |
|------|---------|-------|
| `src/platform/today.ts` | `export function readToday(): LocalDate`: `localToday(new Date(), zoneOrUndefined())`, where a throw of `deviceTimeZone()` gives `undefined` | 1 |
| `src/platform/today.test.ts` | Zone change between two calls; zone error counts as no zone | 1 |
| `src/app/App.zoneError.test.tsx` | `App` renders the month when `getCalendars()` throws on the first render | 1 |
| `src/platform/clock.order.test.ts` | Order of the three sources in `localToday` | 2 |
| `src/testing/storageImports.ts` | Test-only helpers: `sourceFiles(dir)` and `storageImports(file, source, { dataDirectory, staticOnly })`, returning the offending specifiers | 3 |
| `src/testing/storageImports.test.ts` | Probes for every import form, lookalike paths and static-only mode | 3 |

### Files to MODIFY

| File | Modifications | Phase |
|------|---------------|-------|
| `src/platform/useLocalToday.ts` | Import `readToday` from `./today`; delete the private copy and the `localToday`/`deviceTimeZone` imports | 1 |
| `src/platform/useLocalToday.test.tsx` | "keeps the minute timer running after a reading fails": the failing tick resolves; the next tick still publishes the new date. Name unchanged | 1 |
| `src/platform/clock.ts` | `localToday`: `intlDate(now, timeZone) ?? (timeZone !== undefined ? intlDate(now, undefined) : undefined)`, then the getters | 2 |
| `src/app/App.test.tsx` | "opens no database and renders no control": the `package.json` and `from '...sqlite...'` assertions are replaced by `storageImports` over every non-test file under `src` outside `src/data` (all forms) and `index.ts` (static only); the no-control assertions and the name stay | 3 |

## Data Model and Interface Changes

- New export `readToday(): LocalDate` from `src/platform/today.ts`. entry-storage injects it.
- `localToday(now, timeZone)` keeps its signature; only the fallback order changes.
- No schema, dependency, `app.json`, native or workflow change.

## Errors and Edge Cases

- `deviceTimeZone()` throws: `readToday()` uses no zone, so `Intl`'s default zone, then the getters. First render and ticks do not throw for this reason.
- The given zone is rejected by `Intl` (RangeError) or gives unusable parts: the default zone of `Intl` is tried, then the getters.
- No zone given: the default zone of `Intl` is tried once (no duplicate call), then the getters.
- The getters give a year outside 0001-9999: `localToday` still throws a RangeError, as today (`src/platform/clock.ts:39-41`). This change does not contain that error; it is not reachable on a device clock in range.
- The scanner is a regular-expression scan: a specifier built at run time (a template literal or a variable) is not found. A type-only import of `src/data` counts as an import.

## Testing

- `src/platform/today.test.ts` (unit, mocks `./locale`, fake timers): at 2027-05-21T13:00:00Z, two calls with Asia/Ho_Chi_Minh then Pacific/Kiritimati return 2027-05-21 then 2027-05-22; with `deviceTimeZone` throwing, `readToday()` does not throw and equals `localToday(new Date())`.
- `src/app/App.zoneError.test.tsx` (component): `expo-localization` mocked with `useLocales` returning `vi` and `getCalendars` throwing; system time 2026-12-15T12:00:00Z, so every zone gives December; `render(<App />)` resolves and "Tháng 12, 2026" is on the screen.
- `src/platform/useLocalToday.test.tsx` (hook): the existing failing-tick test now awaits `advance(60_000)` without rejection, then checks the later date as before.
- `src/platform/clock.order.test.ts` (unit, spy on `Intl.DateTimeFormat` that records `timeZone` of each construction and returns chosen parts): given zone usable → one construction with that zone; given zone throws a RangeError and default zone returns 2027-05-22 while the getters say 2027-05-21 → 2027-05-22, constructions `[zone, undefined]`; both unusable → getters date; no zone given → one default construction, then getters.
- `src/testing/storageImports.test.ts` (unit, string fixtures): flags `import x from '../data/db'`, `import '../../data'`, `export * from '../data/x'`, `import type { A } from '../data/types'`, `import('expo-sqlite')`, `require('expo-sqlite')`, `import { open } from 'expo-sqlite/next'` and the other database names; does not flag `../features/data-view`, `../platform/clock`, `react-native`, `expo-localization`; in static-only mode flags the static forms and not `import(...)` or `require(...)`.
- `src/app/App.test.tsx`: the boundary over the real tree finds nothing; the no-control assertions as before.
- Not checked: no emulator run; no import-graph walk, by decision.

## Implementation Phases

### Phase 1: Today in the device zone
**Tasks**:
- [ ] 1.1 Write `src/platform/today.test.ts`, then add `src/platform/today.ts` with `readToday()` and the contained zone error
- [ ] 1.2 Use `readToday` in `src/platform/useLocalToday.ts`; change the failing-tick test in `src/platform/useLocalToday.test.tsx` to expect no rejection
- [ ] 1.3 Add `src/app/App.zoneError.test.tsx` for the first render with a failing zone source

**Completion Criteria**: the three test files pass with `--maxWorkers=1`; `npm run typecheck` exits 0.

### Phase 2: Fallback order
**Tasks**:
- [ ] 2.1 Write `src/platform/clock.order.test.ts`, then change `localToday` in `src/platform/clock.ts`

**Completion Criteria**: `clock.order.test.ts`, `clock.test.ts` and the three zone runs pass.

### Phase 3: Storage boundary
**Tasks**:
- [ ] 3.1 Write `src/testing/storageImports.test.ts`, then `src/testing/storageImports.ts`
- [ ] 3.2 Replace the two database assertions of "opens no database and renders no control" in `src/app/App.test.tsx` with the scanner

**Completion Criteria**: both tests pass; a scratch file under `src/features` that imports `expo-sqlite` makes the App test fail (checked once, then removed).

## Risks and Mitigations

| Risk | Mitigation |
|------|------------|
| A module in `src/platform` or `src/shared` imports `src/data`, and the Ledger reaches it indirectly | Closed by the decision: the direct check covers every non-test file under `src` outside `src/data` |
| The scanner misses a specifier built at run time | Accepted: the codebase uses literal specifiers; stated in the scanner's comment |
| `src/testing/` is a folder that `ARCHITECTURE.md` does not list | Test-only, never imported by `index.ts`, so never bundled; named in the PR body |
| The `command` criteria expect `✓ <name>` in Jest verbose output, which is not verified yet | Before `orpus contract propose`, run an existing test in that form after `npm ci` (no code needed) and adjust the `contains` text if the form differs; task 1.2 checks it again on the changed test |
| The App test and the hook test change, so the old assertions are gone | Both keep their names; each new behavior also has a test in a new file |

## Open Questions

- None. Decided in the lead review of 2026-12-30: no transitive walk; the direct check covers every non-test file under `src` except `src/data` itself, plus static imports of `index.ts` (recorded in `tasks.md` Notes and the spec delta).
