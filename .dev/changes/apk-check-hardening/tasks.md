# Tasks: apk-check-hardening

## Progress: [0/10]

## 1. Tests first

- [ ] 1.1 Create `scripts/verify-apk.hardening.test.ts` with its own fake aapt2 fixture in the build-tools 36.0.0 format (as in `scripts/verify-apk.test.ts`), where a resource may list several `(file)` lines such as `      (v31) (file) res/xml-v31/data_extraction_rules.xml type=XML`. The script path is `process.env.VERIFY_APK_SCRIPT` when set, else `scripts/verify-apk.sh`. Explicit 30 s timeout per test. Write the test "fails when any file of a rule resource is wrong, in every configuration" (a `(v31)` data-extraction file with an include, one without `device-transfer`, and a `(v31)` full-backup file missing a domain; release fixture with shortened paths for one case) · Test: `scripts/verify-apk.hardening.test.ts`
- [ ] 1.2 In the same file, write "passes when every file of a rule resource is right, in two configurations" and "fails when the APK in the debug slot is not debuggable" (debug badging without `application-debuggable`; a release fixture given in the debug slot) · Test: `scripts/verify-apk.hardening.test.ts`
- [ ] 1.3 In the same file, write "fails on each rule fault the earlier tests left out": wrong root element, unexpected `cross-platform-transfer` section, `include` in `full-backup-content`, exclude with `path="db"` instead of `.`, a rule file the fake aapt2 cannot dump (`cannot read`), `dataExtractionRules` pointing to the id of `xml/locales_config` (`-resource`), wrong `application-label`, and a debug-only mismatch with `verified ... (release)` still printed · Test: `scripts/verify-apk.hardening.test.ts`
- [ ] 1.4 Run the new file with one worker against the current script and save the output: 1.1 and the debug-slot case of 1.2 fail; the good-configuration case and 1.3 pass (1.3 covers faults the script already catches) · Test: `npx jest --maxWorkers=1 --verbose scripts/verify-apk.hardening.test.ts`

## 2. Script

- [ ] 2.1 `scripts/verify-apk.sh`: `resource_file` prints every `(file)` line of the resource as `<config>\t<path>` (config is the text inside the leading parentheses, empty for `()`); `check_rule_file` dumps and checks each file, with the label `<resource>` for `()` and `<resource>(<config>)` for a qualified file, so existing mismatch names stay; update the header comment. bash 3.2, here-strings only · Test: `scripts/verify-apk.hardening.test.ts`, `scripts/verify-apk.test.ts`, `scripts/verify-apk.suite.test.ts`
- [ ] 2.2 `scripts/verify-apk.sh`: `check_badging` reports `mismatch debug:debuggable` ("the debug APK is not debuggable") when the debug badging lacks `application-debuggable` · Test: `scripts/verify-apk.hardening.test.ts`
- [ ] 2.3 Run the three verify-apk test files with one worker (all pass), then replay the criterion `new-tests-catch-the-old-script` against commit 8cba3e9's script (prints `old-script-caught`); record both outputs in the PR body · Test: `npx jest --maxWorkers=1 scripts/verify-apk`

## 3. CI

- [ ] 3.1 `.github/workflows/ci.yml`: `actions/setup-java@v4` to `actions/setup-java@v6`, inputs unchanged; the comment above the hash step reads `# No APK goes on GitHub, as an artifact or a release: the owner decided so because the repository is public.` Checked by the criteria `setup-java-current-major` and `publishing-decision-settled` and by the CI run `android-debug-build`

## 4. Documents

- [ ] 4.1 `docs/setup.md`: the `android:verify` bullet adds every file in every configuration (with the qualified mismatch form) and debug must be debuggable; the CI paragraph says `No APK is published on GitHub in any form, neither as an artifact nor as a release: the owner decided so because the repository is public. Testers build the APKs locally.`; Backup and transfer gets: these rules do not stop `adb backup` or `adb shell run-as` from copying the data of the debug APK, also on Android 12 and later, because it is debuggable. `Never keep real data in a debug build.` Do not touch "Storage suite on Android". `docs/context.md`: the row "Pending owner decision" becomes `Owner decision · 2026-12-30 | No APK is published on GitHub in any form, neither as an artifact nor as a release, because the repository is public. CI builds, verifies and prints the SHA-256; testers build locally.`; the row "Implements the settled no-backup rule" adds the debug-build limit with `adb backup` and `Never keep real data in a debug build.` `.dev/project.md`: delete the sentence "Run `/dev-workflow:init` with "Deep" analysis once application code exists to populate this section." Checked by the criteria `publishing-decision-settled`, `debug-build-data-limit-documented`, `docs-describe-the-new-checks`, `scope-guard`, and the relative-link and prototype-digest checks of AGENTS.md
- [ ] 4.2 Merge `origin/main` after fix/storage-guards and feat/record-entry-ledger merge, resolve any conflict by keeping both sides, run `npm run typecheck`, `npm test -- --maxWorkers=1` and every criterion command on the new head. Checked by the gate commands in the PR body

---

## Notes

- Brief items 5 (slow first App test) and 7 (LogBox warning) are measured and left out; item 6 (npm audit) is reported only. See Open Questions in `proposal.md`.
- The v31 and debug-slot gaps were replayed on 2026-12-30 with a fake aapt2 outside the repository (both passed with exit 0 on the current script), and the two-line resource format was read from real build-tools 36.0.0 aapt2 on a two-file APK linked with `aapt2 link`, without Gradle.
