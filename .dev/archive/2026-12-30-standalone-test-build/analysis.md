# Codebase Analysis: standalone-test-build

Generated: 2026-12-30
Scope: CI builds a standalone release-variant test APK (embedded JavaScript bundle, signed with the public Expo template debug key) from every PR head and prints the head SHA and both APK digests in the job log, with no upload (publishing a test APK waits for the owner, coordinator 2026-12-30); `scripts/verify-apk.sh` reads aapt2 output without pipes into `grep -q` and checks both APKs; the build excludes all app data from cloud backup and device-to-device transfer, on Android 12+ and on Android 11 and older. Brief scope items 1 to 4; items 5 to 7 moved to other changes (coordinator message, 2026-12-30).

## Code Facts

### Workflow and build
- [Direct] CI has two jobs, `typecheck-and-test` and `android-debug-build`, on `pull_request` and on pushes to `main`, with `permissions: contents: read` — `.github/workflows/ci.yml:3-9,16-17,32-33`
- [Direct] `android-debug-build` runs `npm ci`, `android:prebuild`, `android:build` and `android:verify`, and uploads nothing — `.github/workflows/ci.yml:49-52`
- [Direct] Both jobs use `actions/checkout@v4` with no `ref`, so a `pull_request` run checks out the event's default ref — `.github/workflows/ci.yml:21-23,37-39`
- [Direct] For `pull_request`, `GITHUB_SHA` is "the last merge commit of the pull request merge branch"; the head is `github.event.pull_request.head.sha` — https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows (read 2026-12-30)
- [Direct] actions/checkout documents "Checkout pull request HEAD commit instead of merge commit" with `ref: ${{ github.event.pull_request.head.sha }}`; its current major is v7 — https://github.com/actions/checkout README (read 2026-12-30)
- [Direct] The setup-java step is `actions/setup-java@v4` and the only third-party action is `gradle/actions/setup-gradle` pinned to a commit SHA — `.github/workflows/ci.yml:44-48`
- [Direct] `android:build` runs `./gradlew assembleDebug` only; `android:verify` passes only the debug APK path — `package.json:10-11`
- [Direct] The last `android-debug-build` run took 5 min 38 s (brief). No release variant has been timed — searched: `grep -rn "assembleRelease" .github package.json docs` (no hit)

### Release variant and signing (Expo SDK 57 template, `node_modules/expo/template.tgz` of expo 57.0.34)
- [Direct] The template's release build type signs with `signingConfigs.debug`, whose store is `debug.keystore` with password `android` and alias `androiddebugkey`, under the comment "Caution! In production, you need to generate your own keystore file." — template `android/app/build.gradle:100-115`
- [Direct] The template ships `android/app/debug.keystore` inside the public npm package; its SHA-256 is `221e0a3106aa4c3ccc154e0a418b55020b3f9ea6e84f92e8749cd9e2f39f5e58` — ran: `shasum -a 256 android/app/debug.keystore` on the extracted template.tgz
- [Direct] The template bundles JavaScript through Expo CLI (`bundleCommand = "export:embed"`) — template `android/app/build.gradle:21`
- [Direct] React Native's Gradle plugin skips bundling only for `debuggableVariants`, default `['debug', 'debugOptimized']`, so `release` gets the bundle — `node_modules/@react-native/gradle-plugin/react-native-gradle-plugin/src/main/kotlin/com/facebook/react/ReactExtension.kt:100-106` (0.86.3)
- [Direct] React Native: after a release build "you can terminate any running bundler instances, since all your framework and JavaScript code is bundled in the APK's assets" — https://reactnative.dev/docs/signed-apk-android (read 2026-12-30)
- [Direct] The template builds four ABIs (`reactNativeArchitectures=armeabi-v7a,arm64-v8a,x86,x86_64`) and has minify and resource shrinking off by default — template `android/gradle.properties`; template `android/app/build.gradle:116-118`
- [Direct] `app.json` sets `versionCode` 1 and `version` 0.1.0 — `app.json:5,14`

### Backup and transfer
- [Direct] The owner settled device-only storage with no backup — `docs/context.md:19`; `TECHSTACK.md:12`
- [Direct] The architecture asks to "Exclude the database from OS backup and device transfer on Android now" — `TECHSTACK.md:26`; `DATA_MODEL.md:41` asks for "explicit backup and transfer exclusions"
- [Direct] `app.json` sets `android.allowBackup: false`, and `@expo/config-plugins` 57.0.13 writes only `android:allowBackup` from it — `app.json:15`; `node_modules/@expo/config-plugins/build/android/AllowBackup.js:23-35`
- [Direct] @expo/config-plugins 57.0.13 has no support for `dataExtractionRules` or `fullBackupContent` — searched: `grep -rln "dataExtractionRules\|fullBackupContent" node_modules/@expo/config-plugins/build node_modules/@expo/prebuild-config/build` (no hit)
- [Direct] Android 12: "On devices from some device manufacturers, specifying `android:allowBackup="false"` does disable backups to Google Drive, but doesn't disable D2D transfers for the app." — https://developer.android.com/about/versions/12/behavior-changes-12 (read 2026-12-30)
- [Direct] Android 12: "the `android:fullBackupContent` attribute that points to the old config is ignored on devices running Android 12 or higher"; apps "must also specify another set of XML backup rules to support devices that run Android 11 (API level 30) or lower" — behavior-changes-12; https://developer.android.com/identity/data/autobackup
- [Direct] "If there are no rules for a particular backup mode, such as if the `<device-transfer>` section is missing, that mode is fully enabled for all content except for `no-backup` and `cache` directories." — https://developer.android.com/identity/data/autobackup
- [Direct] Valid domains are root, file, database, sharedpref, external, device_root, device_file, device_database, device_sharedpref; `<exclude>` takes precedence; a directory rule applies recursively — https://developer.android.com/identity/data/autobackup
- [Direct] `<cross-platform-transfer platform="ios">` exists "Starting from Android 16 QPR2 (API level 36.1)" and takes `<include>`, `<exclude>` and a `<platform-specific-params bundleId teamId contentVersion/>` element that the docs say you "must include" — https://developer.android.com/identity/data/autobackup
- [Direct] The project compiles against android-36 with build-tools 36.0.0 and AGP 8.12.0 — `docs/setup.md:16-20`
- [Supported] Cross-platform transfer stays off for this app without its own section: in AOSP `android16-qpr2-release`, `BackupEligibilityRules.isAppBackupAllowed` returns `allowBackup && appSupportsCrossPlatformTransfer(...)` for that mode, and support needs `platform-specific-params`, which the app does not declare; `allowBackup` is false — `app.json:15`; oracle critique M4 (2026-12-30), read from AOSP source. So the change leaves the section out (lead decision, 2026-12-30)
- [Direct] AGP 8.12 lint `FullBackupContent` (lint-checks 31.12.0) is Fatal and reports "Unexpected element" for children other than `include` and `exclude`; it ignores section names — ran: string extraction of `FullBackupContentDetector*.class` from the cached lint-checks-31.12.0.jar; oracle critique M4 (bytecode read)
- [Direct] AGP 8.12.0 runs `OptimizeResourcesTask` with `--shorten-resource-paths` for every non-debuggable variant (`android.enableResourceOptimizations` defaults to true), so in the release APK `res/xml/data_extraction_rules.xml` gets a short path such as `res/4j.xml`, while the resource name `xml/data_extraction_rules` stays; the debug APK keeps long paths — oracle critique M1 (AGP bytecode, and `aapt2 optimize --shorten-resource-paths` from build-tools 36.0.0 on a sample APK)
- [Direct] aapt2 36.0.0 prints the attribute as `android:allowBackup(0x01010280)=false` in `dump xmltree` — oracle critique S4
- [Direct] expo-sqlite's default directory is `persistentFilesDirectory` + `/SQLite` — https://github.com/expo/expo/blob/main/packages/expo-sqlite/android/src/main/java/expo/modules/sqlite/SQLiteModule.kt (read 2026-12-30); the coordinator states it resolves under `filesDir`, which is in the `file` domain
- [Direct] No database exists yet — `.dev/project.md:7`; `package.json:18-25`
- [Direct] Expo resolves local plugins with extensions `.js`, `.cjs`, `.mjs`, `.ts`, `.cts`, `.mts` — `node_modules/@expo/config-plugins/build/utils/plugin-resolver.js:39`
- [Direct] Expo documents `withAndroidManifest` for the manifest and `withDangerousMod` for files no mod covers; no mod writes `res/xml` — https://docs.expo.dev/config-plugins/mods/ (read 2026-12-30)

### APK check script
- [Direct] `verify-apk.sh` runs `set -euo pipefail` and checks one APK path — `scripts/verify-apk.sh:2-8`
- [Direct] `check_line` runs `printf '%s\n' "$badging" | grep -qxF -- "$expected_line"` inside `if !` — `scripts/verify-apk.sh:49`
- [Direct] `found_line` runs `printf '%s\n' "$badging" | grep -m1 "^${prefix}" || true` — `scripts/verify-apk.sh:31`
- [Direct] The script uses no here-string — searched: `grep -n "<<<" scripts/verify-apk.sh` (no hit)
- [Supported] The fault: `grep -q` exits at the first match, `printf` then writes to a closed pipe and gets SIGPIPE (status 141), and under `pipefail` the pipeline fails, so `if !` reports a false mismatch once the output exceeds the pipe buffer after the match. `found_line` has the same early exit with `-m1`, hidden by `|| true` — `scripts/verify-apk.sh:2,31,49`; coordinator message 2026-12-30
- [Direct] The aapt2 path is fixed to `$sdk_root/build-tools/36.0.0/aapt2`, with no override for tests — `scripts/verify-apk.sh:16-20`
- [Direct] No test covers `verify-apk.sh` — searched: `grep -rln "verify-apk" src scripts` (no test file)

### Tests and docs
- [Direct] Jest uses the `jest-expo` preset with default test discovery (`*.test.ts(x)` anywhere outside `node_modules`) — `package.json:15-17`
- [Direct] `src/app/appConfig.test.ts` checks `allowBackup` false; the coordinator forbids editing src or existing test files in this change — `src/app/appConfig.test.ts:38-46`; coordinator message 2026-12-30
- [Direct] `docs/setup.md` says the debug build needs Metro and "A standalone candidate with an embedded bundle and offline checks comes later" — `docs/setup.md:79,113`
- [Direct] The APK identity gate names only `verified com.kobiqx.tallybook` from the debug APK — `.orpus/protocol/process-contract.md:15-16`
- [Direct] `.orpus/protocol/process-contract.md` is owner-review by its own line 3; `docs/context.md` is in `owner_review` — `.orpus/protocol/process-contract.md:3`; `.orpus/config.toml:24`
- [Direct] The repository is public, so a workflow artifact would be a public download; publishing a test APK is the owner's decision and still open — coordinator message, 2026-12-30
- [Direct] `gh run view <run-id>` prints jobs and annotations but not `$GITHUB_STEP_SUMMARY`; `gh run view <run-id> --log` prints step logs — oracle critique M2 (ran on the last PR run)
- [Direct] The template debug certificate SHA-256 is `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` (subject `CN=Android Debug, OU=Android, O=Unknown, L=Unknown, ST=Unknown, C=US`, valid 2014 to 2052) — ran: `keytool -list -v` and `keytool -exportcert | shasum -a 256` on `debug.keystore` from expo 57.0.34 `template.tgz`

## Execution Flow
1. **Entry**: `.github/workflows/ci.yml:android-debug-build`: a PR event or a push to main starts the job.
2. **Step**: `package.json:android:prebuild` → `expo prebuild` applies `app.json` plugins (expo-localization, and after this change the local backup plugin) to the generated `android/`.
3. **Step**: `package.json:android:build` → Gradle `assembleDebug` (after this change also `assembleRelease`, which runs `export:embed`, Hermes and `lintVitalRelease`).
4. **Step**: `scripts/verify-apk.sh` → aapt2 `dump badging` (after this change also `dump xmltree` and `dump resources`) per APK.
5. **Step** (new, last): head SHA and SHA-256 of each APK → step log and job summary. No upload.

## Affected Files
| File | Why |
|------|-----|
| `.github/workflows/ci.yml` | Head checkout, release build, printed hashes, no upload |
| `package.json` | `android:build` and `android:verify` cover both variants |
| `scripts/verify-apk.sh` | Here-strings, two APKs, manifest and rule-file checks, bundle and debuggable checks |
| `plugins/withNoBackupOrTransfer.ts` (new) | Writes both rule files and the manifest attributes |
| `app.json` | Adds the local plugin |
| `docs/setup.md`, `docs/context.md`, `.orpus/protocol/process-contract.md`, `.dev/project.md` | Local build, verify and install steps for both APKs; decision rows; gate commands |

## Conventions to Follow
- Third-party actions outside `actions/*` pinned to a commit SHA — `.github/workflows/ci.yml:48`
- Script output: one `mismatch <field>` line per difference, exit 1 on any mismatch, exit 2 on usage errors — `scripts/verify-apk.sh:6,41,61-62`
- Tests sit next to their code as `*.test.ts` — `.dev/project.md:24`
- Engineering prose in English; owner-review files named in the PR — `AGENTS.md`

## Tests Covering the Flow
- `src/app/appConfig.test.ts`: `allowBackup` false and the expo-localization entry in `app.json` (not edited here)
- None for `scripts/verify-apk.sh`, the workflow or the native backup rules today
