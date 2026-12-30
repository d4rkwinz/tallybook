# Delta for Delivery Pipeline

## MODIFIED Requirements

### Requirement: CI on every pull request
The system SHALL run a GitHub Actions workflow on every pull request and on pushes to main, on GitHub-hosted runners, with read-only `contents` permission and no secrets. The job `typecheck-and-test` SHALL run the type check and the tests. The job `android-debug-build` SHALL build the debug APK and the release-variant test APK from a clean checkout of the head, run `scripts/verify-apk.sh` on both, and print their SHA-256 values. Each job SHALL have a `timeout-minutes`. Actions under `actions/*` SHALL be referenced by their major version tag, and `actions/setup-java` SHALL use major version v6 (`actions/setup-java@v6`) with the Temurin distribution and Java 17. Third-party actions outside `actions/*` SHALL be pinned to a full commit SHA. Superseded runs SHALL be cancelled only for pull requests. No step SHALL mask a failure. The Orpus gate is advisory, so the contract's `ci-check` criteria are what tie these jobs to the merge.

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

#### Scenario: Current setup-java major version
- WHEN the workflow file is read
- THEN `android-debug-build` sets up Java with `actions/setup-java@v6`, `distribution: temurin` and `java-version: '17'`, and no step refers to `actions/setup-java@v4`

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
- THEN none says that publishing a test APK waits for, or is pending, an owner decision, and none invites a later change to add an upload

### Requirement: Pipe-safe check of both APKs
The system SHALL provide `scripts/verify-apk.sh`, which takes the debug APK and the release-variant APK as two required arguments and checks each one. It SHALL read aapt2 output through here-strings, with no pipe into `grep -q` or `grep -m`, so that a match early in a long output cannot fail through SIGPIPE under `pipefail`. It SHALL run on bash 3.2 and later. It SHALL allow the aapt2 binary to be overridden by the `AAPT2` environment variable for tests. For each APK it SHALL check the package, the minimum SDK, both launcher labels, the backup attributes and the rule files, finding each rule file by its resource name and never by a `res/xml/` path. It SHALL check every file that `aapt2 dump resources` lists for a rule resource, in every configuration (for example `()` and `(v31)`), against the same rules, and name the configuration of a qualified file in its mismatch. It SHALL require `application-debuggable` in the debug APK. For the release-variant APK it SHALL also check the embedded bundle and the absence of `application-debuggable`.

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

#### Scenario: Wrong rule file for Android 12 and later
- WHEN `aapt2 dump resources` lists a correct `()` file and a second `(v31)` file for `xml/data_extraction_rules`, and the `(v31)` file includes data or lacks the `device-transfer` section
- THEN the script prints a mismatch that names that APK, `data_extraction_rules(v31)` and the fault, prints no verified line for that APK, and exits 1

#### Scenario: Correct rule files in two configurations
- WHEN both the `()` file and the `(v31)` file of a rule resource exclude all nine domains in every required section
- THEN the script exits 0 and prints a verified line for each variant

#### Scenario: Debug slot holds a non-debuggable APK
- WHEN the APK given as the debug APK has no `application-debuggable` line in its badging
- THEN the script prints `mismatch debug:debuggable` and exits 1

### Requirement: Test APK documented as not a release
The system SHALL document in `docs/setup.md` how to build both APKs locally, check them with `npm run android:verify`, take the SHA-256 of each, check the release-variant signer against the template certificate SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`, and install them. It SHALL state that the release-variant APK is a test build and not a release, that its key ships in the public Expo template, and that a permanent signing key must be decided before the first build that holds real data, because Android refuses an update signed with another key and there is no backup. It SHALL state that CI uploads no APK because the owner decided that no APK is published on GitHub in any form, the repository being public, and that testers build locally; say how two test builds are told apart; and say why cross-platform transfer stays off without its own rule section. It SHALL state, in its Backup and transfer section, that the backup rules do not stop `adb backup` or `adb shell run-as` from copying the data of the debug APK, also on Android 12 and later, because the debug APK is debuggable, so no real data goes into a debug build. `docs/context.md` SHALL record the same limit next to the no-backup rule.

#### Scenario: Tester follows the docs
- WHEN a tester follows the build, verify and install steps in `docs/setup.md` on a clean clone of a PR head
- THEN the commands work as written, both APKs pass the check, and the release-variant signer matches the documented certificate SHA-256

#### Scenario: Wrong signer
- WHEN the release-variant signer certificate SHA-256 differs from the documented value
- THEN the docs tell the tester not to install it

#### Scenario: Debug build limit documented
- WHEN the Backup and transfer section of `docs/setup.md` and the no-backup rows of `docs/context.md` are read
- THEN both say that `adb backup` and `run-as` can copy the data of a debug build, also on Android 12 and later, and both say never to keep real data in a debug build
