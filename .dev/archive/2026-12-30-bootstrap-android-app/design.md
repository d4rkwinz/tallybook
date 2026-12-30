# Design: bootstrap-android-app

## Overview

This is the first application code. It proves the whole pipeline on the smallest real build: a clean checkout runs `npm ci`, a debug APK is built, and the app installs on the AVD Pixel_API_36 and opens an empty Ledger in Vietnamese or English. CI runs the type check, the tests and the APK identity check on every PR. The PR is owner-review because it edits `docs/context.md`, `docs/delivery.md` and `.orpus/protocol/process-contract.md`, and the contract is proposed with `--owner-review`.

## Components

| Component | Boundary (`ARCHITECTURE.md:7-11`) | Responsibility |
|-----------|-----------------------------------|----------------|
| `index.ts` | entry | Registers the root component |
| `src/app/App.tsx` | app | Wires the locale and clock adapters to the resolver and the screen. Applies safe-area insets and the status bar |
| `src/app/i18n/language.ts` | app (pure) | `Language`, `FALLBACK_LANGUAGE = 'en'` (owner decision, 2026-12-30), `resolveLanguage(codes)` |
| `src/app/i18n/strings.ts` | app (pure) | Typed string tables per language, including `appName`. The English copy is a draft |
| `src/app/i18n/formatMonth.ts` | app (pure) | Month label per language from tables, with no `Intl`, so Jest and Hermes agree |
| `src/platform/locale.ts` | platform | The only import of expo-localization: `useDeviceLanguageCodes()` over `useLocales()` |
| `src/platform/clock.ts` | platform | `currentLocalMonth()` from the device's local time |
| `src/features/ledger/LedgerScreen.tsx` | features/ledger | Presentational empty state. It has no hook, storage or controls. The add action is deferred to M1 |
| `app.json` and `locales/vi.json` | config | The application ID, `name` Tallybook (the default resource), the vi `app_name` Sổ Kỳ, `allowBackup: false`, and the expo-localization plugin with Android `supportedLocales` en and vi |
| `scripts/verify-apk.sh` | tooling | Asserts the package, `minSdkVersion` and launcher labels in the built APK with build-tools 36.0.0 aapt2. The expected values can be overridden with `EXPECT_*` variables, so the script's failure path can be tested |
| `.github/workflows/ci.yml` | tooling | Jobs `typecheck-and-test` and `android-debug-build` |
| `docs/setup.md` | docs | Toolchain, versions, commands, device steps, known limitations |

`shared/rules` and `data` stay empty: this slice has no money rule or storage.

## Data flow

1. Android starts the activity. Metro serves the JavaScript, because a React Native debug build has no embedded bundle.
2. `App` calls `useDeviceLanguageCodes()`, which returns the ordered language codes from expo-localization, and `currentLocalMonth()`.
3. `resolveLanguage(codes)` returns the first `vi` or `en` in the list, otherwise English.
4. `LedgerScreen` receives `strings[lang]` and `formatMonth(month, lang)` and renders them.
5. When the OS language changes, the activity is not recreated: the plugin adds `locale` to `configChanges`. `useLocales()` rerenders, and steps 3 and 4 repeat.
6. Separately, the launcher reads `app_name` from `res/values/` (Tallybook) or `res/values-b+vi/` (Sổ Kỳ). `@expo/config-plugins` 57.0.13 `build/android/Locales.js` writes `values-b+<lang>`.
7. Android picks one best locale for the app from the locales packaged in the APK. Without a filter, `androidx.appcompat` brings French and other resources, so for [fr, vi] Android would pick French, find no French `app_name` and show Tallybook, while the resolver shows Vietnamese. The plugin's `supportedLocales` writes `resourceConfigurations` for en and vi, which removes the other locales, so Android should pick Vietnamese for [fr, vi]. Task 4.1 confirms this first on the AVD.

## Key decisions

1. **Continuous Native Generation.** `android/` is generated and gitignored. The app config is the single source of the application ID and names. The minimum SDK 24 is the Expo SDK 57 default, which comes from react-native 0.86.3 `gradle/libs.versions.toml` through `ExpoRootProjectPlugin.kt:53`. The APK check guards it. *Alternative:* commit `android/`. Not chosen, because it doubles the sources of truth.
2. **Plain debug build, no expo-dev-client.** This is a builder choice for this slice, logged in `docs/context.md` as such (not an owner decision). A development build opens its own launcher when no server is known, so it would not show the Ledger first. It deviates from the recommended development builds (`TECHSTACK.md:18`).
3. **expo-localization config plugin with `supportedLocales.android: ["en", "vi"]`.** It filters the packaged locales, so the launcher name and the screen agree. It also adds `locale` to `configChanges` (live switch without recreating the activity) and writes a `localeConfig`, which lists Tallybook in Android 13+ per-app language settings. A per-app language changes the in-app locale but not the launcher label. `docs/setup.md` records this. *Alternative:* resolve only the first device language and leave Android's choice alone. Not chosen, because [fr, vi] would still disagree.
4. **Own typed string tables, no i18n library.** Two languages and four strings do not need i18next. `Record<Language, Strings>` makes a missing key a compile error.
5. **English fallback** is an owner decision (2026-12-30), logged in `docs/context.md` as its own row. `FALLBACK_LANGUAGE`, `app.json` `name` and `appConfig.test.ts` tie the in-app fallback to Android's default resource.
6. **APK identity checked in CI** with aapt2 badging. A whole line must equal `minSdkVersion:'24'`. The labels are checked as `application-label:'Tallybook'` and `application-label-vi:'Sổ Kỳ'`, and a line must start with `package: name='com.kobiqx.tallybook'`. build-tools 36.0.0 is used explicitly, because runners also carry 37.0.0. Only what needs a screen is checked by hand on the emulator: the visible launcher label, the rendered Ledger, the [fr, vi] result and the live switch.
7. **npm and `package-lock.json`.** Node is pinned to the newest 24 LTS patch. Node 24 entered maintenance on 2026-10-20 and Node 26 is the active LTS, but both satisfy react-native 0.86.3 (`^20.19.4 || ^22.13.0 || ^24.3.0 || >= 25.0.0`), and 24 is a safe pin.
8. **No Expo Router.** There is one screen and no navigation.
9. **`test-renderer@~1.2.0`.** @testing-library/react-native 14.2.0 needs `test-renderer ^1.0.0`. 1.3.x uses react-reconciler 0.34, which needs React ^19.3, while 1.2.0 uses 0.33, which accepts React ^19.2.0 (SDK 57 pins 19.2.3).

## Proof per acceptance line

| Acceptance line | Proof | Runs in |
|-----------------|-------|---------|
| Clean checkout, one lockfile, debug build with documented commands | `ci-android-debug-build`, and the fresh-clone build in `avd-install-and-locales` and `apk-check-can-fail` | CI and local |
| Installs and opens on Pixel_API_36, ID com.kobiqx.tallybook, min SDK 24, empty Ledger | `ci-android-debug-build` (ID, `minSdkVersion`, labels), `apk-check-can-fail` (the check can fail), `avd-install-and-locales` (install, dumpsys minSdk, screen) | CI, local, emulator |
| Vietnamese, English and fallback text plus launcher name | `language-by-device`, `language-fallback-english`, `empty-ledger-in-device-language`, `ci-android-debug-build` (labels), `avd-install-and-locales` (steps 1–5) | CI and emulator |
| Strict TS, typecheck and Jest pass locally and in CI, red on failure | `typescript-strict`, `ci-typecheck-and-test`, `ci-fails-on-test-or-type-error` | CI and local |
| Exact versions recorded | `versions-and-gates-recorded` | local |
| prototype/ byte-identical | `prototype-unchanged` | local |

## Scenario → criterion → task

| Spec scenario | Criterion | Task |
|---------------|-----------|------|
| android-app / Debug APK carries the settled identity | ci-android-debug-build, avd-install-and-locales | 1.1, 4.1, 4.2 |
| android-app / Identity drift fails the check | apk-check-can-fail | 4.1 |
| android-app / Backup off in the config | config-backup-off-and-locales-plugin | 1.1, 2.4 |
| android-app / Vietnamese, English launcher name | avd-install-and-locales | 2.4, 5.2 |
| android-app / Labels present in the APK | ci-android-debug-build | 2.4, 4.1 |
| android-app / Other device language | avd-install-and-locales, language-fallback-english | 2.1, 5.2 |
| android-app / Launcher and screen agree on a mixed list | avd-install-and-locales (step 4), mixed-list-matches-launcher | 2.1, 4.1, 5.2 |
| android-app / Plugin configured | config-backup-off-and-locales-plugin | 1.1, 2.4 |
| android-app / Generated native config | prebuild-native-config | 4.1 |
| android-app / Vietnamese, English empty Ledger | empty-ledger-in-device-language, avd-install-and-locales | 3.1, 3.2, 5.2 |
| android-app / Month follows the local clock | month-follows-local-clock | 2.3, 3.2 |
| android-app / No storage or entry actions | no-storage-or-controls | 3.1, 3.2 |
| android-app / Vietnamese device, English device | language-by-device | 2.1 |
| android-app / Unsupported first language with a supported second one | mixed-list-matches-launcher, avd-install-and-locales (step 4) | 2.1, 4.1 |
| android-app / No supported language or missing language code | language-fallback-english | 2.1 |
| android-app / Language changes while running | ci-typecheck-and-test (App.test.tsx), avd-install-and-locales (step 5) | 3.2, 5.2 |
| android-app / Key parity, Missing key | translation-key-parity, missing-key-fails-typecheck | 2.2 |
| delivery-pipeline / Clean checkout builds, Lockfile out of date | ci-android-debug-build, ci-typecheck-and-test | 1.1, 4.2 |
| delivery-pipeline / Strict mode on, Checks pass locally | typescript-strict, ci-typecheck-and-test | 1.2 |
| delivery-pipeline / Green head, Failing test, Type error, No masking | ci-typecheck-and-test, ci-android-debug-build, ci-fails-on-test-or-type-error | 4.2 |
| delivery-pipeline / Runs on main finish | ci-fails-on-test-or-type-error (reads `ci.yml`) | 4.2 |
| delivery-pipeline / Versions match, CI uses pinned Node, Default wording, Gates listed, Decisions logged | versions-and-gates-recorded, setup-versions-match-lockfile-and-gate-sentence-gone | 4.1, 5.1 |
| delivery-pipeline / Digest unchanged | prototype-unchanged | 5.3 |
