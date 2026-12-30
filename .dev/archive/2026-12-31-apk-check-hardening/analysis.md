# Codebase Analysis: apk-check-hardening

Generated: 2026-12-30
Scope: the APK check catches every rule file and a wrong build type; the documents record the owner's no-publishing decision and the debug-build data limit; setup-java moves to its current major; the slow App test, npm audit and the LogBox warning are measured and reported.

## Code Facts
- [Direct] `resource_file` prints the first `(file)` path after the resource line and returns — `scripts/verify-apk.sh:122-139`
- [Direct] `check_rule_file` dumps and checks only that one path — `scripts/verify-apk.sh:217-235`
- [Direct] A correct `()` file plus a `(v31)` data-extraction file that includes `root` and has no `device-transfer` section passes with both verified lines and exit 0 — ran: `verify-apk.sh` with a fake aapt2 and fixture built outside the repository, 2026-12-30
- [Direct] Real build-tools 36.0.0 aapt2 lists a second configuration under the same resource as `      (v31) (file) res/xml-v31/data_extraction_rules.xml type=XML` — ran: `aapt2 compile` and `aapt2 link` of a two-file APK, then `aapt2 dump resources`
- [Direct] `application-debuggable` is checked only for the release variant — `scripts/verify-apk.sh:104`
- [Direct] A non-debuggable APK in the debug slot passes with exit 0 — ran: same fake fixture, mode with no `application-debuggable` in debug
- [Direct] The existing good debug fixture already has `application-debuggable` — `scripts/verify-apk.test.ts:75`
- [Direct] Existing tests cover long output, shortened paths, package, minSdk, Vietnamese label, missing attributes, missing section and domain, include in data-extraction rules, unresolved resource, release bundle and release debuggable, usage — `scripts/verify-apk.test.ts:220-380`, `scripts/verify-apk.suite.test.ts:135-179`
- [Supported] No test reaches the mismatches `:badging`, `:manifest`, `:resources`, `cannot read <path>`, `:root`, `:unexpected-<section>`, a narrowed exclude path, a reference to another resource, `application-label` (English) or a debug-only badging failure — searched: `grep -n "expectMismatch\|mismatch" scripts/verify-apk*.test.ts` against every `mismatch` call in `scripts/verify-apk.sh`; the PR 4 review report, finding 3 (surviving mutants), lists the same items
- [Direct] aapt2 prints a reference value as `(v31) @xml/other`, without `(file)`; references, a missing default, wrong nesting and `android:backupAgent` all pass the current script — oracle critique of this proposal, M1, S1, S2 (real aapt2 36.0.0)
- [Direct] `rule_facts` keeps no depth — `scripts/verify-apk.sh:143-183`; the `allowBackup` search matches any element — `scripts/verify-apk.sh:271`
- [Direct] Real aapt2 36.0.0 indents rule-file elements by four spaces per level, as every fixture does — ran: `aapt2 dump xmltree` of a linked APK; `scripts/verify-apk.test.ts:53-63`, `scripts/verify-apk.suite.test.ts:86-95`
- [Direct] The plugin writes one default file per resource, domains in the script's order, `cloud-backup` before `device-transfer` — `plugins/withNoBackupOrTransfer.ts:26-51`, `scripts/verify-apk.sh:48`
- [Direct] Publishing is still written as pending — `docs/context.md:27`, `docs/setup.md:78`, `.github/workflows/ci.yml:56`, `.dev/specs/delivery-pipeline/spec.md:112`, `.dev/specs/delivery-pipeline/spec.md:146`
- [Direct] The Backup and transfer section has no word on `adb backup` or `run-as` — `docs/setup.md` section "Backup and transfer"; searched: `grep -n "adb backup" docs/`
- [Direct] CI uses `actions/setup-java@v4`; `actions/*` use major tags, others a commit SHA — `.github/workflows/ci.yml:21-50`
- [Direct] setup-java v6.3.0 runs on `node24`; v4 on `node20`; the `v6` tag points to the v6.3.0 commit; checkout and setup-node stay on v4 (lead) — ran: `gh api repos/actions/setup-java/...` on 2026-12-30
- [Direct] The first App test takes 1088 ms with a cold Jest cache and 118 ms warm; the first render transforms 66 more files (1464 ms cold, 134 ms warm) — ran: `npx jest --maxWorkers=1 --cacheDirectory <tmp> --verbose src/app/App.test.tsx` and a temporary probe test, Node 26.13.0
- [Direct] `npm audit --omit=dev` reports 3 moderate: `minimatch` 10.2.6 under `@expo/fingerprint` 0.20.17 under `expo` 57.0.34; fix offered is `expo` 52.0.49 — ran: `npm audit --omit=dev --json`
- [Inferred] `@expo/fingerprint` is not in the app bundle: it is a CLI (`node_modules/expo/package.json` bin `fingerprint`) and no runtime file of expo imports it — searched: `grep -rln "@expo/fingerprint" node_modules/expo/src node_modules/expo/build` (no hit)
- [Direct] The LogBox warning comes from Expo's HMR client when its socket to Metro fails — `node_modules/expo/src/async-require/hmr.ts:196`, `.dev/archive/2026-12-30-money-date-rules/tasks.md:60`
- [Direct] The stale init sentence — `.dev/project.md:48`

## Execution Flow
1. **Entry**: `package.json` script `android:verify` runs `scripts/verify-apk.sh` on the debug and the release APK; CI runs it in `android-debug-build`
2. **Step**: `check_apk` reads badging (`check_badging`), the manifest and the resource dump
3. **Step**: `check_rule_file` resolves the attribute reference, then `resource_file` finds the file path, then `aapt2 dump xmltree` and `rule_facts` and `check_rules`
4. **Step**: release only, bundle entry and `check_bundle_marker`; then the verified line or mismatches and exit code

## Affected Files
| File | Why |
|------|-----|
| `scripts/verify-apk.sh` | Every rule file; debug debuggable |
| `scripts/verify-apk.hardening.test.ts` | New tests |
| `.github/workflows/ci.yml` | setup-java v6; comment |
| `docs/setup.md`, `docs/context.md` | Owner decision; debug-build limit; check description |
| `.dev/project.md` | Stale sentence |

## Conventions to Follow
- Here-strings, no pipe into `grep`, bash 3.2 (`scripts/verify-apk.sh:12-15`)
- Mismatch lines `mismatch <variant>:<field>` (`scripts/verify-apk.sh:61-64`)
- Fake aapt2 tests with explicit timeouts (`scripts/verify-apk.test.ts:11`)
- Decision-log rows name their source (`docs/context.md:11-27`)

## Tests Covering the Flow
- `scripts/verify-apk.test.ts`: badging, backup attributes and rules, long output, shortened paths, usage
- `scripts/verify-apk.suite.test.ts`: release bundle and storage suite marker
