# Delta for Delivery Pipeline

Added after the archive, from F1 of the merge critique of PR 10 (apk-check-hardening): once the Ledger shows stored entries, an install over an app with entries does not show an empty Ledger. The scenario "Opens without Metro" now names a new install with no earlier app data. Nothing else in the requirement changes.

## MODIFIED Requirements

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
- WHEN the release-variant APK built from the PR head is newly installed, with no earlier app data, on the AVD Pixel_API_36 with no Metro running and the network off, and the app is cold-started
- THEN it shows the empty Ledger in the device language, with no red error screen
