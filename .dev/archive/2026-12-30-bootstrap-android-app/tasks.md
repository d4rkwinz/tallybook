# Tasks: bootstrap-android-app

## Progress: [15/15]

## 0. Contract (after the lead approves, before any code)

- [x] 0.1 Propose the contract from `.dev/changes/bootstrap-android-app/criteria.draft.json` with `orpus contract propose --id bootstrap-android-app --branch feat/bootstrap-android-app --file <criteria> --owner-review`. The PR edits the owner-review files `docs/context.md`, `docs/delivery.md` and `.orpus/protocol/process-contract.md`. Wait for the tester's ACCEPT before writing code, and propose a new rev after a CHANGES ack. Check: `orpus contract show bootstrap-android-app` shows the ACCEPT ack

## 1. Project skeleton

- [x] 1.1 Pin the newest Node 24 LTS patch in `.nvmrc`. Scaffold the Expo SDK 57 blank TypeScript template (`expo-template-blank-typescript@57.0.36`) into the repository root with npm, then delete the template's root `App.tsx`. Set `app.json`: `name` "Tallybook", `slug` "tallybook", `version` "0.1.0" (a proposal), `android.package` com.kobiqx.tallybook, `android.versionCode` 1 and `android.allowBackup` false. Keep the template icons unchanged. Install the runtime modules with `npx expo install expo-localization react-native-safe-area-context`, and add `["expo-localization", {"supportedLocales": {"android": ["en", "vi"]}}]` to `plugins`. Extend `.gitignore` with `node_modules/`, `.expo/`, `/android/` and `/ios/`. Check: `npx expo-doctor` passes, `npx expo install --check` reports no mismatch, and `git status` shows no file under `prototype/`
- [x] 1.2 Add the test tooling with `npx expo install jest-expo jest @types/jest @testing-library/react-native -- --save-dev` and `npm install --save-dev test-renderer@~1.2.0`. 1.3.x needs React 19.3 through react-reconciler 0.34, while SDK 57 pins React 19.2.3. Set the Jest preset `jest-expo`, `tsconfig.json` `strict: true` and `types: ["jest"]`, and the scripts `typecheck` (`tsc --noEmit`) and `test` (`jest`). Check: `npm ls test-renderer react` shows no invalid peer, `npm run typecheck` exits 0, and `npx tsc --showConfig` contains `"strict": true`

## 2. Pure language rules and config (tests first)

- [x] 2.1 Write the failing tests for `resolveLanguage`: [vi-VN] → vi, [en-US] → en, [fr-FR, vi-VN] → vi, [fr-FR] → en, an entry with no code → en, and [] → en. Include a test named exactly "uses Vietnamese for a Vietnamese device and English for an English device", one named exactly "uses English for any other device language" (covering [fr-FR], a missing code and []), and one named exactly "resolves [fr-FR, vi-VN] to the language of the launcher name" (expects vi until task 4.1 records Android's launcher result). Then implement `src/app/i18n/language.ts` with `Language`, `FALLBACK_LANGUAGE = 'en'` (owner decision, 2026-12-30) and `resolveLanguage` · Test: `src/app/i18n/language.test.ts`
- [x] 2.2 Write the failing parity test named exactly "has the same non-empty keys in Vietnamese and English". Then implement `src/app/i18n/strings.ts` typed `Record<Language, Strings>` with `monthLabel`, `spent`, `emptyHistory` and `appName`, and a comment marking the English copy as a draft. Confirm that deleting a key fails `npm run typecheck` · Test: `src/app/i18n/strings.test.ts`
- [x] 2.3 Write the failing tests: 2026-12 → "Tháng 12, 2026" and "December 2026", 2027-05 → "Tháng 5, 2027" and "May 2027", plus January. Then implement `src/app/i18n/formatMonth.ts` from tables, without `Intl` · Test: `src/app/i18n/formatMonth.test.ts`
- [x] 2.4 Write the failing config test. `app.json` must have `android.package` com.kobiqx.tallybook, `android.allowBackup` false, `name` equal to `strings.en.appName` and `locales.vi` pointing to `locales/vi.json`, whose `android.app_name` equals `strings.vi.appName`. The `expo-localization` plugin entry must have `supportedLocales.android` equal to ["en", "vi"]. The backup and plugin assertions are in one test named exactly "turns OS backup off and configures expo-localization for en and vi". Then add `locales/vi.json` and the `locales` key · Test: `src/app/appConfig.test.ts`

## 3. Screen and wiring (tests first)

- [x] 3.1 Write the failing component tests. With vi strings and 2026-12, the screen shows "Tháng 12, 2026", "Đã chi", "0 ₫" and "Không có giao dịch.". With en strings, it shows "December 2026", "Spent", "0 ₫" and "No transactions.". No element has the accessibility role button or link, and each language's render contains no text from the other table. Then implement `src/features/ledger/LedgerScreen.tsx` with the Lam Đêm roles (`DESIGN.md:9-15`): a folded-mark glyph marked decorative, the month header, the #10213D summary with Spent and 0 with a smaller ₫, and the empty message. Add no add control; it is deferred to M1 · Test: `src/features/ledger/LedgerScreen.test.tsx`
- [x] 3.2 Write the failing App tests with mocked `expo-localization` `useLocales` and a mocked clock adapter. vi gives the Vietnamese screen, en gives the English screen, fr gives the English screen and [fr, vi] gives the Vietnamese screen. Changing the mock from en to vi and rerendering shows Vietnamese. Include a test named exactly "shows the empty Ledger in the device language". Add a test named exactly "shows the month of the local clock in each language": with the clock adapter mocked to 2027-05-21, it expects "Tháng 5, 2027" in Vietnamese and "May 2027" in English. Add a test named exactly "opens no database and renders no control". It asserts three things: package.json lists no expo-sqlite or other SQLite package, no file under `src/` imports one (scanned in the test), and the rendered App has no element with the role button or link and no TextInput. Then implement `src/platform/locale.ts` (`useDeviceLanguageCodes`), `src/platform/clock.ts` (`currentLocalMonth`, local time), `src/app/App.tsx` (SafeAreaProvider, StatusBar, wiring) and `index.ts` · Test: `src/app/App.test.tsx`

## 4. Build check and CI

- [x] 4.1 Add the npm scripts `android:prebuild` (`expo prebuild --platform android`), `android:build` (`cd android && ./gradlew assembleDebug`), `android:verify` (`scripts/verify-apk.sh android/app/build/outputs/apk/debug/app-debug.apk`) and `android` (`expo run:android`).
  - First, before the rest of this task, run the [fr, vi] check. Build, install on Pixel_API_36, set the device language list to exactly [Français (France), Tiếng Việt] and read the launcher label. Record the result in `docs/setup.md` (the list, the device, the image and the label seen). If Android shows Tallybook rather than Sổ Kỳ, change `resolveLanguage` and the test "resolves [fr-FR, vi-VN] to the language of the launcher name" to expect en, so the launcher and the screen agree, and note it in the PR.
  - Inspect the generated `android/app/src/main/res/values-b+vi/strings.xml`, `res/xml/locales_config.xml`, the `resourceConfigurations` line in `android/app/build.gradle` and the main activity's `configChanges`.
  - Write `scripts/verify-apk.sh`. It uses aapt2 from `$ANDROID_HOME/build-tools/36.0.0` (the version React Native 0.86.3 pins; CI runners also carry newer ones). It reads the expected values from the environment variables `EXPECT_PACKAGE` (default com.kobiqx.tallybook), `EXPECT_MIN_SDK` (default 24), `EXPECT_LABEL` (default Tallybook) and `EXPECT_LABEL_VI` (default Sổ Kỳ).
  - The script asserts that a badging line starts with `package: name='<EXPECT_PACKAGE>'`, and that whole lines equal `minSdkVersion:'<EXPECT_MIN_SDK>'`, `application-label:'<EXPECT_LABEL>'` and `application-label-vi:'<EXPECT_LABEL_VI>'`. On any mismatch it exits 1 and prints `mismatch <field>: expected <value>, found <value>`. On success it prints `verified com.kobiqx.tallybook`.
  - Run the `prebuild-native-config` command of the contract after `CI=1 npm run android:prebuild`, and check that it prints `native-config-ok`.
  - Check: `npm run android:verify` exits 0 on the local debug build. Each of `EXPECT_PACKAGE=com.example.wrong`, `EXPECT_MIN_SDK=23` and `EXPECT_LABEL_VI=Wrong` makes it exit non-zero and name its field.
- [x] 4.2 Write `.github/workflows/ci.yml` (name CI) for `pull_request` and for `push` to main.
  - Permissions are `contents: read`, with no secrets and no `pull_request_target`. Concurrency is the group `ci-${{ github.ref }}` with `cancel-in-progress: ${{ github.event_name == 'pull_request' }}`. Checkout uses `persist-credentials: false`.
  - Job `typecheck-and-test`: ubuntu-latest, `timeout-minutes: 15`. It runs checkout, setup-node with `node-version-file: .nvmrc` and the npm cache, `npm ci`, `npm run typecheck` and `npm test -- --ci`.
  - Job `android-debug-build`: ubuntu-latest, `timeout-minutes: 60`. It runs checkout, setup-node, setup-java with Temurin 17, and `gradle/actions/setup-gradle` pinned to a full commit SHA (v6.5.0 is `e8fca55a592a1b6a1217db26eec54c8faaf5aceb` today; re-check when writing). Then `npm ci`, `npm run android:prebuild`, `npm run android:build` and `npm run android:verify`.
  - No step has `continue-on-error` or `|| true`.
  - Check: both jobs are green on the PR head. Record each job's wall time in the PR body (the 10–15 minute estimate is unmeasured). In a scratch copy, a planted failing assertion and a planted type error each make the same commands exit non-zero.

## 5. Docs and device check

- [x] 5.1 Update the docs and gate files.
  - Write `docs/setup.md` with a toolchain table (Node from `.nvmrc`, npm, JDK, Android SDK platform, build-tools 36.0.0, NDK, Gradle wrapper) and a direct-dependency table copied from `package-lock.json`.
  - Its steps cover install, test, build, run (`npm run android` starts Metro, which a debug APK needs), verify-APK, and switching the device language with an exact list for each step.
  - Its known limitations: English copy draft, add action deferred to M1, template icon, version 0.1.0 as a proposal. It also records that the expo-localization plugin adds Tallybook to Android's per-app language settings, and keeps "current default, not an owner approval" for SDK 57 and API 24.
  - Link `docs/setup.md` from `TECHSTACK.md` and the `README.md` document map.
  - Update `.dev/project.md`: line 7 (no application code), Tech Stack, Testing and Build Commands.
  - Replace "There is no build command yet" in `docs/delivery.md:27` with a pointer to `docs/setup.md`.
  - In `.orpus/protocol/process-contract.md`, change only the Gates section. Add the install (`npm ci`), typecheck, test, Android build and APK verify commands, and replace the "no application code yet" sentence.
  - Add two rows to the `docs/context.md` decision log. The first is an owner decision dated 2026-12-30: a device in neither Vietnamese nor English uses English (launcher Tallybook). The second is a separate builder choice for this slice, not an owner decision: a plain debug build without expo-dev-client instead of the recommended development build, because a development build opens its launcher rather than the Ledger.
  - The dependency table lists every name under `dependencies` and `devDependencies` of `package.json`. `docs/setup.md` also keeps the [Français (France), Tiếng Việt] launcher result from task 4.1.
  - Check: the relative links resolve, and every dependency version in the table equals `package-lock.json`. `grep -n "no application code" .orpus/protocol/process-contract.md` prints nothing, and `git diff` of `.orpus/` touches only `protocol/process-contract.md`.
- [x] 5.2 On Pixel_API_36, follow `docs/setup.md` from a fresh clone. Set the device language list to exactly [Tiếng Việt]: the launcher shows Sổ Kỳ and the app shows the Vietnamese empty Ledger. With [English (United States)]: Tallybook and the English screen. With [Français (France)]: Tallybook and the English screen. With [Français (France), Tiếng Việt]: the launcher and the screen use the same language. With the app open on [English (United States)], change the list to [Tiếng Việt] and return to the app: the screen is Vietnamese without a relaunch. Record the device, image, lists, time and observations in the PR body. Check: by hand, emulator only
- [x] 5.3 Run every gate of `.orpus/protocol/process-contract.md` on the head: `node .github/pr-naming/standard.cjs test`, `node .github/pr-naming/standard.cjs check --branch feat/bootstrap-android-app --title 'feat(app): open an empty Ledger on Android'`, the same check with `--title` set to each commit subject, `shasum -a 256 prototype/lam-dem.html` equal to the README digest, `git diff --quiet origin/main -- prototype/`, the dev-workflow `dev-spec.js validate`, and `npm ci`, `npm run typecheck`, `npm test`, `npm run android:prebuild`, `npm run android:build` and `npm run android:verify`. Also check that the staged file list has no personal paths, emails or session IDs. Check: each command's output is recorded for `[PR ready]`, and a gate that cannot run is reported as not run
- [x] 5.4 Commit with `type(scope): summary` subjects, push the branch, and open the PR titled `feat(app): open an empty Ledger on Android` with the body from `.orpus/templates/pr-body.md`. The body has no personal paths, emails or session IDs and notes that the PR is owner-review. Send `[PR ready]` per the handoff protocol with each gate command and its result on the pushed head. Check: `orpus check <pr>`

---

## Notes

- TDD: in every task of phases 2 and 3, the tests are written and run red before the code.
- Task 0.1 happens after the lead approves the proposal and before any code.
- Phase 1 has no behavior to test. It is checked by the commands named in each task.
- Only `npm` is used. `package-lock.json` is the one lockfile, and no `yarn.lock` or `pnpm-lock.yaml` may appear.
- The English fallback was settled by the owner on 2026-12-30. The English copy itself is still a draft.
- Apply base: 896e48578007f282c0229e096c34728599a52505
- Mode: tdd
- Review: external
- Test command: npm test
- Companion skills: loaded none; not installed react-native-skills
- Divergence: the English copy is marked as a draft in `docs/setup.md`, not with a comment in `strings.ts`, because the comment rule allows no such comment.
- Probe 2.1: `src/app/i18n/language.ts:5`: FALLBACK_LANGUAGE 'en' -> 'vi' -> `uses English for any other device language` fails

### Reconciliation: Phase 1 (2026-12-30)
**Planned tasks**: 2
**Completed**: 2
**Discovered tasks**: None
**Risks identified**: `npx expo-doctor` fails locally on one check, Xcode 26.3 against the required 26.4 for SDK 57. It is iOS-only and outside this slice; the other 20 checks pass.
**Plan adjustments**: `npx expo install … -- --save-dev` put jest, jest-expo and @types/jest under dependencies; they were moved to devDependencies by hand. `npx tsc --showConfig` errors with TS18003 until the first TypeScript file exists (task 2.1).
- Probe 2.2: `src/app/i18n/strings.ts:17`: 'Spent' -> 'Spend' -> `holds the empty Ledger copy for each language` fails
- Divergence: `Strings` has the keys `appName`, `spent` and `emptyHistory`. The month label comes from `formatMonth` (task 2.3), so the planned `monthLabel` key is not needed. Deleting a vi key fails `npm run typecheck` with TS2741 at `src/app/i18n/strings.ts:10` (checked by hand).
- Probe 2.3: `src/app/i18n/formatMonth.ts:28`: dropped the comma after the Vietnamese month -> `formats December 2026 in each language` fails
- Probe 2.4: `locales/vi.json:3`: app_name 'Sổ Kỳ' -> 'So Ky' -> `uses the settled application ID and names the launcher per language` fails
- Note 2.4: the test "turns OS backup off and configures expo-localization for en and vi" passed at RED, because task 1.1 had already set `allowBackup: false` and the plugin, as the plan orders. The other test of the task was RED. A probe on `app.json` `allowBackup` is covered by that test's assertion.
- Divergence: `@types/node` ~24.19.5 was added as a devDependency, and `node` was added to the tsconfig `types`, because `appConfig.test.ts` reads `app.json` with `node:fs`.
- Probe 3.1: `src/features/ledger/LedgerScreen.tsx:53`: rendered `strings.spent` in place of `strings.emptyHistory` -> `shows the Vietnamese empty Ledger` fails
- Note 3.1: after RED, the test "hides the decorative mark from accessibility" changed. Testing Library 14 leaves out elements hidden from accessibility by default, so the RED query could not find the mark. The test now asserts the default query does not find it, then looks it up with `includeHiddenElements: true`. It checks the same scenario as before.
- Probe 3.2: `src/app/App.tsx:13`: resolved only the first device language -> `shows the Vietnamese Ledger for the device list [fr-FR, vi-VN]` fails
- Note 3.2: an extra test file, `src/platform/clock.test.ts`, checks that `currentLocalMonth` reads local time at both ends of a month (design Errors: month boundary).

### Reconciliation: Phase 2 (2026-12-30)
**Planned tasks**: 4
**Completed**: 4
**Discovered tasks**: None
**Risks identified**: None
**Plan adjustments**: `@types/node` added (see Divergence)

### Reconciliation: Phase 3 (2026-12-30)
**Planned tasks**: 2
**Completed**: 2
**Discovered tasks**: None
**Risks identified**: prebuild warns that `userInterfaceStyle` needs expo-system-ui on Android. The screen sets its own colors and a dark status bar, so the warning has no visible effect here.
**Plan adjustments**: None
- Note 4.1: on Pixel_API_36 (Android 16, API 36) with the device list [fr-FR, vi-VN], the launcher shows Sổ Kỳ and the app shows the Vietnamese empty Ledger. That matches `resolveLanguage`, so neither the resolver nor its test changed. The result is in `docs/setup.md`.
- Note 4.1: `npm run android:verify` prints `verified com.kobiqx.tallybook` on the local debug build. `EXPECT_PACKAGE=com.example.wrong`, `EXPECT_MIN_SDK=23` and `EXPECT_LABEL_VI=Wrong` each exit 1 and name the field. The contract's prebuild-native-config command prints `native-config-ok`, and `res/xml/locales_config.xml` lists en and vi. The first local Gradle build took about 8.6 minutes.
- Probe: 4.1 has no `· Test:` path; the APK script is checked by the three planted overrides above.
- Note 4.2: `gradle/actions/setup-gradle` v6.5.0 was checked again when the workflow was written: it is still `e8fca55a592a1b6a1217db26eec54c8faaf5aceb`. In a scratch copy of the sources, `npx jest --ci` exits 0, then 1 with a planted wrong Vietnamese label. `npx tsc --noEmit` exits 0, then 2 with a planted type error. The workflow has no `continue-on-error`, `|| true`, secrets or `pull_request_target`. The job times are measured on the PR.

### Reconciliation: Phase 4 (2026-12-30)
**Planned tasks**: 2
**Completed**: 2
**Discovered tasks**: None
**Risks identified**: the CI Android job has not run yet; its time and its build-tools 36.0.0 lookup on ubuntu-latest are first seen on the PR. On the emulator, the Pixel launcher kept the label of the previous language until the launcher restarted; the label is read after a launcher restart.
**Plan adjustments**: None. The `# v6.5.0` comment beside the pinned SHA is kept under the external-constraint exception of the comment rule, because the SHA does not show its release.
- Note 5.1: relative links resolve (checked by a script over every Markdown file), every dependency row in `docs/setup.md` equals `package-lock.json`, `grep -n "no application code" .orpus/protocol/process-contract.md` prints nothing, and `git diff --name-only -- .orpus/` lists only `protocol/process-contract.md`. The README tagline and the Architecture paragraph of `.dev/project.md` were also updated, because both still said the repository had no code.
- Note 5.2: Pixel_API_36, android-36 Google Play arm64-v8a image, Android Emulator 37.3.10.0, debug APK from this branch with Metro (`CI=1 npx expo start`) and `adb reverse tcp:8081 tcp:8081`, 2026-12-30 between 10:30 and 10:55 local time. Each list was confirmed with `adb shell settings get system system_locales`, and each launcher label was read after a launcher restart. [vi-VN]: Sổ Kỳ; "Tháng 12, 2026", "Đã chi", "0 ₫", "Không có giao dịch.". [en-US]: Tallybook; "December 2026", "Spent", "0 ₫", "No transactions.". [fr-FR]: Tallybook; the English screen. [fr-FR, vi-VN]: Sổ Kỳ; the Vietnamese screen. Live switch: with the app open on [en-US] (pid 12725), the list was changed to [vi-VN] and the app was reopened from Recents; it showed the Vietnamese screen with the same pid and no relaunch. `adb shell dumpsys package com.kobiqx.tallybook` shows `minSdk=24 targetSdk=36`.
- Note 5.2: deviations from the task text. The checks ran in this worktree after `npm ci`, not in a fresh clone. On [fr-FR], the Pixel launcher first still showed Sổ Kỳ from the previous list, and showed Tallybook after a launcher restart; `docs/setup.md` now says to restart the launcher before reading the label. The debug screen shows a LogBox badge, "Open debugger to view warnings"; logcat shows it is the Expo dev client's "Cannot connect to Expo CLI" warning, because Metro ran in CI mode without the reload socket. It is not an app warning. The device was set back to [en-US], and Metro and the emulator were stopped afterwards.
- Note 5.3: gates on 43f60ac with Node 24.24.0, origin/main at 896e48578007: `node .github/pr-naming/standard.cjs test` passed; the branch and title check passed; the check passed for each of the 14 commit subjects; `shasum -a 256 prototype/lam-dem.html` gave 16b5e7742ff9433f4f28b6e631a9521f54e75a0881b482b4cdef2ad2c8310f54, equal to README; `git diff --quiet origin/main -- prototype/` exited 0; `dev-spec.js validate` checked 2 specs, 0 failed; `npm ci` exited 0 with `package-lock.json` unchanged; `npm run typecheck` exited 0; `npm test` passed 27 of 27 tests in 7 suites; `npm run android:prebuild` exited 0; `npm run android:build` exited 0 (BUILD SUCCESSFUL in 7m 32s); `npm run android:verify` printed `verified com.kobiqx.tallybook`; the three planted overrides each exited 1 and named package, minSdkVersion and application-label-vi. A scan of the branch diff and the commit messages found no personal path, email or session ID.
- Note 5.3: two hook denials, reported and not worked around. The Orpus hook read a `sed` expression in a read-only command as a write to `.claude`; the command was rerun without it. The dev-workflow verification hook blocked an `rsync` scratch copy because it would copy `.dev/config.yaml`; the scratch copy for task 4.2 was made with `cp` of the source files only.
- Note 5.4: ticked with the commits done and before the push. The coordinator orders the archive before the PR, and the archive moves this file. The push, the PR titled `feat(app): open an empty Ledger on Android`, CI, `[PR ready]` and `orpus check` follow the archive commit, and their results are reported in the PR and the handoff.

### Reconciliation: Phase 5 (2026-12-30)
**Planned tasks**: 4
**Completed**: 4
**Discovered tasks**: None
**Risks identified**: the CI jobs and their times are first seen on the PR. The emulator check ran in this worktree, not in a fresh clone.
**Plan adjustments**: None
- Reviews: SKIPPED (Review: external in tasks.md)
- Verified: Complete 0255147 `npm test`
