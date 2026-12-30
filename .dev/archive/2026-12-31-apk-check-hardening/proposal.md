# Proposal: Make the APK check catch every rule file and a wrong build type

**Status**: approved

## Summary

`scripts/verify-apk.sh` accepts a backup rule resource only as one file in the default configuration, compares each rule file with the one expected list in order and nesting, reads the backup attributes only from `<application>`, refuses a backup agent and requires `application-debuggable` in the debug APK, with tests for each and for the faults the earlier tests left out. The documents record the owner's decision that no APK goes on GitHub and the debug-build limits of the backup rules; CI moves `actions/setup-java` to v6.

## Motivation

The first build with real data comes at the end of M1 and M2. Before it, the APK check must not pass an APK with a wrong backup rule or a wrong build type, and no document may still call a settled decision open.

- `resource_file` returns the first `(file)` line of a resource and stops (`scripts/verify-apk.sh:122-139`). A second value for Android 12 and later is never read. Replayed on 2026-12-30 with a fake aapt2 outside the repository: a correct `()` file plus a `(v31)` file that includes `root` and has no `device-transfer` section gives both verified lines and exit 0. Real build-tools 36.0.0 aapt2 lists such a variant as a second line `(v31) (file) res/xml-v31/data_extraction_rules.xml type=XML`, and a reference as `(v31) @xml/other` without `(file)` (oracle critique M1, real aapt2).
- `rule_facts` ignores nesting (`scripts/verify-apk.sh:143-183`): empty sections followed by excludes under the root, or `device-transfer` nested in `cloud-backup`, pass. The `allowBackup` search accepts `false` on any element (`scripts/verify-apk.sh:271`). An `android:backupAgent` passes (critique S1, S2, real aapt2).
- `check_badging` tests `application-debuggable` only for the release variant (`scripts/verify-apk.sh:104`). Replayed: a non-debuggable APK in the debug slot passes with exit 0.
- `docs/context.md:27`, `docs/setup.md:78`, `.github/workflows/ci.yml:56` and the delivery-pipeline spec (`.dev/specs/delivery-pipeline/spec.md:112`, `:146`) still say that publishing waits for the owner. The owner decided: no APK goes on GitHub in any form, because the repository is public.
- The docs say nothing about `adb backup` and `run-as` on a debug build. From AOSP source (PR 4 merge critique F1, critique M3): `run-as` copies a debuggable app's data on every version; `adb backup` of a debuggable app ignores `allowBackup` and both rule files on Android 12 and later, and is refused by `allowBackup` false on Android 11 and older.
- The PR 4 review (finding 3) lists mutants that survive the tests: failed dumps of badging, manifest, resources and a rule file not counted; badging checks skipped for debug; the English label, exclude path, root and unexpected-section checks removed.

## Requirements

### Problem Statement
The APK check can pass a wrong Android 12+ rule value, a rule file with the wrong nesting, `allowBackup` false on the wrong element, a backup agent and a non-debuggable APK in the debug slot; several of its checks have no test; and the docs still call the publishing decision open and do not warn against real data in a debug build.

### Target Users
The owner, whose no-backup rule must hold in the first build with real data; testers and reviewers who rely on a green `android:verify`; later agents who read the docs.

### User Stories
1. As the owner, I want the APK check to accept each backup rule resource only as one file in the default configuration, equal to the expected rules in order and nesting, so that a wrong Android 12+ rule or a hand-edited rule file cannot reach the first build with real data.
2. As the owner, I want the check to read the backup attributes only from `<application>` and to refuse a backup agent, so that no other path sends app data to a backup.
3. As a tester, I want the check to fail when the APK in the debug slot is not debuggable, so that a swapped or wrong build type is caught.
4. As a builder, I want a test for each fault the check claims to catch, and proof that the new tests fail on the old script while the fixture works, so that a later edit cannot quietly weaken the check.
5. As a later agent, I want every document to state the owner's decision that no APK goes on GitHub, so that nobody reads an old sentence as an invitation to upload.
6. As the owner, I want the docs to say exactly when `run-as` and `adb backup` can copy the data of a debug build, so that no real data goes into one.
7. As a builder, I want `actions/setup-java` on its current major version, so that setup-java no longer runs on the Node 20 action runtime.

### Success Criteria
- [ ] A rule resource with any value other than one `() (file)` line gives `mismatch <variant>:<resource>-variants` and exit 1: a bad or good `(v31)` file, a `(v31) @xml/other` reference, a `() @xml/other` reference beside a `(land)` file, only a `(land)` file; for both resources and both APKs.
- [ ] A rule file that differs from the expected list in order or nesting gives `mismatch <variant>:<resource>:layout`; `allowBackup` false on an element other than `<application>` gives `<variant>:allowBackup`; an `android:backupAgent` gives `<variant>:backupAgent`; each exits 1.
- [ ] A non-debuggable APK in the debug slot gives `mismatch debug:debuggable` and exit 1.
- [ ] `scripts/verify-apk.hardening.test.ts` covers these and the faults the earlier tests left out (failed dumps of badging, manifest, resources and a rule file; root; unexpected section; include in `full-backup-content`; exclude path; reference to another resource; English label; a debug-only badging field), and its strict-value and debug-slot tests fail against the script at commit 8cba3e9 while its already-caught-faults test passes there.
- [ ] `docs/context.md`, `docs/setup.md`, the `ci.yml` comment and the delivery-pipeline spec state that no APK is published on GitHub in any form, and none of the old pending sentences remains.
- [ ] `docs/setup.md` (Backup and transfer) and `docs/context.md` state the `run-as` and `adb backup` limits by Android version and say never to keep real data in a debug build.
- [ ] `android-debug-build` uses `actions/setup-java@v6` with Temurin 17 and is green.

### Constraints
- Lead default, not an owner decision (2026-12-30): each rule resource has exactly one value, a file in the default configuration; anything else is a mismatch. A wanted variant later needs a deliberate edit of the script and its tests.
- Lead default, not an owner decision (2026-12-30): `verify-apk.sh` refuses `android:backupAgent`, with its own test.
- Lead default, not an owner decision (2026-12-30): the rule files are compared with the one expected list, in order and with nesting, and `allowBackup` is read only from `<application>`, because both fit without changing an existing test (see Decision Rationale).
- `plugins/withNoBackupOrTransfer.ts` writes exactly one default file per resource, with the domains in the order root, file, database, sharedpref, external, device_root, device_file, device_database, device_sharedpref and the sections `cloud-backup` then `device-transfer` (`plugins/withNoBackupOrTransfer.ts:26-51`), the same order as `domains` in `scripts/verify-apk.sh:48` and the test fixtures.
- Real aapt2 36.0.0 indents each element level of a rule file by four spaces (`E:` at 0, 4, 8), and every existing fixture does the same (`scripts/verify-apk.test.ts:53-63`, `scripts/verify-apk.suite.test.ts:86-95`).
- No signing key and no signer check: the owner has not decided on a key (brief).
- No change to `src/`, `src/testing/storageImports.ts`, any screen, `prototype/`, `.github/pr-naming/`, `DATA_MODEL.md`, package files or the Jest configuration (brief, `scope-guard`).
- New tests go in a new file, `scripts/verify-apk.hardening.test.ts`, with a 90 s limit per test like `scripts/verify-apk.suite.test.ts:12`; it reads `VERIFY_APK_SCRIPT` when set, used only by the criterion `new-tests-catch-the-old-script`. Existing test files keep their bytes and their expectations.
- `verify-apk.sh` stays bash 3.2 compatible, with here-strings and no pipe into `grep` (`scripts/verify-apk.test.ts:251-255`).
- Existing mismatch names stay; the new ones are `<resource>-variants`, `<resource>:layout`, `backupAgent` and `debug:debuggable`.
- Only `actions/setup-java` moves; `actions/checkout` and `actions/setup-node` stay on v4 (lead, 2026-12-30). `actions/*` keep major tags; others stay pinned to a commit SHA (`.github/workflows/ci.yml:21-50`). The spec names no version number.
- Edits keep away from the places the running changes edit: `docs/setup.md` "Storage suite on Android", the storage-guards row in `docs/context.md`, `DATA_MODEL.md`, the Ledger and the App tests. In `.dev/project.md` only the one stale sentence changes (brief).
- No Gradle, no emulator, at most one Jest worker on the shared Mac (brief).
- The PR is owner-review: it edits `.github/workflows/ci.yml` and `docs/context.md` (`.orpus/config.toml`).

### Open Questions
- LogBox warning (brief item 7), reported only (lead, 2026-12-30): the warning is Expo's HMR socket error `Cannot connect to Expo CLI.` (`node_modules/expo/src/async-require/hmr.ts:196`, expo 57.0.34), raised in a dev build when the socket to Metro drops on return from the background. The only one-line change is `LogBox.ignoreLogs`, which hides it rather than fixing it, and it cannot be checked without an emulator. Recommendation: no change.
- npm audit (brief item 6), reported only (lead, 2026-12-30). `npm audit --omit=dev` on 2026-12-30: 3 moderate, 0 high, one chain: `minimatch` 10.2.6 (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4) under `@expo/fingerprint` 0.20.17 under `expo` 57.0.34. `@expo/fingerprint` is a build-time CLI (`expo/package.json` bin `fingerprint`); no file under `node_modules/expo/src` or `build` imports it, so it is not in the app bundle (Inferred). npm's offered fix is `expo` 52.0.49, a downgrade of five majors. Recommendation: no change; take the fix when an Expo 57 patch moves `@expo/fingerprint` to a fixed `minimatch`. The full audit adds 5 high in dev-only test tooling (`parse5` through `jsdom`, `jest-environment-jsdom`, `jest-expo`); not shipped.
- The main spec's scenario "Out-of-scope files untouched" (requirement "Provisional defaults recorded") says nothing under `.github/` changed and neither did `scripts/verify-apk.sh`; it describes that earlier change's branch and is false for this one. Reported only (lead, 2026-12-30). Recommendation: a later spec cleanup.

## Scope

### In Scope

- `scripts/verify-apk.sh`: strict one-default-file rule; exact ordered and nested comparison of each rule file; backup attributes read from `<application>` only; `backupAgent` refused; `application-debuggable` required for debug
- New `scripts/verify-apk.hardening.test.ts` with its own fake aapt2 fixture, reading `VERIFY_APK_SCRIPT` when set
- `.github/workflows/ci.yml`: `actions/setup-java@v6`; the comment above the hash step states the owner's decision
- `docs/setup.md`: the `android:verify` bullet, the CI paragraph (owner decision), Backup and transfer (debug-build limits)
- `docs/context.md`: the "Pending owner decision" row becomes an owner decision row; the no-backup builder row gets the debug-build limits
- `.dev/project.md`: remove the stale `/dev-workflow:init` sentence
- Delta spec `delivery-pipeline`: four MODIFIED requirements

### Out of Scope

- A signing key or a signer check (owner has not decided)
- `src/`, `src/testing/storageImports.ts`, any screen, `prototype/`, `.github/pr-naming/`, `DATA_MODEL.md`, the Jest configuration
- Any package change (npm audit is reported only)
- `actions/checkout` and `actions/setup-node` upgrades
- Separate change, right after feat/record-entry-ledger: the slow first App test. Measured by the critique on a scratch copy of feat/record-entry-ledger (3a92599), one worker, Node 26.13.0: the first test of `src/app/App.test.tsx` took 9413 ms and 7633 ms with a cold cache, both over the 5 s limit; 1172 ms and 1022 ms with the React Native modules loaded at import; 569 ms with a warm cache. My own measure on main: 1088 ms cold, 118 ms warm; the first render transforms 66 more files. Cause: React Native loads its components on first use, so Babel compiles them inside the first test. Fix: touch them at module load, at the top of the test file or in one Jest setup file (for example `void [RN.View, RN.Text, RN.ScrollView, RN.Pressable, RN.Modal]`); module loading is outside the test limit. No raised limit and no `beforeAll`. A shared setup file would also cover the Ledger tests (not measured).
- Separate change, if the lead wants it: the LogBox `Cannot connect to Expo CLI.` warning under Known limitations
- Separate change: the stale scenario "Out-of-scope files untouched" in the delivery-pipeline spec

### Brief and critique items to criteria

| Item | Spec requirement | Criteria |
|------|------------------|----------|
| Brief 1, critique M1: one default file per rule resource | Pipe-safe check of both APKs | `verify-refuses-any-second-value`, `new-tests-catch-the-old-script`, `docs-describe-the-new-checks` |
| Brief 1: debug must be debuggable | Pipe-safe check of both APKs | `verify-requires-debuggable-debug`, `new-tests-catch-the-old-script` |
| Brief 1, critique M5: PR 4 review finding 3 gaps | Pipe-safe check of both APKs | `verify-covers-untested-faults` |
| Critique S1: backup agent | Pipe-safe check of both APKs | `verify-refuses-backup-agent` |
| Critique S2: nesting and order; allowBackup element | Pipe-safe check of both APKs | `verify-checks-rule-layout` |
| Brief 2, critique M2: no APK on GitHub | Head checkout and printed digests, with no upload; Test APK documented as not a release | `publishing-decision-settled` |
| Brief 3, critique M3: run-as and adb backup | Test APK documented as not a release | `debug-build-data-limit-documented` |
| Brief 4, critique S3: setup-java | CI on every pull request | `setup-java-current-major`, `ci-android-debug-build` |
| Brief 5, critique S4: slow App test | — (separate change) | — |
| Brief 6: npm audit | — (reported) | `scope-guard` (no package change) |
| Brief 7: init sentence; LogBox | — | task 4.1 (sentence); LogBox reported |
| Critique S5: 90 s limit | — | task 1.1 |
| Critique S6, guards | — | `scope-guard`, `ci-typecheck-and-test` |

## Affected Areas

| Area | Impact |
|------|--------|
| `scripts/verify-apk.sh` | Strict rule value, exact rules, application attributes, backup agent, debug debuggable |
| `scripts/verify-apk.hardening.test.ts` | New tests |
| `.github/workflows/ci.yml` | setup-java v6; comment (owner-review) |
| `docs/setup.md`, `docs/context.md` | Owner decision, debug-build limits, check description (`docs/context.md` is owner-review) |
| `.dev/project.md` | One sentence removed |
| `.dev/specs/delivery-pipeline/spec.md` | Four requirements, at archive |

## Dependencies

- Merges after fix/storage-guards and feat/record-entry-ledger: before its last CI run the branch runs `git fetch origin main`, merges `origin/main` and runs every gate again. Both edit `.dev/project.md`, and fix/storage-guards edits `docs/setup.md` and `docs/context.md`; this change keeps to other lines (checked by the critique), and a text conflict is resolved by keeping both sides.
- The tester acks the contract before code.

## Risks

| Risk | Mitigation |
|------|------------|
| Requiring `application-debuggable` fails a correct debug build | The Expo debug variant is debuggable; the existing debug fixture already has the line (`scripts/verify-apk.test.ts:75`); `ci-android-debug-build` runs the check on a real debug APK |
| The exact comparison fails a correct real APK, for example through another indentation or an extra attribute | Real aapt2 36.0.0 indents by four spaces per level and the plugin writes only `domain` and `path`; `ci-android-debug-build` runs the check on both real APKs, and a red job there is fixed in the script before merge, not by loosening the test |
| A correct variant is wanted later | The strict rule refuses it on purpose (lead default); the change then edits the script and its tests |
| setup-java v6 changes behavior | Release notes (confirmed by the lead): v5.0.0 moved to the Node 24 runtime (runner v2.327.1 or later; GitHub-hosted runners have it); v6.0.0 moved to ESM, which the notes call not user-facing, and caches the Gradle wrapper separately, which we do not use (no `cache:` input; `gradle/actions/setup-gradle` caches); v6.3.0 turns the Java problem matcher off by default, so javac errors no longer become PR annotations, while they still fail the build and show in the log. Our inputs are unchanged. If CI turns red on this step, drop the step change rather than debug it here (critique) |
| Docs edits collide with the running changes | Edits are limited to other sections and rows; the branch merges main before its last CI run |
| `publishing-decision-settled` passes only after the archive step writes the main spec | The criterion says it is evaluated on the head after archive; its negative grep names only the old sentences, which the delta does not contain |
| An old local `origin/main` makes `scope-guard` count merged files | The command runs `git fetch -q origin main` first |

## Decision Rationale (WHY)

### Why one default file, an exact comparison, and application-only attributes?

**Context:** `resource_file` reads only the first `(file)` line, a reference line has no `(file)`, `rule_facts` ignores nesting, and `allowBackup` is read from any element.
**Decision:** Collect every value line of each rule resource and continue only when there is exactly one, `() (file) <path> type=XML`; otherwise `<resource>-variants`. Record each element's indentation in `rule_facts` and compare the whole sequence with the one expected list built from `domains` and the sections; any difference is `<resource>:layout`. Read `allowBackup`, `dataExtractionRules` and `fullBackupContent` from the attribute lines of `<application>` only, and refuse any `android:backupAgent`. Require `application-debuggable` in the debug slot. Prove each in a new test file, and prove the new tests fail on the old script while its fixture works. Both S2 parts are small and leave every existing test unchanged: the existing fixtures already use the plugin's order and aapt2's four-space indentation, and put the attributes on `<application>`; the existing checks stay, so the faulty fixtures keep their current mismatch lines and only gain a `:layout` line, which their `toContain` assertions allow.
**Alternatives:** Check every `(file)` line (first draft): misses `@xml/other` references and a missing default, shown by the critique with real aapt2. Indentation check only: does not catch a changed order. Editing `scripts/verify-apk.test.ts`: pins an existing file's hash and mixes old and new evidence.
**Trade-offs:** A wanted variant later needs a script edit. The new test file repeats part of the fake aapt2 fixture of the existing test.
