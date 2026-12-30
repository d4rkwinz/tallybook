# Delta for Android App

## ADDED Requirements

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
- WHEN the existing boundary tests in `src/testing/storageImports.test.ts`, `src/testing/indexStorageImports.test.ts`, `src/app/App.test.tsx`, `src/shared/rules/boundary.test.ts` and `src/shared/ui/boundary.test.ts` run unchanged against the new scanner
- THEN they pass

### Requirement: Minute timer survives a failed reading
The system SHALL schedule the next minute tick of `useLocalToday` before it reads today in the current tick, so that a reading that throws in one tick does not stop the ticks that follow.

#### Scenario: A tick whose reading throws
- WHEN `readToday()` throws in one minute tick and returns a new date in the next
- THEN the next tick still runs and publishes the new date
