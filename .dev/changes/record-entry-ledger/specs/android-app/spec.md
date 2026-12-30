# Delta for Android App

This delta is written against the android-app spec as entry-storage (PR 7) leaves it; PR 7 merges before this change's code. The requirement keeps its name so that the merge replaces it; it now describes the Ledger on launch, empty or not.

## MODIFIED Requirements

### Requirement: Empty Ledger on launch
The system SHALL open on the Ledger screen of the month of the device's local today. Before the opener is `ready`, and until the first snapshot of the month arrives, it SHALL show the state as the ledger-screen spec says, never a zero amount. On a clean install, once the snapshot arrives, it SHALL show the app mark, the month, the kind toggle with "Đã chi" / "Spent" selected, a zero amount in ₫ and the empty-history message. It SHALL use the Lam Đêm roles: a white canvas, #162235 main text and a #10213D summary with white amounts and the kind toggle in #C0CDE3 for the idle option and #FFFFFF for the selected one, as in the prototype. Local today SHALL be the calendar date in the device time zone, never a UTC date. The platform clock SHALL read it again when the app returns to the foreground and at least once a minute while the app is open, so that local midnight, a clock change and a time zone change show within 60 s (`DATA_MODEL.md` Money and time, lead decision 4), and the Ledger SHALL then read the new month. The composition root `src/app/ledgerStorage.ts` SHALL be the only non-test file under `src` outside `src/data` that imports `src/data`, and it SHALL import only `src/data/ledgerDatabase`. No other non-test file under `src` outside `src/data` (this covers `src/features`, `src/platform`, `src/shared`, the rest of `src/app` and every other folder of `src`) SHALL import `src/data`, `expo-sqlite` or another database package, and `index.ts` SHALL reach storage only through the development gate of entry-storage. The check is a direct-import check, with no walk of the import graph; it uses the import scanner of the U1 change, which merges before this change's code.

#### Scenario: Vietnamese empty Ledger
- WHEN the app opens on a device in Vietnamese in December 2026 on an empty, ready database and the snapshot has arrived
- THEN it shows "Tháng 12, 2026", "Đã chi" selected, 0 ₫ and "Không có giao dịch."

#### Scenario: English empty Ledger
- WHEN the app opens on a device in English in December 2026 on an empty, ready database and the snapshot has arrived
- THEN it shows "December 2026", "Spent" selected, 0 ₫ and "No transactions."

#### Scenario: Month follows the local clock
- WHEN the clock adapter reports a local date of 2027-05-21
- THEN the month label reads "Tháng 5, 2027" in Vietnamese and "May 2027" in English

#### Scenario: Month changes when local today moves on
- WHEN the Ledger shows local today's month, December 2026, and local today becomes 2027-01-01
- THEN the month label reads "Tháng 1, 2027" in Vietnamese and "January 2027" in English without a restart, and the Ledger reads January's rows and totals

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

#### Scenario: Only the composition root imports storage
- WHEN the storage boundary test reads every non-test file under `src` outside `src/data`, and `index.ts`
- THEN the only storage import it finds outside `src/data` is the import of `../data/ledgerDatabase` in `src/app/ledgerStorage.ts`, apart from the development gate in `index.ts`

#### Scenario: Storage import found
- WHEN a non-test file under `src` outside `src/data`, other than `src/app/ledgerStorage.ts`, imports `src/data` or a database package by a static, side-effect, re-export, type-only, dynamic or `require` import, or `src/app/ledgerStorage.ts` imports a module of `src/data` other than `ledgerDatabase`, or `index.ts` holds any storage import other than the one of `./src/data/testing/deviceSuiteEntry`
- THEN the boundary check fails and names the file and the specifier

#### Scenario: Storage code inside src/data
- WHEN a non-test file under `src/data` imports `expo-sqlite` or another file of `src/data`
- THEN the boundary check does not flag it

#### Scenario: Forms and lookalikes the boundary reads
- WHEN a non-test `.ts`, `.tsx`, `.js` or `.jsx` file under `src` outside `src/data` holds a multi-line import of a database package, an import of `expo-sqlite/next` or `node:sqlite`, or an import of `../../data/x` from `src/features/ledger`, or only a comment or a plain string that names `expo-sqlite`
- THEN the boundary check flags each import, naming the file and the specifier, and does not flag the comment or the plain string
