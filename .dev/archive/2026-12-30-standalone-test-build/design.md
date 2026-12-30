# Design: standalone-test-build

**Type**: Feature · **Change-id**: standalone-test-build · **Size**: Large · **Path**: Bounded

## Overview

Three parts ship together because the check proves the other two: a standalone release-variant test APK built in CI from the PR head, a backup and transfer exclusion in the native config, and a pipe-safe APK check that reads both from the built APKs. CI uploads no APK: the repository is public, so an artifact would be a public download, and publishing a test APK waits for the owner's decision.

## Components

1. **Workflow** (`.github/workflows/ci.yml`, job `android-debug-build`): checkout `github.event.pull_request.head.sha || github.sha` → `npm ci` → prebuild → `./gradlew assembleDebug assembleRelease` → `verify-apk.sh <debug> <release>` → a last `shell: bash` step that prints the head SHA and `sha256sum` of both APKs through `tee -a "$GITHUB_STEP_SUMMARY"` (log and summary). No upload or publishing step; a later change can add an upload as one step after the hash step.
2. **Release signing**: unchanged template config. The release build type uses `signingConfigs.debug`, the public `debug.keystore` from the Expo template (template `android/app/build.gradle:100-115`), certificate SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. No secret enters the workflow.
3. **Config plugin** (`plugins/withNoBackupOrTransfer.ts`): `withAndroidManifest` sets three attributes on `<application>`; one `withDangerousMod` writes two fixed XML files under `android/app/src/main/res/xml/` in the generated source tree. Pure functions produce the XML and the manifest edit, so Jest tests them without prebuild.
4. **APK check** (`scripts/verify-apk.sh`, bash 3.2 compatible): per APK, captures `aapt2 dump badging`, `dump xmltree --file AndroidManifest.xml` and `dump resources` into variables and searches them with here-strings. The rule attributes resolve to the resources `xml/data_extraction_rules` and `xml/full_backup_content`; the script finds each by name in `dump resources`, reads its `(file) <path>` line and dumps that path, because the file path may be shortened in the release APK. Release adds `unzip -Z1` for the bundle and the debuggable check.

## Data flow

```
PR head SHA ─▶ checkout ─▶ prebuild (+ plugin writes manifest attrs and two rule files)
            ─▶ Gradle debug + release (release: export:embed, Hermes, lintVitalRelease,
               shortened resource paths, template key)
            ─▶ verify-apk.sh (badging, manifest, rule files by resource name, bundle)
            ─▶ sha256sum ─▶ step log + job summary   (no upload)
Tester ─▶ clean clone of the PR head ─▶ docs/setup.md build ─▶ android:verify,
          apksigner vs pinned digest ─▶ adb install -r
```

## Key decisions

- **Head SHA, not merge commit**: the built bytes and the printed digests belong to the reviewed head. `typecheck-and-test` keeps the merge ref, so integration type and test failures still show.
- **No upload** (coordinator, 2026-12-30): publishing a test APK from a public repository is the owner's decision, still open. The hash step stays last so the upload can be added later as one step.
- **One job** (lead decision): keeps both check names and shares one prebuild and Gradle daemon.
- **All nine domains excluded in both sections, path `.`**: a missing `device-transfer` section enables that mode; `<exclude>` takes precedence and applies recursively (autobackup docs). `file` covers expo-sqlite's `SQLite` directory under the files dir.
- **Both rule formats**: `fullBackupContent` for Android 11 and older, `dataExtractionRules` for 12+; `allowBackup="false"` stays for both.
- **No cross-platform section** (lead decision): AOSP keeps that mode off when `allowBackup` is false and the app declares no `platform-specific-params`; the docs call the section incomplete without them. Add it when iOS delivery starts.
- **Rule files by resource name**: AGP shortens resource paths in non-debuggable variants, so a `res/xml/` match would pass on debug and fail on release.
- **Digests printed to the log**: `gh run view` does not print the job summary; `gh run view --log` prints the step log.
- **APK evidence from a local build**: without an upload, the tester proves signature, bundle, backup rules and offline launch on one local build of the exact PR head; its digests need not equal CI's (builds are not reproducible byte for byte) and are not compared.
- **Fake aapt2 for tests**: the `AAPT2` override lets Jest drive every failure path, the long-output case and the short release paths without an Android SDK.

## CI time

The last debug-only run took 5 min 38 s. The release variant adds the JS bundle and Hermes compile (about 0.5 to 1 min), release native compile of the Expo modules for four ABIs (about 2 to 4 min), packaging, resource optimization and `lintVitalRelease` (about 0.5 to 1 min). Estimate: 9 to 12 min for the job. Not measured; task 5.2 records the real duration in the PR body. It is not a pass mark.
