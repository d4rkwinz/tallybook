# Delta for Delivery Pipeline

## MODIFIED Requirements

### Requirement: CI on every pull request
The system SHALL run a GitHub Actions workflow on every pull request and on pushes to main, on GitHub-hosted runners, with read-only `contents` permission and no secrets. The job `typecheck-and-test` SHALL run the type check and the tests. The job `android-debug-build` SHALL build the debug APK and the release-variant test APK from a clean checkout of the head, run `scripts/verify-apk.sh` on both, and print their SHA-256 values. Each job SHALL have a `timeout-minutes`. Actions under `actions/*` SHALL be referenced by a major version tag; `actions/setup-java` SHALL set up the Temurin distribution of Java 17. Third-party actions outside `actions/*` SHALL be pinned to a full commit SHA. Superseded runs SHALL be cancelled only for pull requests. No step SHALL mask a failure. The Orpus gate is advisory, so the contract's `ci-check` criteria are what tie these jobs to the merge.

#### Scenario: Green head
- WHEN a pull request head has no type error, all tests pass and both APKs pass the check
- THEN both jobs end with success

#### Scenario: Failing test turns the job red
- WHEN a test assertion fails on the head
- THEN the `typecheck-and-test` job ends with failure

#### Scenario: Type error turns the job red
- WHEN the head has a TypeScript type error
- THEN the `typecheck-and-test` job ends with failure

#### Scenario: No masking
- WHEN the workflow file is read
- THEN no step uses `continue-on-error`, `|| true` or another construct that hides a non-zero exit

#### Scenario: Runs on main finish
- WHEN two pushes to main follow each other quickly
- THEN the first run is not cancelled, because `cancel-in-progress` is true only for `pull_request` events

#### Scenario: Java set up by a major tag
- WHEN the workflow file is read
- THEN `android-debug-build` sets up Java with `actions/setup-java@v<major>`, `distribution: temurin` and `java-version: '17'`

### Requirement: Head checkout and printed digests, with no upload
The system SHALL make the `android-debug-build` job print, after the APK check, the head SHA and the SHA-256 of the debug APK and of the release-variant APK, in its step log and in the job summary. The workflow SHALL hold no upload or publishing step: no `actions/upload-artifact`, no release, no other upload and no commented-out upload step. The owner decided that no APK is published on GitHub in any form, neither as an artifact nor as a release, because the repository is public: CI builds, verifies and prints the SHA-256, and testers build the APKs locally. The hash step SHALL be the last step of the job. The check names `typecheck-and-test` and `android-debug-build` SHALL stay unchanged.

#### Scenario: Head SHA and digests in the log
- WHEN a person reads `gh run view <run-id> --log` for the run of a PR head
- THEN the `android-debug-build` checkout prints the PR head SHA reported by `gh pr view --json headRefOid`, the APK check prints a verified line for each variant, and the hash step prints that head SHA and one SHA-256 line for each APK

#### Scenario: No upload
- WHEN the workflow file is read
- THEN it holds no upload or publishing step, the hash step is the last step of `android-debug-build`, and its comment states that no APK goes on GitHub because the repository is public

#### Scenario: Missing APK fails the job
- WHEN an expected APK is not produced
- THEN the APK check or the hash step fails the job

#### Scenario: No text calls publishing open
- WHEN `docs/context.md`, `docs/setup.md`, `.github/workflows/ci.yml` and this spec are read
- THEN none says that publishing a test APK waits for, or is pending, a decision of the owner, and none invites a later change to publish an APK

### Requirement: Pipe-safe check of both APKs
The system SHALL provide `scripts/verify-apk.sh`, which takes the debug APK and the release-variant APK as two required arguments and checks each one. It SHALL read aapt2 output through here-strings, with no pipe into `grep -q` or `grep -m`, so that a match early in a long output cannot fail through SIGPIPE under `pipefail`. It SHALL run on bash 3.2 and later. It SHALL allow the aapt2 binary to be overridden by the `AAPT2` environment variable for tests. For each APK it SHALL check the package, the minimum SDK, both launcher labels, the backup attributes and the rule files, finding each rule file by its resource name and never by a `res/xml/` path. Each rule resource SHALL have exactly one value, a file in the default configuration (`() (file) <path> type=XML`); any other value, a second value, or a value only in another configuration SHALL be a mismatch `<variant>:<resource>-variants` listing the values found, where `<resource>` is `data_extraction_rules` or `full_backup_content` (a lead default, not an owner decision). Each rule file SHALL equal the one expected list, in order and with its nesting, with depth measured from the root element and not from fixed indents, so that a file printed with an `N:` namespace line and every indent 2 deeper is judged the same: the root element, then for `data_extraction_rules` the sections `cloud-backup` and `device-transfer` in that order one level below it, each holding the nine excludes with `path="."` in the order root, file, database, sharedpref, external, device_root, device_file, device_database, device_sharedpref one level below the section, and for `full_backup_content` the same nine excludes one level below the root; any difference, including an exclude listed twice, SHALL be a mismatch `<variant>:<resource>:layout`. The manifest SHALL have exactly one `<application>` element; any other count SHALL be a mismatch `<variant>:application`. It SHALL read `android:allowBackup`, `android:dataExtractionRules` and `android:fullBackupContent` only from the `<application>` element, and SHALL report any `android:backupAgent` in the manifest as `<variant>:backupAgent`. It SHALL require `application-debuggable` in the debug APK. For the release-variant APK it SHALL also check the embedded bundle and the absence of `application-debuggable`. A failed `aapt2` dump of the badging, the manifest, the resources or a rule file SHALL be a mismatch.

#### Scenario: Long output with an early match
- WHEN aapt2 prints the expected badging lines first, followed by more than 1 MiB of other lines
- THEN the script exits 0 and prints `verified com.kobiqx.tallybook` for each APK

#### Scenario: Shortened resource path in the release APK
- WHEN `aapt2 dump resources` reports `xml/data_extraction_rules` and `xml/full_backup_content` at short paths such as `res/4j.xml` and `res/br.xml` for the release APK, while the debug APK keeps `res/xml/` paths
- THEN the script dumps those paths, exits 0 and prints a verified line for each variant

#### Scenario: One mismatch per field
- WHEN one expected field differs in either APK
- THEN the script prints `mismatch <apk>:<field>` naming that APK and field, and exits 1

#### Scenario: Missing argument
- WHEN the script runs with fewer than two existing APK paths
- THEN it prints the usage and exits 2

#### Scenario: A rule resource with another value than one default file
- WHEN `aapt2 dump resources` lists for a rule resource a second value such as a `(v31)` file, good or bad, a `(v31) @xml/other` reference, a `(v31) @null` reference, a `() @xml/other` reference beside a `(land)` file, or only a `(land)` file
- THEN the script prints `mismatch <variant>:<resource>-variants` listing the values found, with `<resource>` `data_extraction_rules` or `full_backup_content` (for example `mismatch release:data_extraction_rules-variants`), prints no verified line for that APK, and exits 1

#### Scenario: Rules out of order or nesting
- WHEN `data_extraction_rules` has empty `cloud-backup` and `device-transfer` sections followed by excludes directly under the root, `device-transfer` nested inside `cloud-backup`, `device-transfer` before `cloud-backup`, two excludes in another order, or one exclude listed twice; or `full_backup_content` has two excludes in another order, one exclude nested in another, or one exclude listed twice
- THEN the script prints `mismatch <variant>:data_extraction_rules:layout` or `mismatch <variant>:full_backup_content:layout` and exits 1

#### Scenario: Correct rules printed with a namespace line
- WHEN a correct `data_extraction_rules` file is printed with an `N: android=...` line above the root and every indent 2 deeper, as aapt2 36.0.0 prints a file that declares `xmlns:android`
- THEN the script prints a verified line for that APK

#### Scenario: Backup attributes on another element
- WHEN `<application>` has `android:allowBackup` true and an `<activity>` has it false, or `android:dataExtractionRules` or `android:fullBackupContent` is only on an `<activity>`
- THEN the script prints `mismatch <variant>:allowBackup`, `mismatch <variant>:dataExtractionRules` or `mismatch <variant>:fullBackupContent` and exits 1

#### Scenario: Two application elements
- WHEN the manifest has two `<application>` elements, the first with `android:allowBackup` true and the second with it false, as `aapt2 link` 36.0.0 accepts
- THEN the script prints `mismatch <variant>:application` and exits 1

#### Scenario: Backup agent declared
- WHEN the manifest of the debug APK or of the release APK declares an `android:backupAgent`, printed as aapt2 36.0.0 prints a string attribute
- THEN the script prints `mismatch <variant>:backupAgent` for that APK and exits 1

#### Scenario: Debug slot holds a non-debuggable APK
- WHEN the APK given as the debug APK has no `application-debuggable` line in its badging
- THEN the script prints `mismatch debug:debuggable`, prints no verified line for the debug slot, and exits 1

#### Scenario: A failed aapt2 dump
- WHEN `aapt2 dump badging`, the manifest dump or `aapt2 dump resources` fails for an APK
- THEN the script prints `mismatch <variant>:badging`, `<variant>:manifest` or `<variant>:resources` and exits 1

### Requirement: Test APK documented as not a release
The system SHALL document in `docs/setup.md` how to build both APKs locally, check them with `npm run android:verify`, take the SHA-256 of each, check the release-variant signer against the template certificate SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`, and install them. It SHALL state that the release-variant APK is a test build and not a release, that its key ships in the public Expo template, and that a permanent signing key must be decided before the first build that holds real data, because Android refuses an update signed with another key and there is no backup. It SHALL state that CI uploads no APK because the owner decided that no APK is published on GitHub in any form, the repository being public, and that testers build locally; say how two test builds are told apart; and say why cross-platform transfer stays off without its own rule section. Its Backup and transfer section, and `docs/context.md` next to the no-backup rule, SHALL state: the debug APK is debuggable, so `adb shell run-as` can copy its data on every Android version; on Android 12 and later, `adb backup` can copy it too, because Android then ignores `allowBackup` for a debuggable app that targets Android 12 or later, as this app does; on Android 11 and older, `allowBackup` false stops `adb backup`; never keep real data in a debug build.

#### Scenario: Tester follows the docs
- WHEN a tester follows the build, verify and install steps in `docs/setup.md` on a clean clone of a PR head
- THEN the commands work as written, both APKs pass the check, and the release-variant signer matches the documented certificate SHA-256

#### Scenario: Wrong signer
- WHEN the release-variant signer certificate SHA-256 differs from the documented value
- THEN the docs tell the tester not to install it

#### Scenario: Debug build limit documented
- WHEN the Backup and transfer section of `docs/setup.md` and the no-backup row of `docs/context.md` are read
- THEN both say that `run-as` can copy the data of a debug build on every Android version, that `adb backup` can on Android 12 and later for a debuggable app that targets Android 12 or later, as this app does, and not on Android 11 and older, and never to keep real data in a debug build
