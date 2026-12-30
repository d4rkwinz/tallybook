# Delta for Delivery Pipeline

## ADDED Requirements

### Requirement: Standalone test APK from every PR head
The CI job `android-debug-build` SHALL check out the pull request head commit (`github.event.pull_request.head.sha`), or the pushed commit on `main`, and SHALL build both the debug APK and the release-variant APK from it. The release-variant APK SHALL embed the JavaScript bundle, so that it opens without Metro, and SHALL be signed only with the debug key bundled in the public Expo SDK 57 template, whose certificate SHA-256 is `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. The job SHALL use no secret, no private key and no store step. It is a test build, not a release.

#### Scenario: Release variant embeds the bundle
- WHEN the release-variant APK built from the PR head is listed with `unzip -Z1`
- THEN it contains `assets/index.android.bundle`, the debug APK does not, and `aapt2 dump badging` of the release-variant APK prints no `application-debuggable` line

#### Scenario: Signed with the public template key only
- WHEN `apksigner verify --print-certs` runs on the release-variant APK
- THEN it verifies with exactly one signer whose certificate SHA-256 is `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`

#### Scenario: Head, not merge commit
- WHEN CI runs for a pull request whose merge commit differs from its head
- THEN the `android-debug-build` checkout resolves to the head SHA, while `typecheck-and-test` keeps the merge commit

#### Scenario: Opens without Metro
- WHEN the release-variant APK built from the PR head is installed on the AVD Pixel_API_36 with no Metro running and the network off, and the app is cold-started
- THEN it shows the empty Ledger in the device language, with no red error screen

### Requirement: Head checkout and printed digests, with no upload
The system SHALL make the `android-debug-build` job print, after the APK check, the head SHA and the SHA-256 of the debug APK and of the release-variant APK, in its step log and in the job summary. The workflow SHALL hold no upload or publishing step: no `actions/upload-artifact`, no other upload and no commented-out upload step. The repository is public, so an artifact would be a public download, and publishing a test APK waits for the owner's decision. The hash step SHALL be the last step of the job, so that a later change can add an upload as one step after it. The check names `typecheck-and-test` and `android-debug-build` SHALL stay unchanged.

#### Scenario: Head SHA and digests in the log
- WHEN a person reads `gh run view <run-id> --log` for the run of a PR head
- THEN the `android-debug-build` checkout prints the PR head SHA reported by `gh pr view --json headRefOid`, the APK check prints a verified line for each variant, and the hash step prints that head SHA and one SHA-256 line for each APK

#### Scenario: No upload
- WHEN the workflow file is read
- THEN it holds no upload or publishing step, and the hash step is the last step of `android-debug-build`

#### Scenario: Missing APK fails the job
- WHEN an expected APK is not produced
- THEN the APK check or the hash step fails the job

### Requirement: Pipe-safe check of both APKs
The system SHALL provide `scripts/verify-apk.sh`, which takes the debug APK and the release-variant APK as two required arguments and checks each one. It SHALL read aapt2 output through here-strings, with no pipe into `grep -q` or `grep -m`, so that a match early in a long output cannot fail through SIGPIPE under `pipefail`. It SHALL run on bash 3.2 and later. It SHALL allow the aapt2 binary to be overridden by the `AAPT2` environment variable for tests. For each APK it SHALL check the package, the minimum SDK, both launcher labels, the backup attributes and the rule files, finding each rule file by its resource name and never by a `res/xml/` path; for the release-variant APK it SHALL also check the embedded bundle and the absence of `application-debuggable`.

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

### Requirement: Test APK documented as not a release
The system SHALL document in `docs/setup.md` how to build both APKs locally, check them with `npm run android:verify`, take the SHA-256 of each, check the release-variant signer against the template certificate SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`, and install them. It SHALL state that the release-variant APK is a test build and not a release, that its key ships in the public Expo template, and that a permanent signing key must be decided before the first build that holds real data, because Android refuses an update signed with another key and there is no backup. It SHALL state that CI uploads no APK because publishing a test APK waits for the owner's decision, say how two test builds are told apart, and say why cross-platform transfer stays off without its own rule section.

#### Scenario: Tester follows the docs
- WHEN a tester follows the build, verify and install steps in `docs/setup.md` on a clean clone of a PR head
- THEN the commands work as written, both APKs pass the check, and the release-variant signer matches the documented certificate SHA-256

#### Scenario: Wrong signer
- WHEN the release-variant signer certificate SHA-256 differs from the documented value
- THEN the docs tell the tester not to install it

## MODIFIED Requirements

### Requirement: CI on every pull request
The system SHALL run a GitHub Actions workflow on every pull request and on pushes to main, on GitHub-hosted runners, with read-only `contents` permission and no secrets. The job `typecheck-and-test` SHALL run the type check and the tests. The job `android-debug-build` SHALL build the debug APK and the release-variant test APK from a clean checkout of the head, run `scripts/verify-apk.sh` on both, and print their SHA-256 values. Each job SHALL have a `timeout-minutes`. Third-party actions outside `actions/*` SHALL be pinned to a full commit SHA. Superseded runs SHALL be cancelled only for pull requests. No step SHALL mask a failure. The Orpus gate is advisory, so the contract's `ci-check` criteria are what tie these jobs to the merge.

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
