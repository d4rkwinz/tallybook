# Codebase Analysis: entry-storage

Generated: 2026-12-30
Scope: store income and expense entries in SQLite so that a crash, a retry or two overlapping saves never lose, double or half-write an entry (AC-04, storage part of AC-01 and AC-02)

## Code Facts
- [Direct] The app has no storage, no `src/data` and no SQLite dependency — `package.json:19-26`; searched: `find src -type d` in the worktree
- [Direct] AC-04 asks for one durable result after an interrupted save, an uncertain commit or a double tap; "Apply AC-04 to all mutations" — `docs/spec.md:3,12`
- [Direct] AC-01 orders newest local dates first, ties by newest creation — `docs/spec.md:9`
- [Direct] The data model asks for operation-ID receipts with a digest, expected revisions, `CHECK(typeof(amount) = 'integer' AND amount BETWEEN 1 AND 9007199254740991)`, checked folds and overflow preflight inside the write — `DATA_MODEL.md:23-24,29`
- [Direct] Migrations are ordered, transactional, use `user_version`, run integrity and foreign-key checks before commit, and never wipe — `DATA_MODEL.md:41`
- [Direct] `TECHSTACK.md` recommends the transaction handle inside `withExclusiveTransactionAsync` and rollback verified on Android — `TECHSTACK.md:21`
- [Direct] `withTransactionAsync` runs `BEGIN` on the shared connection and `ROLLBACK` in its `catch` — expo-sqlite 57.0.7 `src/SQLiteDatabase.ts:140-149`
- [Direct] expo-sqlite returns SQLite integers as `Long` — expo-sqlite 57.0.7 `android/src/main/cpp/NativeStatementBinding.cpp:138-139`
- [Direct] expo-sqlite's Android module runs its async calls on `Dispatchers.IO` — expo-sqlite 57.0.7 `android/src/main/java/expo/modules/sqlite/SQLiteModule.kt:30`
- [Direct] expo-sqlite 57.0.7 bundles SQLite 3.50.3 — `vendor/sqlite3/sqlite3.h:149`
- [Direct] Expo SDK 57 names `expo-sqlite ~57.0.6` and `expo-crypto ~57.0.4` — ran: `node -e` over `expo/bundledNativeModules.json` in the money-date-rules worktree
- [Direct] expo-crypto `randomUUID()` calls Java `UUID.randomUUID()` — expo-crypto 57.0.4 `android/src/main/java/expo/modules/crypto/CryptoModule.kt:22-23`
- [Direct] No JavaScript layer of React Native 0.86.3 or Expo SDK 57 defines `crypto.randomUUID` or `getRandomValues` — searched: `grep -rn "randomUUID\|getRandomValues"` in `react-native/Libraries`, `react-native/src`, `expo/src`, `expo-modules-core/src` (only `uuid/index.web.ts` and native Java code match)
- [Direct] Hermes of React Native 0.86.3 has no `randomUUID` or `getRandomValues` — entry-storage critique, open question 3: search of `libhermesvm.so` in hermes-android 250829098.0.17, control `WeakRef` found
- [Direct] Metro inlines `__DEV__` and, when `dev` is false, runs constant folding before collecting dependencies — `metro-transform-worker` 0.84.5 `src/index.js:176-210`; ran: the inline and folding plugins on a gated `require`, only the App branch remained
- [Direct] `node:sqlite` turns foreign keys on by default; with `enableForeignKeyConstraints: false`, the pragma inside a transaction reads 0 and outside reads 1 — ran: replay on Node 24.24.0
- [Direct] The rules this change uses exist on `feat/money-date-rules`: `checkAmount` (`src/shared/rules/amount.ts`), `checkedAdd`, `checkedSum` (`checkedMath.ts`), `checkEntryKind`, `checkCategoryForKind`, `checkDescription`, `DESCRIPTION_MAX_CHARACTERS = 100` (`entry.ts`), `parseLocalDate`, `checkEntryDate`, `monthOf` (`localDate.ts`), `localToday` (`src/platform/clock.ts`) — read in that worktree
- [Direct] The money-date-rules names used here are unchanged at PR 5 heads 2ea3ccd and 4578fba — ran: `git show <head>:<file> | grep ^export` and a diff of the two for `amount.ts`, `checkedMath.ts`, `entry.ts`, `localDate.ts`, `formatAmount.ts`, `clock.ts`
- [Direct] A draft lives only while its form is open — `docs/context.md:41` at 2ea3ccd, also present at 4578fba
- [Direct] node:sqlite's default busy timeout is 0, like expo-sqlite, which sets none — ran: replay 3, `PRAGMA busy_timeout` reads 0 and a locked `BEGIN IMMEDIATE` fails within 1 ms
- [Direct] Under bash 3.2.57 with `pipefail`, `unzip -p | grep -q` on a 3 MiB bundle with the marker in its first bytes reports it absent (`PIPESTATUS` 141 0); reading a temporary file finds it — ran: replay 3, item 9
- [Direct] expo-sqlite returns a cached open handle for the same path and options, and `closeAsync` only lowers the reference count — entry-storage critique M2 and M3, citing `SQLiteModule.kt` ("Try to find opened database for fast refresh", `removeCachedDatabase`)
- [Direct] In DELETE mode SQLite syncs the directory after the journal removal only at `synchronous = EXTRA` — entry-storage critique M6, citing vendored `sqlite3.c` `sqlite3OsDelete(..., pPager->extraSync)`; ran: replay 2, `synchronous` reads 3, `journal_mode` reads `delete`
- [Direct] expo-crypto `digestStringAsync` defaults to HEX, and Android hashes the UTF-8 bytes into lowercase hex — expo-crypto 57.0.4 `src/Crypto.ts:130-144`, `android/.../CryptoModule.kt:27-41`
- [Direct] expo-crypto's Jest mock `randomUUID` returns `undefined` — expo-crypto 57.0.4 `mocks/ExpoCrypto.ts:28`
- [Direct] On Pixel_API_36 (Android 16, Play image), `run-as com.kobiqx.tallybook kill -9 <pid>` ends the debug app and Android did not restart it; `monkey` launched nothing, `am start` did — lead measurement, 2026-12-30
- [Direct] The release APK embeds `assets/index.android.bundle`; `verify-apk.sh` already checks it with a here-string — `scripts/verify-apk.sh:249-255`
- [Direct] The default expo-sqlite directory is excluded from backup and transfer by the local plugin — `docs/setup.md:87-93`

## Execution Flow
1. **Entry**: `index.ts`: registers `App`; in a dev bundle with `EXPO_PUBLIC_STORAGE_SUITE=1`, registers the suite instead
2. **Open**: `src/data/openDatabase.ts:createDatabaseOpener`: `openConnection` → pragmas → `migrate` → `ready`
3. **Write**: `src/data/entryRepository.ts:createEntry` → `queue` → `runner.writeJob` → receipt lookup → rules → overflow fold → inserts → `COMMIT`
4. **Read**: `listMonth`, `monthTotals` → `queue` → guarded SQL → `decodeEntry` → checked fold

## Affected Files
| File | Why |
|------|-----|
| `src/data/**` | New layer |
| `src/platform/operationId.ts` | ID adapter |
| `index.ts` | Dev-only suite gate |
| `scripts/verify-apk.sh`, `scripts/device-storage-suite.sh` | Release absence check; device driver |
| `package.json`, `package-lock.json` | expo-sqlite, expo-crypto |
| `TECHSTACK.md`, `DATA_MODEL.md`, `docs/setup.md`, `.dev/project.md` | Docs |

## Conventions to Follow
- Results as `{ ok: true, value } | { ok: false, reason }` — `src/shared/rules/amount.ts` (money-date-rules)
- Tests next to code as `*.test.ts`, new files for new tests — `.dev/project.md`, `.orpus/protocol/criteria-standard.md`
- Device APIs behind adapters in `src/platform` — `ARCHITECTURE.md:11`
- Shell scripts for bash 3.2, here-strings, no `grep -q` on a pipe — `scripts/verify-apk.sh:10-13`

## Tests Covering the Flow
- None for storage. `scripts/verify-apk.test.ts` covers the APK check with a fake `aapt2`; the new absence check gets a new file `scripts/verify-apk.suite.test.ts`.
