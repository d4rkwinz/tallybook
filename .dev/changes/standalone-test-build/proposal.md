# Proposal: Build a standalone test APK from every PR head

**Status**: approved

## Summary

CI also builds the release variant, with the JavaScript bundle embedded and signed only with the public Expo template debug key, from the PR head, checks both APKs, and prints the head SHA and each APK's SHA-256 in the job log and summary. It uploads no APK: publishing a test APK from this public repository waits for the owner's decision. `scripts/verify-apk.sh` checks both APKs without pipes into `grep -q`. A local config plugin excludes all app data from cloud backup and device-to-device transfer, on Android 12+ and on Android 11 and older, and the check proves it inside each built APK.

## Motivation

A tester today has to keep Metro running, because the only APK is the debug variant (`.github/workflows/ci.yml:49-52`, `docs/setup.md:79`). The Expo template already signs the release variant with its bundled debug key and embeds the bundle in it (template `android/app/build.gradle:21,112-115`; `ReactExtension.kt:100-106`), so CI can build and check a standalone test APK on every PR head with no secret, and a tester can build the same APK locally and install it without Metro. The brief's goal of a download instead of a local build waits for the owner: the repository is public, so a CI artifact would be a public download (coordinator, 2026-12-30).

The owner settled device-only storage with no backup (`docs/context.md:19`), and the architecture asks to exclude data from backup and device transfer now (`TECHSTACK.md:26`). The app sets only `android:allowBackup="false"` (`AllowBackup.js:23-35`). On Android 12+, some manufacturers still allow device-to-device transfer with that flag, and a missing `<device-transfer>` section leaves that mode fully enabled (behavior-changes-12; autobackup docs). @expo/config-plugins 57.0.13 cannot write `dataExtractionRules`. The rule must land before the first database.

`verify-apk.sh` runs `printf | grep -qxF` under `pipefail` (`scripts/verify-apk.sh:2,49`). `grep -q` exits at the first match, `printf` gets SIGPIPE on a long output, and the check reports a false mismatch.

## Requirements

### Problem Statement
No standalone APK is built or checked for a PR head, the backup exclusion does not cover device transfer on all Android 12+ devices, and the APK check can fail falsely on long aapt2 output.

### Target Users
Testers and reviewers who check the build of a PR head; the owner, whose no-backup rule must hold before real data exists; builders who rely on the APK check.

### User Stories
1. As a tester, I want CI to build and check a release-variant APK of the PR head that opens without Metro, and the docs to tell me how to build, verify and install the same APK locally, so that I can test the PR on a device without Metro.
2. As a tester, I want the job log to show the head SHA CI built, both verified lines and each APK's SHA-256, so that I know which commit CI checked and with what result.
3. As the owner, I want every build to exclude app data from cloud backup and device-to-device transfer on old and new Android, proven inside the APK, so that the settled no-backup rule holds before the first database.
4. As a builder, I want `verify-apk.sh` to check both APKs and never fail falsely on long output or on shortened resource paths, and to fail when a backup rule is missing, so that a red check means a real fault.
5. As the owner, I want the docs to say plainly that the test APK is not a release, what its signing key means for later updates, and that no APK is published until I decide, so that nobody ships it or relies on it for real data.

### Success Criteria
- [ ] For each PR head, `android-debug-build` checks out the head SHA, builds the debug APK and the release-variant APK, runs `verify-apk.sh` on both, and prints the head SHA and each SHA-256 in its log and job summary; the workflow holds no upload or publishing step.
- [ ] A release-variant APK built locally from the PR head with the commands of `docs/setup.md` contains `assets/index.android.bundle`, is not debuggable, is signed by the template certificate with SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`, and opens the empty Ledger on Pixel_API_36 with Metro stopped and the network off.
- [ ] In both APKs of that local build, the manifest has `allowBackup` false, and `dataExtractionRules` and `fullBackupContent` resolve to the resources `xml/data_extraction_rules` and `xml/full_backup_content` (the file path may be shortened in the release APK), whose `cloud-backup` and `device-transfer` sections and `full-backup-content` root exclude all nine domains.
- [ ] `scripts/verify-apk.test.ts` passes on bash 3.2 with more than 1 MiB of output after an early match and with shortened release resource paths, fails when a backup attribute, section or domain is missing, and exits 2 on bad usage.
- [ ] `docs/setup.md` explains how to build, verify and install both APKs locally, says the build is a test build and not a release, says a permanent signing key must be decided before the first build that holds real data, and says CI uploads no APK until the owner decides.
- [ ] The PR body records the `android-debug-build` duration of the head run against the 5 min 38 s baseline (estimate 9 to 12 min; recorded, not a pass mark).
- [ ] No file under `src/`, `prototype/`, `.github/pr-naming/` or `.dev/config.yaml` changes, and no existing test file is edited.

### Constraints
- Test build only: signed with the template's bundled `debug.keystore` (file SHA-256 `221e0a31…5e58` in expo 57.0.34 `template.tgz`; certificate SHA-256 `fac61745…3b9c`, checked with keytool); no secret, no private key, no store step (brief)
- No upload or publishing step in CI, not even commented out: the repository is public, so an artifact is a public download, and publishing a test APK is the owner's decision, still open (coordinator, 2026-12-30). The hash step is the last step, so a later change can add the upload as one step after it
- CI builds the PR head, not the merge commit (builder decision the brief delegates): the built bytes and the printed digests belong to the reviewed head. Cost: the Android job does not test the merge result; `typecheck-and-test` keeps the default merge ref
- The three APK criteria take their evidence from one local build of the exact PR head by the tester, in the machine slot; its digests need not equal CI's and are not compared (coordinator, 2026-12-30)
- Lead decisions (2026-12-30): one job, so the release build joins `android-debug-build` and both check names stay; four ABIs, as the template builds; `actions/checkout` and `actions/setup-java` left as they are; no `cross-platform-transfer` section (cross-platform transfer stays off because `allowBackup` is false and the app declares no iOS identity; add a section when iOS delivery starts); `versionCode` automation is a separate later change, and until then two builds are told apart by their commit and SHA-256; the permanent signing key is with the coordinator for the owner, and `docs/setup.md` states that it must be decided before the first build that holds real data, because Android refuses an update signed with another key and there is no backup
- `scripts/verify-apk.sh` and its tests run on bash 3.2.57, the only bash on the shared Mac, and on ubuntu-latest
- Workflow stays read-only (`contents: read`), no `pull_request_target`, actions outside `actions/*` pinned to a commit SHA; `on`, `permissions` and `concurrency` unchanged — `.github/workflows/ci.yml:3-13,48`
- No database exists; the exclusion lands before the first one. expo-sqlite's default directory is `persistentFilesDirectory/SQLite` (expo-sqlite `SQLiteModule.kt`), covered by the `file` domain exclusion
- The rule covers Android 11 and older too: `fullBackupContent` is ignored on 12+, and `dataExtractionRules` does not exist before 12 (behavior-changes-12; autobackup docs)
- Both sections exclude all nine domains; a missing `device-transfer` section leaves that mode enabled (autobackup docs)
- The release APK shortens resource paths (AGP `--shorten-resource-paths`), so checks find rule files by resource name, never by a `res/xml/` path
- Do not edit `src/` or existing test files; new tests go in new files (coordinator, 2026-12-30)
- The dev starts no local Gradle build and no emulator; CI is the first release build (coordinator, 2026-12-30)
- Owner-review: the PR edits `.github/workflows/ci.yml` (brief), `docs/context.md` (`.orpus/config.toml:24`) and `.orpus/protocol/process-contract.md` (its line 3). The contract is proposed with `--owner-review`
- Branch `ci/standalone-test-build`; PR title `ci(android): build a standalone test APK`

### Open Questions
- None for this change. Publishing a test APK is the owner's decision, outside this change (see Constraints).

## Scope

### In Scope

- `.github/workflows/ci.yml`: head checkout in `android-debug-build`, release build, check of both APKs, a last step that prints the head SHA and both SHA-256 values to the log and job summary; no upload
- `package.json`: `android:build` builds both variants; `android:verify` checks both APKs
- `scripts/verify-apk.sh`: here-strings, bash 3.2, two APKs, `AAPT2` override, manifest checks, rule files found by resource name, release bundle and debuggable checks; new `scripts/verify-apk.test.ts`
- New local config plugin `plugins/withNoBackupOrTransfer.ts` and its test; `app.json` `plugins` entry
- `docs/setup.md` (Build section for both variants, local verify and install, not a release, key warning, no upload until the owner decides, backup rules and the cross-platform reason), `docs/context.md` decision rows, `.orpus/protocol/process-contract.md` Gates, `.dev/project.md` Build Commands

### Brief scope items to scenarios and criteria

| Brief item | Spec requirement | Criteria |
|------------|------------------|----------|
| 1 Release variant, template key, docs | Standalone test APK from every PR head; Test APK documented as not a release | `ci-android-debug-build`, `workflow-builds-both-and-verifies-both`, `release-apk-standalone-and-template-signed`, `release-apk-opens-without-metro`, `verify-fails-on-non-standalone-release`, `docs-test-apk-build-verify-install`, `decision-log-and-gates-updated` |
| 2 Head SHA, SHA-256, check names; upload waits for the owner | Head checkout and printed digests, with no upload; CI on every pull request | `workflow-head-digests-and-safety`, `job-log-shows-head-sha-digests-and-verified-lines` |
| 3 Pipe-safe script, long input, both APKs | Pipe-safe check of both APKs | `verify-passes-on-long-output`, `verify-long-output-test-catches-the-pipe-fault`, `verify-names-apk-and-field`, `verify-usage-exit-2`, `verify-passes-on-shortened-release-paths` |
| 4 Backup and transfer exclusion, old and new Android, proven in the APK, can fail | No backup or transfer of app data | `plugin-excludes-every-domain-in-every-section`, `plugin-covers-android-11-and-older`, `plugin-tests-catch-weakened-rules`, `backup-rules-in-both-built-apks`, `verify-fails-on-missing-backup-rule` |
| Guards | — | `ci-typecheck-and-test`, `scope-guard` |

Evidence from the job log: `job-log-shows-head-sha-digests-and-verified-lines`. Evidence from one local build of the exact PR head by the tester, waiting for the machine slot: `release-apk-standalone-and-template-signed`, `release-apk-opens-without-metro`, `backup-rules-in-both-built-apks`; their digests are not compared with CI. The prototype digest stays a process-contract gate.

### Out of Scope

- Separate change, after the owner decides: publishing test APKs (one upload step after the hash step)
- Separate change: tests under `TZ=Asia/Ho_Chi_Minh` and the slow first App test (brief item 5)
- Separate change: the "Open debugger to view warnings" logcat check (brief item 6)
- Separate change: `actions/setup-java` upgrade, the stale `/dev-workflow:init` sentence in `.dev/project.md`, npm audit findings (brief item 7)
- Separate change: `versionCode` automation per candidate
- Separate change: trimming the template permissions (`SYSTEM_ALERT_WINDOW`, `VIBRATE`, external storage) before a real release
- A release process, a permanent signing key, store submission
- A `cross-platform-transfer` rule section (until iOS delivery starts)
- Storage, entry recording, date rules, UI components, `src/`, `prototype/`, `.github/pr-naming/`, `.dev/config.yaml`, repository settings
- iOS backup exclusions (`TECHSTACK.md:26` puts them before iOS delivery)

## Affected Areas

| Area | Impact |
|------|--------|
| `.github/workflows/ci.yml` | Head checkout, release build, printed hashes, no upload (owner-review) |
| `package.json` | Build and verify scripts cover both variants |
| `scripts/verify-apk.sh`, `scripts/verify-apk.test.ts` | Rewritten check and its first tests |
| `plugins/withNoBackupOrTransfer.ts` and test, `app.json` | New backup and transfer exclusion |
| `docs/setup.md`, `docs/context.md`, `.orpus/protocol/process-contract.md`, `.dev/project.md` | Docs and gates (`docs/context.md` and the process contract are owner-review) |

## Dependencies

- The coordinator re-reads the proposal after the scope change; the tester ACKs the contract before any code
- The tester's machine slot (Gradle and Pixel_API_36) for the three local-build criteria
- The owner's decision on publishing test APKs, for a later change only

## Risks

| Risk | Mitigation |
|------|------------|
| Added CI time: release adds JS bundling with Hermes, release native compile for four ABIs and `lintVitalRelease`. Estimate +3.5 to 6 min over the 5 min 38 s baseline, so 9 to 12 min; PR runs get no Gradle cache write (`setup-gradle` writes from the default branch) | One Gradle invocation for both variants; `timeout-minutes: 60` stays; the head run's duration goes in the PR body (task 5.2) |
| A check written against debug paths passes on debug and fails on release, because AGP shortens release resource paths | The script resolves rule files by resource name; the fake aapt2 returns short paths for release |
| CI's release APK and the tester's local build differ in bytes | The APK criteria use the local build only and compare no digests with CI; both builds run the same `verify-apk.sh` |
| Testers still need a local build until the owner decides on publishing | `docs/setup.md` gives the full build, verify and install steps |
| Someone treats the test APK as a release, or installs it on a device with real data | `docs/setup.md` says it is not a release and that the key is public; the app has no storage yet |
| The template key is public, so anyone can sign an APK that updates the test install | Testers check the certificate against the pinned digest before installing |
| bash 3.2 lacks newer features | The script uses bash 3.2 syntax; its tests run under `/bin/bash` on the Mac and on ubuntu-latest |
| A fork PR has not been run | The checkout README documents the PR-head `ref`, and GitHub keeps fork heads in the base repository under `refs/pull/<n>/head`; the job needs no secret. No blocker is known, but none was tried |
| `lintVitalRelease` has not run on the rule files | The cached lint 31.12.0 detector reports only children other than `include` and `exclude`, and the rules have only `exclude`; the first CI run is the real build |
| The dangerous mod may not be idempotent on repeated prebuild | It overwrites both files with fixed content; task 1.2 runs prebuild twice and compares |

## Decision Rationale (WHY)

### Why one job, the template key, a local plugin, an aapt2 check of the built APKs and no upload?

**Context:** Testers need a standalone APK without secrets; the no-backup rule needs native config that Expo does not generate; the APK check must be trustworthy; publishing from a public repository is the owner's call.
**Decision:**
- Build `assembleDebug assembleRelease` in one Gradle call in `android-debug-build`, from the head SHA, check both APKs, and print the head SHA and both SHA-256 values in the log and summary as the last step.
- Upload nothing until the owner decides; keep the job so that the upload is one later step.
- Keep the template's release signing with its bundled debug key, documented as test-only, with the certificate digest pinned.
- Write `data_extraction_rules.xml` (two sections) and `full_backup_content.xml` and the manifest attributes from a small local config plugin, unit-tested on its pure functions.
- Read the compiled manifest and rule files inside each APK with aapt2, finding the files by resource name, and prove with fake aapt2 output that the check fails on a missing rule and passes on long output and short paths.

**Alternatives:**
- Uploading the APKs as artifacts now: a public download from a public repository, which the owner has not decided.
- A separate release job: shorter wall time, twice the runner minutes and a new check name.
- A generated or secret release key: needs a secret, which the brief forbids, and does not make the build a release.
- Committing `android/` with hand-edited XML: two sources of truth; prebuild would overwrite it.
- `withAndroidManifest` only, with `allowBackup="false"`: leaves device transfer open on some Android 12+ devices.
- A `cross-platform-transfer` section with excludes only: the docs call the section incomplete without `platform-specific-params`, and AOSP keeps the mode off for this app anyway (oracle critique M4).
- Checking only the generated files after prebuild: does not prove what the APK carries.
- Building the merge commit: matches the merge result, but the checked bytes would not be the reviewed head.

**Trade-offs:** The Android job gets slower (estimate 9 to 12 min). Testers still build locally until the owner decides. The template key is public. One dangerous mod.
