# Delta for Android App

This delta is written against the android-app spec as entry-storage (PR 7) leaves it; PR 7 merges before this change's code. The requirement keeps its name so that the merge replaces it; it now describes the Ledger on launch, empty or not. "Storage import scanner reads the syntax tree" of storage-guards (PR 9) is modified only in its scenario "Existing results kept": `src/app/App.test.tsx` no longer scans storage imports, and the boundary of `src/app` is checked by `src/app/storageBoundary.test.ts`.

## MODIFIED Requirements

### Requirement: Empty Ledger on launch
The system SHALL open on the Ledger screen of the month of the device's local today. Before the opener is `ready`, and until the first snapshot of the month arrives, it SHALL show the state as the ledger-screen spec says, never a zero amount. On a clean install, once the snapshot arrives, it SHALL show the app mark, the month, the kind toggle with "Đã chi" / "Spent" selected, a zero amount in ₫ and the empty-history message. It SHALL use the Lam Đêm roles: a white canvas, #162235 main text and a #10213D summary with white amounts and the kind toggle in #C0CDE3 for the idle option and #FFFFFF for the selected one, as in the prototype. Local today SHALL be the calendar date in the device time zone, never a UTC date. The platform clock SHALL read it again when the app returns to the foreground and at least once a minute while the app is open, so that local midnight, a clock change and a time zone change show within 60 s (`DATA_MODEL.md` Money and time, lead decision 4), and the Ledger SHALL then read the new month. The composition root `src/app/ledgerStorage.ts` SHALL be the only non-test file under `src` outside `src/data` that imports `src/data`, and it SHALL import only `src/data/ledgerDatabase`. No other non-test file under `src` outside `src/data` (this covers `src/features`, `src/platform`, `src/shared`, the rest of `src/app` and every other folder of `src`) SHALL import `src/data`, `expo-sqlite` or another database package, and `index.ts` SHALL reach storage only through the development gate of entry-storage. The check is a direct-import check, with no walk of the import graph; it uses the import scanner of the requirement "Storage import scanner reads the syntax tree".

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

### Requirement: Storage import scanner reads the syntax tree
The system's boundary check SHALL read each checked file with the TypeScript parser (`ts.createSourceFile`, the script kind taken from the file extension), not with text patterns. In every mode it SHALL read the specifier of an import declaration, an export declaration, an `import x = require(...)` (also `export import`) and an `import(...)` type. Outside static-only mode it SHALL also read the first argument of a call whose callee, after removing parentheses, `as`, `satisfies`, type assertions and non-null marks, is `import`, the identifier `require`, or `require.context`, `require.unstable_importMaybeSync` or `require.resolveWeak`; the same wrappers are removed from the argument. These are the call forms that Metro's dependency collector bundles. A specifier counts only when it is a string literal or a template literal without substitutions. Comments, strings, regular expressions and JSX text SHALL NOT produce a finding. The results for the files and sources the existing boundary tests read SHALL stay the same. Not found, and not bundled by Metro either: a specifier built at run time, a specifier chosen by a condition that is not constant (Metro refuses it), an aliased `require` (`const r = require; r(...)`) and `module.require`. Known limit, bundled by Metro but not found: a constant specifier that is not a plain literal, such as a constant variable (`const name = 'expo-sqlite'; require(name)`), a concatenation (`require('expo-' + 'sqlite')`), a template with a constant part or a constant condition, because Metro's collectors evaluate the argument and the scanner does not. A native module loaded by name (`requireNativeModule('ExpoSQLite')`) is also not found; the boundary rests on the direct-import rule for it.

#### Scenario: Literal forms the text scanner missed
- WHEN a file under `src/platform` holds one of `import{open} from 'expo-sqlite'`, `import* as S from 'expo-sqlite'`, `export* from 'expo-sqlite'`, `import { 'a' as b } from 'expo-sqlite'`, an import after a regular expression that holds `/*`, a backtick or a quote, `import{open}from'expo-sqlite'`, `require<any>('expo-sqlite')`, `require('expo-sqlite' as string)`, `import('expo-sqlite', {})`, `require('expo-sqlite',)`, a `require` inside a template substitution, a `require` after a backtick or `//` in JSX text, ``require((`expo-sqlite`))``, `typeof import('expo-sqlite')`, `import D = require('../data/x')`, `export import D = require('../data/x')`, `(require as any)('expo-sqlite')`, `(require)('expo-sqlite')`, `require!('expo-sqlite')`, `require.context('../data')`, `require.unstable_importMaybeSync('expo-sqlite')` or `require.resolveWeak('expo-sqlite')`
- THEN the boundary check finds exactly that one specifier for each

#### Scenario: Static-only mode
- WHEN static-only mode reads `import D = require('../data/x')`
- THEN it finds `../data/x`
- WHEN static-only mode reads `require('expo-sqlite')`, `require.context('../data')` and `import('../data/x')` calls
- THEN it finds nothing

#### Scenario: Existing results kept
- WHEN the existing boundary tests in `src/testing/storageImports.test.ts`, `src/testing/indexStorageImports.test.ts`, `src/app/storageBoundary.test.ts`, `src/shared/rules/boundary.test.ts` and `src/shared/ui/boundary.test.ts` run unchanged against the new scanner
- THEN they pass
