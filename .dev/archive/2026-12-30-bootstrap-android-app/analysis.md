# Codebase Analysis: bootstrap-android-app

Generated: 2026-12-30
Scope: Create the first runnable Android app. An Expo project builds a debug app that installs and opens an empty Ledger screen in Vietnamese or English by device language. The change adds unit tests, a GitHub Actions CI workflow and setup and build docs. Storage, entries, navigation and iOS are out.

## Code Facts

### Repository state
- [Direct] The repository has no application code, package manifest, lockfile, build command or test command. — `.dev/project.md:7`
- [Direct] No `package.json`, `app.json`, `*.ts` or `*.tsx` file is tracked. — ran: `git ls-files`
- [Direct] `.dev/specs/` and `.dev/changes/` are empty, so no existing spec constrains this change. — ran: `ls .dev/specs .dev/changes`
- [Direct] The only workflow is `.github/workflows/pr-naming.yml`. It runs on `ubuntu-latest` with `actions/checkout@v4` and `actions/setup-node@v4`, and it uses `permissions: contents: read`. — `.github/workflows/pr-naming.yml:7-27`
- [Direct] `.gitignore` lists only `.team/`, `.claude/settings.local.json` and `.orpus/reports/`. — `.gitignore:1-3`
- [Direct] The approved prototype digest is `16b5e774…0f54`. The local file matches it. — `README.md:22`, ran: `shasum -a 256 prototype/lam-dem.html`

### Settled product rules and defaults
- [Direct] The owner settled the Android application ID com.kobiqx.tallybook. — `docs/context.md:20`, `TECHSTACK.md:10`
- [Direct] The launcher shows Sổ Kỳ in Vietnamese and Tallybook in English. — `docs/prd.md:12`; QA checks this name switch at candidate review, `docs/delivery.md:35`
- [Direct] Expo SDK 57 with minimum Android API 24 is the current default. It is not an owner approval. — `TECHSTACK.md:9`, `docs/context.md:17`
- [Direct] Builders must record Node, the package manager, the JDK, the Android SDK and the exact dependency versions. They must also commit one lockfile, install native packages with `npx expo install` and run `npx expo-doctor`. — `TECHSTACK.md:24`
- [Direct] The recommended builder default is Expo development builds. — `TECHSTACK.md:18`
- [Direct] Deviations from recommended tooling go in the decision log. — `AGENTS.md:9`. The decision log is `docs/context.md`, and that file is owner-review in the gate. — `.orpus/config.toml:24`
- [Direct] No doc names a fallback language for a device that is in neither Vietnamese nor English. — searched: grep `fallback|default language|other language` in `*.md docs/`. The owner decided English on 2026-12-30 (coordinator message), and this change logs it in `docs/context.md`
- [Direct] The owner settled "no backup". — `docs/context.md:19`. Expo prebuild sets `android:allowBackup` to true unless the config says otherwise. — `@expo/config-plugins` `AllowBackup.js:26` (from the independent critique)

### Screen and design
- [Direct] AC-01 starts with "On clean launch show empty Ledger for the local month". — `docs/spec.md:9`
- [Direct] The Ledger hierarchy is: month and search, then Đã chi / Spent or Đã thu / Income, then the amount, the remaining amount, the ring, the chart and dated rows. — `DESIGN.md:21`
- [Direct] The prototype top row shows the folded mark and "Tháng 5, 2027". The hero shows the Đã chi / Đã thu toggle and the amount with a smaller ₫ unit. History with no rows shows "Không có giao dịch.". — `prototype/lam-dem.html:136`, `prototype/lam-dem.html:144`, `prototype/lam-dem.html:159`
- [Direct] Colors: the canvas is white, the main text is #162235, the secondary text is #526176 and the summary is #10213D with white amounts and #D2DEEF labels. The headline is 26–34 px and the side padding is 18 px. — `DESIGN.md:9-15`
- [Direct] DESIGN asks for an add action when the Ledger is empty. — `DESIGN.md:29`
- [Direct] Draft English copy exists only for the labels in the screen map, such as Spent and Income. No English text exists for the empty-history message. — `DESIGN.md:21`, searched: grep `No transactions|empty` in `DESIGN.md docs/`

### Architecture
- [Direct] `app` wires locale and the clock. `features/*` own the screens. `shared/rules` is pure. `platform` holds device adapters such as the clock. — `ARCHITECTURE.md:7-11`
- [Direct] Platform-specific code stays in adapters. — `TECHSTACK.md:26`, `AGENTS.md:9`

### Expo SDK 57 (external, checked on 2026-12-30)
- [Direct] npm dist-tag `sdk-57` is expo 57.0.34. `latest` is 58.1.5. — ran: `npm view expo dist-tags`
- [Direct] expo 57.0.34 bundles react-native 0.86.3, react 19.2.3, expo-localization ~57.0.2, expo-status-bar ~57.0.1, jest-expo ~57.0.6 and react-native-safe-area-context ~5.7.0. — ran: `npm pack expo@57.0.34`, `package/bundledNativeModules.json`
- [Direct] The SDK 57 TypeScript template pins typescript ~6.0.3 and @types/react ~19.2.2. Its tsconfig extends `expo/tsconfig.base` with `strict: true`. — ran: `npm pack expo-template-blank-typescript@57.0.36`
- [Direct] SDK 57 needs Node 22.13.x or later. It uses compileSdk 36 and targetSdk 36 and supports Android 7 and later. — https://docs.expo.dev/versions/v57.0.0/ (v57.0.0 table)
- [Supported] The default minSdk is 24. react-native 0.86.3 `gradle/libs.versions.toml` sets minSdk 24, targetSdk 36, compileSdk 36, buildTools 36.0.0, ndkVersion 27.1.12297006 and agp 8.12.0. The Expo root project plugin reads that catalog. The app config does not set minSdk. — ran: `npm pack react-native@0.86.3`, `gradle/libs.versions.toml:3-9`; `expo-modules-autolinking@57.0.18 ExpoRootProjectPlugin.kt:53`
- [Direct] build-tools 36.0.0 `aapt2 dump badging` prints `minSdkVersion:'24'` and no `sdkVersion:` line. For a `res/values-b+vi` string it prints `application-label-vi:'Sổ Kỳ'`. — ran: aapt2 2.20-13193326 `compile`, `link` and `dump badging` on a probe APK built in a temp directory
- [Direct] `@expo/config-plugins` 57.0.13 writes the locale strings to `values-b+<lang>/strings.xml`, not `values-<lang>`. — `build/android/Locales.js:66`
- [Direct] With `supportedLocales`, the expo-localization 57.0.2 config plugin writes `res/xml/locales_config.xml`, sets `android:localeConfig` and appends `resourceConfigurations` for those locales to `defaultConfig`. With `allowDynamicLocaleChangesAndroid`, which defaults to true, it adds `locale|layoutDirection` to the main activity's `configChanges`. — `plugin/build/withExpoLocalization.js:52-60,66-100,126-129`
- [Direct] test-renderer 1.3.4 depends on react-reconciler ~0.34.0, which has the peer react ^19.3.0. test-renderer 1.2.0 depends on react-reconciler ~0.33.0, which has the peer react ^19.2.0. — ran: `npm view test-renderer@1.3.4 dependencies`, `npm view test-renderer@1.2 dependencies`, `npm view react-reconciler@0.34 peerDependencies`, `npm view react-reconciler@0.33 peerDependencies`
- [Direct] react-native 0.86.3 needs Node `^20.19.4 || ^22.13.0 || ^24.3.0 || >= 25.0.0`. — ran: `npm view react-native@0.86.3 engines`
- [Direct] The gradle/actions v6.5.0 release commit is `e8fca55a592a1b6a1217db26eec54c8faaf5aceb`. — ran: `gh api repos/gradle/actions/commits/v6.5.0`
- [Direct] `.orpus/protocol/process-contract.md:13` says that the change that adds the app adds the build and test gate commands there and in `.dev/project.md`. Its line 3 calls the file owner-review. — `.orpus/protocol/process-contract.md:3,13`
- [Direct] The Orpus gate mode is advisory. — `.orpus/config.toml:4`
- [Direct] `docs/delivery.md:27` says "There is no build command yet". — `docs/delivery.md:27`
- [Direct] The SDK 57 native template uses Gradle 9.3.1. It signs both the debug and release variants with the debug keystore. — ran: `npm pack expo-template-bare-minimum@57.0.36`, `android/gradle/wrapper/gradle-wrapper.properties`, `android/app/build.gradle:110-115`
- [Direct] The app config key `locales` maps a language to a JSON file. Its `android.app_name` sets the launcher name for that device language. — https://docs.expo.dev/guides/localization/ (Translating app metadata, unversioned page)
- [Direct] `useLocales()` rerenders when OS settings change. On Android the app does not restart when the language changes. — https://docs.expo.dev/versions/v57.0.0/sdk/localization/
- [Direct] The unit-test setup is `npx expo install jest-expo jest @types/jest --dev` with preset `jest-expo` and `@testing-library/react-native`. react-test-renderer is deprecated for React 19. jest-expo needs Jest 30 only from SDK 58. — https://docs.expo.dev/develop/unit-testing/
- [Direct] jest-expo 57.0.6 has the peer `@react-native/jest-preset ^0.86.3`. The latest @testing-library/react-native is 14.2.0, with the peers jest >=29 and test-renderer ^1.0.0. — ran: `npm view jest-expo@57.0.6 peerDependencies`, `npm view @testing-library/react-native peerDependencies`
- [Direct] Expo names JDK 17 for local Android builds. — https://docs.expo.dev/get-started/set-up-your-environment/
- [Direct] In SDK 57, `expo prebuild` clears and regenerates the android and ios directories by default. — https://expo.dev/changelog/sdk-57

### Local toolchain (this machine)
- [Direct] Node v26.13.0, npm 11.20.0, pnpm 12.18.0, yarn 1.22.22, Zulu OpenJDK 17.0.21.1 and mise are installed. — ran: `node -v; npm -v; pnpm -v; yarn -v; java -version`
- [Direct] The Android SDK has platforms 35 and 36, build-tools 34.0.0, 35.0.0 and 36.0.0 (with aapt2 and apkanalyzer), NDK 27.1.12297006 and the AVD Pixel_API_36. That AVD uses an android-36 google_apis_playstore arm64-v8a image. — ran: `ls $ANDROID_HOME/...`, `~/.android/avd/Pixel_API_36.avd/config.ini`
- [Inferred] A Play Store system image does not allow `adb root`, so a locale change through a system property is not available there. The test steps therefore change the language in Settings or with a non-root command found in stage 2. — given the `google_apis_playstore` tag and the standard Play image restriction

## Execution Flow

The app has no existing flow. The planned flow:

1. **Entry**: `index.ts`: `registerRootComponent(App)`
2. **Step**: `src/app/App.tsx:App`: reads the device locales through `src/platform/locale.ts` and the date through `src/platform/clock.ts`. It resolves the language with `src/app/i18n/language.ts:resolveLanguage` and chooses the strings from `src/app/i18n/strings.ts`.
3. **Step**: `src/features/ledger/LedgerScreen.tsx`: renders the empty Ledger with the strings and the month label from `src/app/i18n/formatMonth.ts`.
4. **Launcher**: Android resolves the launcher name from the `values/` and `values-b+vi/` string resources. `expo prebuild` generates them from `app.json` `name` and `locales`. Android picks one locale from those packaged in the APK, so the expo-localization plugin's `supportedLocales` limits them to en and vi.

## Affected Files

| File | Why |
|------|-----|
| `package.json`, `package-lock.json`, `.nvmrc` | Project manifest, the one lockfile, pinned Node |
| `app.json`, `locales/vi.json`, `assets/*` | App config: id, names, launcher name per language |
| `index.ts`, `tsconfig.json` | Entry and strict TypeScript |
| `src/app/*`, `src/features/ledger/*`, `src/platform/*` | App code and tests |
| `scripts/verify-apk.sh` | Checks the built APK identity |
| `.github/workflows/ci.yml` | CI jobs |
| `.gitignore` | Ignore node_modules, generated android and ios, .expo |
| `docs/setup.md`, `TECHSTACK.md`, `README.md`, `.dev/project.md` | Setup and build docs, pinned versions, document map |
| `docs/context.md`, `docs/delivery.md`, `.orpus/protocol/process-contract.md` | Owner-review: decision-log rows, build pointer, gate commands |

## Conventions to Follow
- Engineering prose in English; both product locales reviewed together — `AGENTS.md:3`
- Device APIs behind adapters, money rules pure — `AGENTS.md:9`
- Feature-first layout `app`, `features/*`, `shared/rules`, `data`, `platform` — `ARCHITECTURE.md:5-11`
- Branch and title `type(scope): summary`, checked with `node .github/pr-naming/standard.cjs check` — `.dev/project.md` Git section; ran: check passed for `feat/bootstrap-android-app` and `feat(app): open an empty Ledger on Android`
- Fictional records only, no personal paths or secrets — `AGENTS.md:3`

## Tests Covering the Flow
- None. The repository has no test suite. — `.dev/project.md:33`
