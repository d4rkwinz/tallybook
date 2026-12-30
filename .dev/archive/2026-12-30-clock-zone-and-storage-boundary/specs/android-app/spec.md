# Delta for Android App

## ADDED Requirements

### Requirement: Today in the device zone
The platform SHALL export one function, `readToday()` from `src/platform/today.ts`, that reads local today for the current instant with the zone `deviceTimeZone()` reports at that call. `useLocalToday` SHALL read today only through `readToday()`, and a save path SHALL be able to inject the same function. An error thrown by `deviceTimeZone()` SHALL be caught in `readToday()` and count as no zone, so the first render of the app works and a minute tick rejects nothing. `localToday(now, zone)` SHALL try the given zone first, then the default zone of `Intl`, and only then the `Date` getters; with no zone given it SHALL try the default zone of `Intl` and then the getters.

#### Scenario: Zone change between two calls
- WHEN the instant is 2027-05-21T13:00:00Z and `deviceTimeZone()` reports Asia/Ho_Chi_Minh for the first call of `readToday()` and Pacific/Kiritimati for the second
- THEN the first call returns 2027-05-21 and the second returns 2027-05-22

#### Scenario: Zone reading fails
- WHEN `deviceTimeZone()` throws during a call of `readToday()`
- THEN `readToday()` throws nothing and returns the same date as `localToday(now)` with no zone

#### Scenario: First render with a failing zone source
- WHEN `getCalendars()` throws and the app opens in Vietnamese at 2026-12-15T12:00:00Z
- THEN the Ledger shows "Tháng 12, 2026" and the render throws nothing

#### Scenario: Minute tick with a failing zone source
- WHEN the app is open and the zone reading of one minute tick throws
- THEN that tick rejects nothing, the next tick is still scheduled, and a later tick publishes the new date

#### Scenario: Minute tick resolves and the clock moves on
- WHEN fake timers run, `deviceTimeZone()` throws during one minute tick, and the clock then moves two days
- THEN advancing 60 s resolves without rejecting, and the next tick publishes the later date

#### Scenario: Hook reads only through readToday
- WHEN `readToday` of `./today` is mocked to return chosen dates, and `localToday` and `deviceTimeZone` are mocked to throw
- THEN `useLocalToday` returns the mocked values at mount, on return to the foreground and on a minute tick

#### Scenario: Given zone first
- WHEN `localToday` gets a zone that gives a usable date
- THEN it returns that date and reads neither the default zone of `Intl` nor the getters

#### Scenario: Default zone of Intl second
- WHEN the given zone is rejected or gives no usable date, and the default zone of `Intl` gives a usable date that differs from the getters date
- THEN `localToday` returns the date of the default zone of `Intl`

#### Scenario: Getters last
- WHEN neither the given zone nor the default zone of `Intl` gives a usable date
- THEN `localToday` returns the date of the `Date` getters

## MODIFIED Requirements

### Requirement: Empty Ledger on launch
The system SHALL open on the Ledger screen in its empty state. It SHALL show the app mark and the month of the device's local today, the Spent label with a zero amount in ₫, and the empty-history message. It SHALL use the Lam Đêm roles: a white canvas, #162235 main text and a #10213D summary with white amounts and #D2DEEF labels. Local today SHALL be the calendar date in the device time zone, never a UTC date. The platform clock SHALL read it again when the app returns to the foreground and at least once a minute while the app is open, so that local midnight, a clock change and a time zone change show within 60 s (`DATA_MODEL.md` Money and time, lead decision 4). Storage code MAY exist in `src/data` and a database package MAY be a dependency, but the empty Ledger SHALL NOT open it: no non-test file under `src` outside `src/data` (this covers `src/app`, `src/features`, `src/platform`, `src/shared` and every other folder of `src`) SHALL import `src/data`, `expo-sqlite` or another database package, and `index.ts` SHALL import none of them statically. The check is a direct-import check, with no walk of the import graph. record-entry opens this rule for the composition root when it adds the first entry action.

#### Scenario: Vietnamese empty Ledger
- WHEN the app opens on a device in Vietnamese in December 2026
- THEN the screen shows "Tháng 12, 2026", "Đã chi", "0 ₫" and "Không có giao dịch." and no English text

#### Scenario: English empty Ledger
- WHEN the app opens on a device in English in December 2026
- THEN the screen shows the English month label, "Spent", "0 ₫" and the English empty-history message (the drafts "December 2026" and "No transactions." until the copy is approved), and no Vietnamese text

#### Scenario: Month follows the local clock
- WHEN the clock adapter reports a local date of 2027-05-21
- THEN the month label reads "Tháng 5, 2027" in Vietnamese and "May 2027" in English

#### Scenario: Month changes when local today moves on
- WHEN the Ledger shows December 2026 and local today becomes 2027-01-01
- THEN the month label reads "Tháng 1, 2027" in Vietnamese and "January 2027" in English without a restart

#### Scenario: Refresh on foreground
- WHEN the app returns to the foreground after the local date changed
- THEN the clock publishes the new date at once

#### Scenario: Midnight while open
- WHEN the app is open from 23:59:30 local time
- THEN the old date holds at 23:59:59 and the new date is published by 00:00:01

#### Scenario: Clock or zone change while open
- WHEN the clock moves forward, the clock is set back a day, or the device time zone changes so that the local date differs, while the app is open and no event arrives
- THEN the clock publishes the new date within 60 s

#### Scenario: Local date, not UTC
- WHEN the device clock is 00:30 local time in Asia/Ho_Chi_Minh or Pacific/Kiritimati, or 23:30 local time in America/Los_Angeles
- THEN local today is the local calendar date, which differs from the UTC date at that instant

#### Scenario: No storage or entry actions
- WHEN the empty Ledger is shown
- THEN no control on the screen adds, edits or navigates, and the Ledger opens no database: no non-test file under `src` outside `src/data` (including `src/app`, `src/features`, `src/platform` and `src/shared`) imports `src/data`, `expo-sqlite` or another database package, and `index.ts` imports none of them statically. Storage code may exist in `src/data`. The add action is deferred to M1, and record-entry changes this scenario

#### Scenario: Storage import found
- WHEN a non-test file under `src` outside `src/data`, for example in `src/platform` or `src/shared`, imports `src/data` or a database package by a static, side-effect, re-export, type-only, dynamic or `require` import, or `index.ts` imports one statically
- THEN the boundary check fails and names the file and the specifier

#### Scenario: Storage code inside src/data
- WHEN a non-test file under `src/data` imports `expo-sqlite` or another file of `src/data`
- THEN the boundary check does not flag it

#### Scenario: Forms and lookalikes the boundary reads
- WHEN a non-test `.ts`, `.tsx`, `.js` or `.jsx` file under `src` outside `src/data` holds a multi-line import of a database package, an import of `expo-sqlite/next` or `node:sqlite`, or an import of `../../data/x` from `src/features/ledger`, or only a comment or a plain string that names `expo-sqlite`
- THEN the boundary check flags each import, naming the file and the specifier, and does not flag the comment or the plain string

#### Scenario: Real files in a scratch copy
- WHEN one of these files is added at a time to a scratch copy of the head: `src/platform/zz.ts` with `import "expo-sqlite"`, `src/shared/zz.ts` with `export * from "../data/zz"`, `src/features/ledger/zz.tsx` with `require("../../data/zz")`, `src/testing/zz.ts` with `import type { A } from "../data/zz"`, `src/app/zz.ts` with `await import("expo-sqlite")`, or `index.ts` with `import "./src/data/zz"`
- THEN the test "opens no database and renders no control" fails and names the file and the specifier

#### Scenario: Allowed files in a scratch copy
- WHEN one of these is added at a time to a scratch copy of the head: `src/data/zz.ts` importing `expo-sqlite`; the entry-storage gate in `index.ts` (an `if` on `__DEV__` and `EXPO_PUBLIC_STORAGE_SUITE` equal to `'1'` around `require("./src/data/testing/deviceSuiteEntry")`); or `src/platform/zz.ts` importing `expo-crypto` and `../features/data-view` with the comment "expo-sqlite caches handles"
- THEN the test "opens no database and renders no control" still passes

#### Scenario: Scope of the edit
- WHEN the PR is compared with `origin/main`
- THEN the only existing test files it modifies, renames or deletes are `src/app/App.test.tsx` and `src/platform/useLocalToday.test.tsx`, every hunk in them lies inside the named test apart from import lines and helpers that become unused, the button, link and TextInput assertions are unchanged, and it changes nothing in `package.json`, `package-lock.json`, `app.json`, `plugins`, `docs/context.md`, `scripts`, `android` or `.github`
