# Proposal: Make the APK check catch every rule file and a wrong build type

**Status**: draft

## Summary

`scripts/verify-apk.sh` checks every file of each backup rule resource, in every configuration, and requires `application-debuggable` in the debug APK, with tests for both and for the faults the earlier tests left out. The documents record the owner's decision that no APK goes on GitHub, and the debug-build limit of the backup rules; CI moves to `actions/setup-java@v6`.

## Motivation

The first build with real data comes at the end of M1 and M2. Before it, the APK check must not pass an APK with a wrong backup rule or a wrong build type, and no document may still call a settled decision open.

- `resource_file` returns the first `(file)` line of a resource and stops (`scripts/verify-apk.sh:122-139`). A second file for Android 12 and later, such as `res/xml-v31/data_extraction_rules.xml`, is never dumped. Replayed on 2026-12-30 with a fake aapt2 outside the repository: a correct `()` file plus a `(v31)` file that includes `root` and has no `device-transfer` section gives both verified lines and exit 0. Real build-tools 36.0.0 aapt2 lists such a variant as a second line `(v31) (file) res/xml-v31/data_extraction_rules.xml type=XML` under the same resource (a two-file APK linked with `aapt2 link`, no Gradle).
- `check_badging` tests `application-debuggable` only for the release variant (`scripts/verify-apk.sh:104`). Replayed: a non-debuggable APK with a bundle in the debug slot passes with exit 0.
- `docs/context.md:27`, `docs/setup.md:78`, `.github/workflows/ci.yml:56` and the delivery-pipeline spec (requirements "Head checkout and printed digests, with no upload" and "Test APK documented as not a release") still say that publishing waits for the owner. The owner decided: no APK goes on GitHub in any form, because the repository is public.
- The docs say nothing about `adb backup` and `run-as` on a debug build. The PR 4 merge critique (F1) found in AOSP that, for an app targeting SDK 31 or later, `adb backup` of a debuggable app ignores `allowBackup` and both rule files.

## Requirements

### Problem Statement
The APK check can pass a wrong Android 12+ rule file and a non-debuggable APK in the debug slot, and the docs still call the publishing decision open and do not warn against real data in a debug build.

### Target Users
The owner, whose no-backup rule must hold in the first build with real data; testers and reviewers who rely on a green `android:verify`; later agents who read the docs.

### User Stories
1. As the owner, I want the APK check to fail when any file of a backup rule resource is wrong, in any configuration, so that a wrong Android 12+ rule cannot reach the first build with real data.
2. As a tester, I want the check to fail when the APK in the debug slot is not debuggable, so that a swapped or wrong build type is caught.
3. As a builder, I want tests for each fault the check claims to catch, including those the earlier tests left out, and proof that the new tests fail on the old script, so that a later edit cannot quietly weaken the check.
4. As a later agent, I want every document to state the owner's decision that no APK goes on GitHub, so that nobody reads an old sentence as an invitation to upload.
5. As the owner, I want the docs to say that `adb backup` and `run-as` can copy the data of a debug build, so that no real data goes into one.
6. As a builder, I want CI on the current `actions/setup-java` major version, so that the job does not run on a Node 20 action runtime.

### Success Criteria
- [ ] With a correct `()` file and a wrong `(v31)` file of a rule resource, `verify-apk.sh` prints a mismatch naming the APK and the qualified resource and exits 1; with two correct files it exits 0.
- [ ] With a non-debuggable APK in the debug slot, `verify-apk.sh` prints `mismatch debug:debuggable` and exits 1.
- [ ] `scripts/verify-apk.hardening.test.ts` covers both, plus a wrong root, an unexpected section, an include in `full-backup-content`, an exclude path other than `.`, an unreadable rule file, an attribute pointing to another resource, the English label and a debug-only mismatch, and its every-file and debug-slot tests fail against the script at commit 8cba3e9.
- [ ] `docs/context.md`, `docs/setup.md`, the `ci.yml` comment and the delivery-pipeline spec state that no APK is published on GitHub in any form, and none calls it pending.
- [ ] `docs/setup.md` (Backup and transfer) and `docs/context.md` say that `adb backup` and `run-as` can copy the data of a debug build, also on Android 12 and later, and never to keep real data in one.
- [ ] `android-debug-build` uses `actions/setup-java@v6` with Temurin 17 and is green.

### Constraints
- No signing key and no signer check: the owner has not decided on a key (brief, Out of scope).
- No change to `src/data`, `src/testing/storageImports.ts`, any screen, `prototype/` or `.github/pr-naming/` (brief).
- No package change; npm audit findings are only reported (brief item 6).
- New tests go in a new file, `scripts/verify-apk.hardening.test.ts`, so existing test files keep their hashes; it may read `VERIFY_APK_SCRIPT` to run against another copy of the script (used only by the criterion `new-tests-catch-the-old-script`).
- `verify-apk.sh` stays bash 3.2 compatible, with here-strings and no pipe into `grep` (`scripts/verify-apk.test.ts:251-255`, delivery-pipeline spec).
- Existing mismatch names stay as they are for `()` files, so the existing tests pass unchanged (`scripts/verify-apk.test.ts:278-352`); only qualified files add `(<config>)` after the resource name.
- `actions/*` stay on major tags; actions outside `actions/*` stay pinned to a commit SHA (`.github/workflows/ci.yml:21-50`, delivery-pipeline spec "CI on every pull request").
- Edits keep away from the places the running changes edit: `docs/setup.md` "Storage suite on Android", the storage-guards row in `docs/context.md`, `DATA_MODEL.md`, the Ledger and the App tests. In `.dev/project.md` only the one stale sentence changes (brief).
- No Gradle, no emulator, at most one Jest worker on the shared Mac (brief).
- The PR is owner-review: it edits `.github/workflows/ci.yml` and `docs/context.md` (`.orpus/config.toml`).

### Open Questions
- Should a second file of a rule resource be a mismatch on its own, as the PR 4 merge critique F2 suggests, instead of being checked like the first? Recommendation: check every file (this proposal, as the brief says). No variant exists today, and a correct one is harmless; the strict form would refuse a correct `(v31)` file later.
  - If strict: `resource_file` reports more than one `(file)` line as `mismatch <variant>:<attribute>-variants`, and the "two good configurations" test turns into a failure test — `scripts/verify-apk.sh:122-139`.
- The PR 4 review report (its finding 3, "test gaps") was not available to this proposal; the list in criterion `verify-covers-untested-faults` comes from reading `scripts/verify-apk.test.ts` against every `mismatch` call of the script. Recommendation: the tester compares it with the review report before the ack.
- Slow first App test (brief item 5): left out, because the fix is not small inside this change. Measured with one worker, Node 26.13.0: the first test of `src/app/App.test.tsx` took 1088 ms with a cold Jest cache and 118 ms warm; the others 4 to 24 ms. A probe showed that importing the test's modules transforms 240 files and the first `render(<App />)` 66 more (1464 ms cold, 134 ms warm), the React Native modules that are required lazily on first use. The cause is the Babel transform of those modules inside the first test's 5 s limit; CI starts with no Jest cache. Recommendation: a separate change after feat/record-entry-ledger merges (it rewrites the App tests): a warm-up render in a `beforeAll` of the App test files with its own stated timeout, or a CI cache of the Jest cache directory; measure both on the loaded Mac.
- LogBox warning (brief item 7): left out. The warning is Expo's HMR socket error `Cannot connect to Expo CLI.` (`node_modules/expo/src/async-require/hmr.ts:196`, expo 57.0.34), raised in a dev build when the socket to Metro drops on return from the background. The only one-line change is `LogBox.ignoreLogs`, which hides it rather than fixing it, and it cannot be checked without an emulator. Recommendation: no change; record it under Known limitations in a later docs change if the lead wants.
- npm audit (brief item 6), `npm audit --omit=dev` on 2026-12-30: 3 moderate, 0 high, one chain. `minimatch` 10.2.6 (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4) under `@expo/fingerprint` 0.20.17 under `expo` 57.0.34. `@expo/fingerprint` is a build-time CLI (`expo/package.json` bin `fingerprint`); no file under `node_modules/expo/src` or `build` imports it, so it is not in the app bundle (Inferred). npm's offered fix is `expo` 52.0.49, a downgrade of five majors. Recommendation: no change; take the fix when an Expo 57 patch moves `@expo/fingerprint` to a fixed `minimatch`. The full audit adds 5 high in dev-only test tooling (`parse5` through `jsdom`, `jest-environment-jsdom`, `jest-expo`); not shipped.
- The main spec's scenario "Out-of-scope files untouched" (requirement "Provisional defaults recorded") says nothing under `.github/` changed and neither did `scripts/verify-apk.sh`; it describes that earlier change's branch and is false for this one. Recommendation: leave it for a spec cleanup change; this change does not modify that requirement.

## Scope

### In Scope

- `scripts/verify-apk.sh`: `resource_file` returns every `(file)` line with its configuration; `check_rule_file` dumps and checks each; `check_badging` requires `application-debuggable` for debug
- New `scripts/verify-apk.hardening.test.ts` with its own fake aapt2 fixture, reading `VERIFY_APK_SCRIPT` when set
- `.github/workflows/ci.yml`: `actions/setup-java@v6`; the comment above the hash step states the owner's decision
- `docs/setup.md`: the `android:verify` bullet (every file, debug debuggable), the CI paragraph (owner decision), Backup and transfer (debug-build limit), the setup-java version if recorded
- `docs/context.md`: the "Pending owner decision" row becomes an owner decision row; the no-backup builder row gets the debug-build limit
- `.dev/project.md`: remove the stale `/dev-workflow:init` sentence
- Delta spec `delivery-pipeline`: four MODIFIED requirements

### Out of Scope

- A signing key or a signer check (owner has not decided)
- `src/data`, `src/testing/storageImports.ts`, any screen, `prototype/`, `.github/pr-naming/`, `DATA_MODEL.md`
- Any package change (npm audit is reported only)
- Separate change: the slow first App test, after feat/record-entry-ledger merges (see Open Questions)
- Separate change: the LogBox `Cannot connect to Expo CLI.` warning, if the lead wants it recorded
- Separate change: the stale scenario "Out-of-scope files untouched" in the delivery-pipeline spec

### Brief scope items to criteria

| Brief item | Spec requirement | Criteria |
|------------|------------------|----------|
| 1 Every file of a resource; debug debuggable; missing tests | Pipe-safe check of both APKs | `verify-checks-every-rule-file`, `verify-passes-two-good-configurations`, `verify-requires-debuggable-debug`, `verify-covers-untested-faults`, `new-tests-catch-the-old-script`, `docs-describe-the-new-checks` |
| 2 No APK on GitHub, settled | Head checkout and printed digests, with no upload; Test APK documented as not a release | `publishing-decision-settled` |
| 3 adb backup and run-as on debug | Test APK documented as not a release | `debug-build-data-limit-documented` |
| 4 setup-java major | CI on every pull request | `setup-java-current-major`, `ci-android-debug-build` |
| 5 Slow App test | — (left out, measured) | — |
| 6 npm audit | — (reported) | `scope-guard` (no package change) |
| 7 init sentence; LogBox | — | task 4.1 (sentence); LogBox left out |
| Guards | — | `ci-typecheck-and-test`, `scope-guard` |

## Affected Areas

| Area | Impact |
|------|--------|
| `scripts/verify-apk.sh` | Every rule file checked; debug must be debuggable |
| `scripts/verify-apk.hardening.test.ts` | New tests |
| `.github/workflows/ci.yml` | setup-java v6; comment (owner-review) |
| `docs/setup.md`, `docs/context.md` | Owner decision, debug-build limit, check description (`docs/context.md` is owner-review) |
| `.dev/project.md` | One sentence removed |
| `.dev/specs/delivery-pipeline/spec.md` | Four requirements, at archive |

## Dependencies

- Merges after fix/storage-guards and feat/record-entry-ledger: before its last CI run the branch merges `origin/main` and runs every gate again. Both edit `.dev/project.md`, and fix/storage-guards edits `docs/setup.md` and `docs/context.md`; this change keeps to other lines, but a text conflict in `.dev/project.md` next to the Architecture paragraph is possible and is resolved by keeping both sides.
- The tester acks the contract before code.

## Risks

| Risk | Mitigation |
|------|------------|
| A real APK has qualified files with another configuration form, such as `(night-v8)` or `(v31)` together with a density | `resource_file` takes the text between the first `(` and `)` as the configuration, whatever it holds; the test uses the form real aapt2 36.0.0 prints, checked on 2026-12-30 |
| Requiring `application-debuggable` fails a correct debug build | The Expo debug variant is debuggable; the existing debug fixture already has the line (`scripts/verify-apk.test.ts:76`); `ci-android-debug-build` runs the check on a real debug APK |
| setup-java v6 changes behavior | Release notes read: v5 moved to the Node 24 runtime (runner v2.327.1 or later, GitHub-hosted runners have it); v6 moved to ESM, which the notes say is not user-facing, and caches the Gradle wrapper separately, which we do not use (no `cache:` input; `gradle/actions/setup-gradle` caches); v6.0.1 fixed a Temurin 17 job failure; v6.3.0 turns the Java problem matcher off by default, so javac errors no longer become PR annotations — the build still fails on them and the log shows them. Our inputs (`distribution: temurin`, `java-version: '17'`) are unchanged |
| More bash work per APK makes the long-output test slower | One extra `aapt2 dump xmltree` per extra file; no file has a variant today |
| Docs edits collide with the running changes | Edits are limited to other sections and rows; the branch merges main before its last CI run |
| `publishing-decision-settled` passes only after the archive step writes the main spec | The criterion says it is evaluated on the head after archive, as for earlier changes |

## Decision Rationale (WHY)

### Why check every file instead of refusing a second file?

**Context:** `resource_file` reads only the first `(file)` line, so a wrong `(v31)` rule passes.
**Decision:** List every `(file)` line of the resource, dump each, and run the same rule checks on each; name the configuration in the mismatch of a qualified file. Require `application-debuggable` in the debug slot. Prove both in a new test file, and prove the new tests fail on the old script.
**Alternatives:** Refuse any second file (critique F2): simpler, but refuses a correct variant later; kept as an Open Question. Checking only the `(v31)` file: misses other qualifiers. Editing `scripts/verify-apk.test.ts`: pins an existing file's hash and mixes old and new evidence.
**Trade-offs:** The new test file repeats part of the fake aapt2 fixture of the existing test. The slow App test and the LogBox warning stay open.
