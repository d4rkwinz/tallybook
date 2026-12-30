# Proposal: Bootstrap the Android app with an empty Ledger

**Status**: approved

## Summary

Create the first runnable Tallybook app on Expo SDK 57. It builds a debug APK from one committed lockfile, installs on Android with the application ID com.kobiqx.tallybook and min SDK 24, and opens an empty Ledger in Vietnamese or English by device language, with English for any other language. Unit tests and a two-job GitHub Actions workflow back it.

## Motivation

The repository holds documents and an approved HTML prototype only. It has no application code, package manifest, lockfile, build or test command (`.dev/project.md:7`). Before M1 can build Ledger → Add → Save (`docs/delivery.md:16`), the toolchain, native identity, localization, tests and CI must work on the smallest real build. The owner has settled the application ID (`docs/context.md:20`), the launcher name per language (`docs/prd.md:12`) and, on 2026-12-30, English as the fallback language. Expo SDK 57 with minimum Android API 24 is the current default, not an owner approval (`TECHSTACK.md:9`).

## Requirements

### Problem Statement
No build exists, so nobody can install, test or check the app on Android.

### Target Users
The builders of M1 and later milestones, the tester and reviewer who verify each PR, and the owner, who sees the first installable app.

### User Stories
1. As a builder, I want a clean checkout to install from one lockfile and build an Android debug app with documented commands, so that every later change starts from a reproducible base.
2. As the owner, I want the app to install and open on the AVD Pixel_API_36 with ID com.kobiqx.tallybook and min SDK 24 and show the empty Ledger, so that I can see the pipeline work end to end.
3. As a Vietnamese or English speaker, I want the launcher name and all visible text in my device language, so that the app reads naturally from the first launch.
4. As a reviewer, I want strict TypeScript, type checking and Jest to run on every PR and turn the job red on failure, so that a failure is visible on the PR head. The Orpus gate is advisory (`.orpus/config.toml:4`). The contract's `ci-check` criteria are what tie these jobs to the merge, and this change does not alter repository settings.
5. As a maintainer, I want the exact Node, npm, JDK, Android SDK and dependency versions recorded, so that a build can be reproduced later.

### Success Criteria
- [ ] On a fresh clone, `npm ci` and the commands in `docs/setup.md` produce a debug APK. The CI job `android-debug-build` does the same on a GitHub-hosted runner.
- [ ] build-tools 36.0.0 `aapt2 dump badging` on the APK prints `package: name='com.kobiqx.tallybook'` and the line `minSdkVersion:'24'`, and `scripts/verify-apk.sh` fails on a wrong expected value. On Pixel_API_36 the app installs and opens on the empty Ledger: month, Spent with 0 ₫ and the empty-history message.
- [ ] With the device language list [Tiếng Việt], the launcher shows Sổ Kỳ and all visible text is Vietnamese. With [English], it shows Tallybook and all text is English. With [Français], it shows Tallybook and English text. With [Français, Tiếng Việt], the launcher and the screen use the same language. A language change while the app is open shows without a relaunch.
- [ ] `npx tsc --showConfig` shows `"strict": true`. `npm run typecheck` and `npm test` pass locally and in the CI job `typecheck-and-test` on every PR. A failing test or a type error turns that job red.
- [ ] `docs/setup.md` records the exact Node, npm, JDK, Android SDK platform, build-tools, NDK, Gradle and direct dependency versions, matching `.nvmrc` and `package-lock.json`. `.orpus/protocol/process-contract.md` and `.dev/project.md` list the new gate commands.
- [ ] `prototype/lam-dem.html` still hashes to `16b5e7742ff9433f4f28b6e631a9521f54e75a0881b482b4cdef2ad2c8310f54`, and nothing under `prototype/` changed.

### Constraints
- The application ID is com.kobiqx.tallybook (settled by owner) — `docs/context.md:20`
- The launcher name is Sổ Kỳ in Vietnamese and Tallybook in English (settled) — `docs/prd.md:12`
- Any other device language uses English (launcher Tallybook, English text). Settled by the owner on 2026-12-30 and logged in `docs/context.md` as an owner decision
- Expo SDK 57 and min API 24 are the current default, not an owner approval. The docs keep that wording — `TECHSTACK.md:9`. The min SDK is the SDK 57 default; the build check fails if it is not 24
- No backup (settled by owner) — `docs/context.md:19`, so `android.allowBackup` is false
- One committed lockfile; native packages installed with `npx expo install`; `npx expo-doctor` run — `TECHSTACK.md:24`
- Device APIs stay behind adapters in `platform` — `ARCHITECTURE.md:11`, `AGENTS.md:9`
- Deviations from recommended tooling go in the decision log — `AGENTS.md:9`. The plain debug build is logged as a builder choice for this slice, not an owner decision (delegated to the lead)
- `prototype/` stays byte for byte — `AGENTS.md:5`
- The PR is owner-review. It edits `docs/context.md` and `docs/delivery.md` (`.orpus/config.toml:24`) and `.orpus/protocol/process-contract.md`, which its own line 3 calls owner-review. The contract is proposed with `--owner-review`
- GitHub-hosted runners only; the workflow is read-only with no secrets. The repository is public, so no personal paths, emails, session IDs or secrets (brief)
- One change, one branch (`feat/bootstrap-android-app`), one contract, one PR. The title `feat(app): open an empty Ledger on Android` passes the naming check — ran: `node .github/pr-naming/standard.cjs check`
- Lead decisions (delegated): Node is the newest 24 LTS patch; npm with `package-lock.json`; the Android build runs on every PR; version 0.1.0 and versionCode 1 as a proposal; template icons unchanged; English copy shipped as a marked draft; no add action, deferred to M1

### Open Questions
- None blocking. All nine earlier questions are closed: 1 by the owner (English fallback, 2026-12-30), 2 by the decision-log rule (`AGENTS.md:9`), and 3 to 9 by the lead (see Constraints).
- Owner follow-up, not blocking this PR: approve the English copy ("No transactions.", "December 2026") before release (`docs/context.md:25`).

## Scope

### In Scope

- Expo SDK 57 project (TypeScript strict, npm, `package-lock.json`, `.nvmrc`), with `android/` generated by prebuild and gitignored
- App config: com.kobiqx.tallybook, `allowBackup: false`, launcher name per language through `locales` (`res/values-b+vi`), and the expo-localization plugin with Android `supportedLocales` en and vi
- Empty Ledger screen in Lam Đêm colors: mark and local month, Spent and 0 ₫, empty-history message
- Localization: resolver with the English fallback, typed string tables, month label, platform adapters for locale and clock
- Unit and component tests with jest-expo, @testing-library/react-native and test-renderer ~1.2.0
- `scripts/verify-apk.sh` with `EXPECT_*` overrides, and the CI workflow `.github/workflows/ci.yml` (`typecheck-and-test`, `android-debug-build`)
- `docs/setup.md` and the version record; links from `TECHSTACK.md` and `README.md`; updates to `.dev/project.md` and `docs/delivery.md:27`; two decision-log rows in `docs/context.md`; the Gates section of `.orpus/protocol/process-contract.md`

### Out of Scope

- Storage, SQLite and migrations; adding or editing entries, including the empty-state add action (`DESIGN.md:29`, deferred to M1); categories, limits, plans; search; navigation to other screens; the bottom tab bar
- iOS, store release, signing keys and release builds, EAS
- A standalone (embedded bundle) candidate and offline verification (`TECHSTACK.md:18`)
- A brand launcher icon (the template icons stay unchanged)
- Repository settings such as required status checks or branch protection
- Anything under `prototype/`; `.claude/`, `.github/pr-naming/`, `.dev/config.yaml`; everything under `.orpus/` except the Gates section of `.orpus/protocol/process-contract.md`
- TalkBack, 200% text and physical-device accessibility checks (`docs/delivery.md:35`)

## Affected Areas

| Area | Impact |
|------|--------|
| Repository root (`package.json`, `package-lock.json`, `.nvmrc`, `app.json`, `tsconfig.json`, `index.ts`, `locales/`, `assets/`, `.gitignore`) | New Expo project |
| `src/app`, `src/features/ledger`, `src/platform` | New app code and tests |
| `scripts/verify-apk.sh` | New APK identity check |
| `.github/workflows/ci.yml` | New CI workflow (`pr-naming.yml` is untouched) |
| `docs/setup.md`, `TECHSTACK.md`, `README.md`, `.dev/project.md` | Setup docs, version record, stale statements |
| `docs/context.md`, `docs/delivery.md`, `.orpus/protocol/process-contract.md` | Owner-review edits: decision log, build pointer, gate commands |

## Dependencies

- The local toolchain is present: JDK 17, Android SDK 36, build-tools 36.0.0 with aapt2, and the AVD Pixel_API_36 (ran: local checks)
- Network access to npm and Maven during the build
- The lead approves the proposal, then the tester ACKs the contract before any code. The owner merges, or a grant given with `--owner-review` covers the merge

## Risks

| Risk | Mitigation |
|------|------------|
| For [fr, vi], Android may still not pick Vietnamese for the launcher name | First check of task 4.1, then align the resolver with Android. The AVD criterion requires only that the launcher and the screen agree |
| The plugin's `resourceConfigurations` may be deprecated or rejected by the AGP in use | Task 4.1 inspects the generated `build.gradle` and the APK labels, and reports before working around it |
| Build time is unmeasured. This PR gets no Gradle cache, because `setup-gradle` writes it only from the default branch. NDK 27.1.12297006 is downloaded on the runner, and the template builds four CPU architectures | `timeout-minutes: 60`; record the measured wall time in the PR body |
| The Play Store AVD image has no `adb root` | The language is switched in Settings with an exact list per step |
| A debug APK needs Metro; opening it alone shows an error screen | The documented run uses `npm run android` (`expo run:android`), which starts Metro |
| Edge-to-edge on API 36 hides content under the system bars | `SafeAreaView` from react-native-safe-area-context |
| A per-app language (from the plugin's `localeConfig`) changes the screen but not the launcher label | Recorded in `docs/setup.md` as expected Android behavior; not a check in this slice |

## Decision Rationale (WHY)

### Why Expo CNG with a plain debug build, a locale-filtering plugin, own string tables and an APK check in CI?

**Context:** No code exists. The pipeline must be proven on the smallest build without building what M1 needs later.
**Decision:**
- Use the SDK 57 blank TypeScript template with `android/` generated by prebuild.
- Add the expo-localization plugin with Android `supportedLocales` en and vi. It limits the packaged locales so Android and the resolver agree, and it lets the screen follow a live language change.
- Handle the two languages with a pure resolver and typed tables, with English as the fallback.
- Check the APK identity with build-tools 36.0.0 aapt2 in CI, through a script whose failure path is tested. Check by hand on the emulator only what needs a screen.

**Alternatives:**
- Committing `android/`, which doubles the sources of truth.
- expo-dev-client, which opens its launcher rather than the Ledger.
- Resolving only the first device language without the plugin. [fr, vi] would still disagree, and the activity would be recreated on every language change.
- i18next, which adds dependencies with no current need.
- Expo Router, with only one screen.
- CI with typecheck and tests only, which leaves the build and the identity unproven on a clean runner.

**Trade-offs:** The Android CI job is slow until the main-branch cache exists. The plain debug build is a logged deviation. The PR is owner-review. The English copy is a draft until approved.
