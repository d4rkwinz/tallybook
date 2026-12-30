# Proposal: Contain the device zone and fix the storage boundary of the empty Ledger

**Status**: approved

## Summary

Export one `readToday()` from `src/platform` that reads today with the device zone and treats a failing zone reading as no zone, make `localToday` try the default zone of `Intl` before the `Date` getters, and replace the App test's ban on every SQLite package with a boundary that stays true after entry-storage adds `expo-sqlite`. This change follows PR 5 and merges before entry-storage (merge critique F1 to F4).

## Motivation

- **F1, collision.** "opens no database and renders no control" fails on any package named like `sqlite` in `package.json` and on any `from '...sqlite...'` in `src` or `index.ts` (`src/app/App.test.tsx:120-133`). entry-storage adds `expo-sqlite` and its accepted contract may change no existing test, so the two cannot both merge. The rule the test protects is narrower: the empty Ledger opens no database (`.dev/specs/android-app/spec.md:93-95`).
- **F2, two zone sources.** `readToday` is private to the hook (`src/platform/useLocalToday.ts:10-12`). A save path that calls `localToday` with no zone reads the default zone of `Intl`, not the device zone, so the screen and the save would use different sources.
- **F3, uncontained error.** `deviceTimeZone()` (`src/platform/locale.ts:9-11`) is called outside the only `try` on the path (`src/platform/clock.ts:23-30`). If it throws, the first render of `App` throws, and a minute tick rejects; the test "keeps the minute timer running after a reading fails" expects that rejection (`src/platform/useLocalToday.test.tsx:139-151`).
- **F4, stale fallback.** For a rejected zone, `localToday` goes straight to the `Date` getters (`src/platform/clock.ts:32-43`), which the PR 5 device probe found keep the old zone until a restart, while the default zone of `Intl` was live.

## Requirements

### Problem Statement
The empty-Ledger test blocks entry-storage, and the clock has one private zone reader, an uncaught zone error and a fallback to the one source known to go stale.

### Target Users
The builder of entry-storage, who injects `readToday`; the tester and reviewer, who check the boundary and the clock; the person using the app, who gets an app that opens and the right month after a zone change.

### User Stories
1. As the builder of entry-storage, I want the empty-Ledger test to forbid opening storage, not having it, so that adding `expo-sqlite` changes no existing test.
2. As the builder of entry-storage, I want one exported function that reads today with the device zone, so that the save path and the screen use the same zone source.
3. As a person using the app, I want the app to open and keep its month current even if the zone source fails, so that one bad reading cannot stop it.
4. As a person using the app, I want a rejected zone to fall back to the live default zone before the stale getters, so that the month stays right after travel.

### Success Criteria
- [ ] No non-test file under `src/app` or `src/features` imports `src/data`, `expo-sqlite` or another database package in any import form, `index.ts` imports none statically, and the Ledger still renders no button, link or text input
- [ ] The boundary check flags each import form of `src/data` and of a database package, and does not flag lookalike paths
- [ ] Two calls of `readToday()` with a zone change between them return different dates
- [ ] An error of `deviceTimeZone()` makes `readToday()` use no zone instead of throwing
- [ ] `App` renders the month when `getCalendars()` throws on the first render
- [ ] A minute tick whose zone reading throws rejects nothing, and the next tick still publishes the new date
- [ ] `localToday` tries the given zone, then the default zone of `Intl`, then the getters

### Constraints
- Keep the name "opens no database and renders no control" and its three no-control assertions (brief).
- `useLocalToday` keeps its behavior on foreground, midnight, clock and zone change; its other tests do not change.
- `src/platform/clock.zones.test.ts` keeps exactly 4 tests (`scripts/jest-time-zones.cjs:10-11`).
- `localToday` keeps its signature; the getters' RangeError for a year out of range stays as it is (`src/platform/clock.ts:39-41`).
- No dependency, `app.json`, native, workflow or `docs/context.md` change (brief). No emulator criterion.
- Jest runs with `--maxWorkers=1` on this machine while entry-storage is being built (brief).

### Open Questions
- Should the storage boundary also follow imports transitively from `index.ts`, so that a module in `src/platform` or `src/shared` that imports `src/data` also fails, or stay the direct-import check of `src/app`, `src/features` and `index.ts` that the brief names?
  - If transitive: the scanner walks relative specifiers from `index.ts` through `src` and fails on reaching `src/data` or a database package — `index.ts:1-3`, `src/shared/rules/boundary.test.ts:25-31`; entry-storage must then keep `src/data` unreachable from `index.ts` until record-entry.

## Scope

### In Scope

- `src/platform/today.ts` (new): exported `readToday()` with the contained zone error (F2, F3).
- `src/platform/useLocalToday.ts`: uses `readToday` (F2).
- `src/platform/clock.ts`: fallback order of `localToday` (F4).
- `src/testing/storageImports.ts` (new, test-only): the import scanner (F1).
- Existing tests that change, and why:
  - `src/app/App.test.tsx`, "opens no database and renders no control": the `package.json` package-name assertion and the `from '...sqlite...'` import assertion are replaced by the scanner. Reason: they forbid storage code anywhere, which entry-storage must add; the boundary forbids only the Ledger opening it. The name and the no-control assertions stay.
  - `src/platform/useLocalToday.test.tsx`, "keeps the minute timer running after a reading fails": it now expects the failing tick to resolve instead of rejecting with "zone read failed". Reason: F3 catches the error in `readToday`. The name and the later-date check stay.
  - No other existing test changes. `clock.test.ts` "falls back to the local getters for an unknown zone" still passes, because in a Jest process the default zone of `Intl` and the getters share `TZ`; its name now describes the end result, not the path.
- New test files: `src/platform/today.test.ts`, `src/app/App.zoneError.test.tsx`, `src/platform/clock.order.test.ts`, `src/testing/storageImports.test.ts`.
- Spec delta for `android-app`: scenario "No storage or entry actions" (storage code may exist, the empty Ledger does not open it; record-entry changes it later), a failure scenario for the boundary, and the requirement "Today in the device zone".

### Out of Scope

- Everything else in the critique (F5 PR body, F6 release-bundle check) and `docs/context.md`.
- Any dependency, `app.json`, native, Gradle or workflow change; any emulator run.
- Containing the getters' RangeError for an out-of-range year.
- Wiring `readToday` into storage: entry-storage does that.

## Affected Areas

| Area | Impact |
|------|--------|
| `src/platform/today.ts` | New: `readToday()` |
| `src/platform/useLocalToday.ts` | Private reader removed, uses `readToday` |
| `src/platform/clock.ts` | Default zone of `Intl` tried before the getters |
| `src/testing/storageImports.ts` | New test-only scanner |
| `src/app/App.test.tsx` | Database assertions replaced by the boundary |
| `src/platform/useLocalToday.test.tsx` | Failing-tick test expects no rejection |
| `.dev/specs/android-app/spec.md` | At archive: modified "Empty Ledger on launch", added "Today in the device zone" |

## Dependencies

- PR 5 merged (base 84ec183). entry-storage rebases on this change.

## Risks

| Risk | Mitigation |
|------|------------|
| A module outside `src/app` and `src/features` imports `src/data`, and the Ledger reaches it transitively | Outside the boundary as briefed; Open Question above |
| The regular-expression scanner misses a specifier built at run time | Accepted; the code uses literal specifiers, and the limit is stated in the scanner |
| `src/testing/` is not a layer in `ARCHITECTURE.md` | Test-only and never imported from `index.ts`, so never bundled; named in the PR body |
| The two `command` criteria assume Jest `--verbose` prints `✓ <name>`, which is not verified (no `node_modules` in this worktree yet) | Checked on an existing test after `npm ci`, before `orpus contract propose`; the `contains` text is adjusted if needed |
| Editing two existing test files | Each edited test keeps its name, and every new behavior also has a test in a new file; the criteria for the edited tests use kind `command`, so they pin no file hash |

## Decision Rationale (WHY)

### Why a new `src/platform/today.ts`, a test-only scanner and a fallback chain in `localToday`?

**Context:** entry-storage needs a test change it may not make, and a zone reader it cannot import; the clock has an uncaught error and a stale fallback.
**Decision:** `readToday()` lives in its own platform module, so `clock.ts` stays free of Expo and the zone runs stay untouched, and a new test file can cover it. The zone error is caught in `readToday`, the one place both the first render and the ticks pass through. `localToday` gains one extra `Intl` attempt in the default zone. The boundary is a small test-only module so a new test can probe each import form; `src/shared/rules/boundary.test.ts` uses the same scanning approach.
**Alternatives:** export `readToday` from `useLocalToday.ts` (a save path would import a React hook module); catch the error in `deviceTimeZone()` (it would hide the failure from `locale.test.ts` and from any other caller); keep the scanner inline in `App.test.tsx` (no way to probe it without a real bad import in the tree); follow imports transitively (stronger, but beyond the brief; left as an Open Question).
**Trade-offs:** one new folder for test helpers; a regex scan with known limits; the getters' out-of-range RangeError stays uncaught.
