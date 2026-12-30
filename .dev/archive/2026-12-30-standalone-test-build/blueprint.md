# Architecture Blueprint: standalone-test-build

## Design Summary
`android-debug-build` checks out the PR head, builds the debug and release-variant APKs in one Gradle call, verifies both with a pipe-safe aapt2 script that also reads the compiled backup rules by resource name, and prints the head SHA and both SHA-256 values to the log and summary. It uploads nothing; publishing a test APK waits for the owner's decision. A local config plugin writes the backup and transfer exclusion rules.

## File Blueprint

### Files to CREATE
| File | Purpose | Phase |
|------|---------|-------|
| `plugins/withNoBackupOrTransfer.ts` | Config plugin: manifest attributes and two rule files in the generated `res/xml` | 1 |
| `plugins/withNoBackupOrTransfer.test.ts` | Unit tests of the generated XML, the manifest edit and the `app.json` entry | 1 |
| `scripts/verify-apk.test.ts` | Runs the script against a fake aapt2 and fake APKs | 2 |

### Files to MODIFY
| File | Modifications | Phase |
|------|---------------|-------|
| `app.json` | Add `"./plugins/withNoBackupOrTransfer"` to `plugins` | 1 |
| `scripts/verify-apk.sh` | Two APKs, `AAPT2` override, here-strings, bash 3.2, manifest checks, rule files by resource name, release checks | 2 |
| `package.json` | `android:build` = `assembleDebug assembleRelease`; `android:verify` passes both APKs | 2 |
| `.github/workflows/ci.yml` | Head checkout, last step prints head SHA and both hashes to log and summary; no upload | 3 |
| `docs/setup.md` | Build, verify and install both APKs locally; not a release; key warning; pinned certificate digest; no upload until the owner decides; backup rules and the cross-platform reason | 4 |
| `docs/context.md` | Decision rows | 4 |
| `.orpus/protocol/process-contract.md` | Android build and APK identity gates | 4 |
| `.dev/project.md` | Build Commands rows | 4 |

## Data Model and Interface Changes
- Manifest `<application>`: `android:allowBackup="false"` (unchanged), new `android:dataExtractionRules="@xml/data_extraction_rules"` and `android:fullBackupContent="@xml/full_backup_content"`.
- New resources `xml/data_extraction_rules` (`<data-extraction-rules>` with `<cloud-backup>` and `<device-transfer>`, each with nine `<exclude domain="…" path="."/>`) and `xml/full_backup_content` (`<full-backup-content>` with the same nine excludes). The plugin writes them to `android/app/src/main/res/xml/`; in the release APK their file paths may be shortened.
- `verify-apk.sh` interface: `verify-apk.sh <debug-apk> <release-apk>`; env `AAPT2`, `EXPECT_PACKAGE`, `EXPECT_MIN_SDK`, `EXPECT_LABEL`, `EXPECT_LABEL_VI`. Output lines `mismatch <variant>:<field>` and `verified com.kobiqx.tallybook (<variant>)`.
- Workflow: the head SHA and two SHA-256 lines in the last step's log and the job summary; no upload.

## Errors and Edge Cases
- Early match in long aapt2 output: here-strings remove the pipe, so no SIGPIPE; tested with over 1 MiB of badging filler.
- Shortened release resource paths: the script reads the path from `dump resources`; the fake returns `res/4j.xml` and `res/br.xml` for release.
- Attribute present but resource not found in `dump resources`: mismatch `<variant>:dataExtractionRules-resource` (or `fullBackupContent-resource`).
- Rule file missing a section or a domain: one mismatch per missing item.
- Release APK without bundle or with `application-debuggable`: mismatch.
- Fewer than two existing APK paths, aapt2 missing: exit 2 with usage.
- APK not produced: the check exits 2 and `sha256sum` fails under `shell: bash` (`-eo pipefail`), so the job fails.
- bash 3.2 on macOS: no `mapfile`, associative arrays or `${var,,}`; the tests run under `/bin/bash` there.
- Repeated prebuild: the dangerous mod overwrites both files with fixed content.

## Testing
- `plugins/withNoBackupOrTransfer.test.ts` (unit): parses the generated XML; asserts exactly the two sections, nine excludes each, no include; the full-backup file; the manifest edit from `allowBackup="true"`; the `app.json` plugin entry with `allowBackup` false.
- `scripts/verify-apk.test.ts` (integration over bash, 30 s timeout per test): fake aapt2 selected by `AAPT2`, fake APKs made with `zip`, long paths for debug and short paths for release. Long-output pass (filler only in badging); shortened release paths pass; no `| grep -q`/`| grep -m` in the script text; one mismatch per wrong field naming the variant; each missing backup attribute, section and domain fails; release without bundle or debuggable fails; usage exit 2.
- Mutant checks by the tester: the pipe fault back in one check fails the long-output test; four plugin mutants fail the plugin tests.
- Prebuild (no Gradle): generated manifest and `res/xml` files, twice for idempotency (task 1.2).
- CI: the job log shows the head checkout, both verified lines and both digests.
- Local build of the PR head by the tester, in the machine slot: `npm run android:verify`, `unzip -Z1`, `apksigner verify --print-certs` against the pinned digest, `aapt2 dump xmltree` and `dump resources`; on Pixel_API_36 the release APK opens with Metro stopped and airplane mode on, in Vietnamese and English.

## Implementation Phases

### Phase 1: Backup and transfer plugin
**Tasks**:
- [ ] 1.1 Tests then `plugins/withNoBackupOrTransfer.ts` and the `app.json` entry · `plugins/withNoBackupOrTransfer.test.ts`
- [ ] 1.2 Prebuild twice and read the generated files

**Completion Criteria**: the plugin tests pass; prebuild writes identical files twice.

### Phase 2: APK check script
**Tasks**:
- [ ] 2.1 Failing tests · `scripts/verify-apk.test.ts`
- [ ] 2.2 Rewrite `scripts/verify-apk.sh`, update `package.json`

**Completion Criteria**: `npx jest scripts/verify-apk.test.ts` passes under bash 3.2.

### Phase 3: Workflow
**Tasks**:
- [ ] 3.1 Head checkout and last hash step; no upload

**Completion Criteria**: the first PR run logs the head checkout, both verified lines and both SHA-256 values.

### Phase 4: Docs and gates
**Tasks**:
- [ ] 4.1 `docs/setup.md`
- [ ] 4.2 `docs/context.md`, process contract, `.dev/project.md`

**Completion Criteria**: criteria `docs-test-apk-build-verify-install` and `decision-log-and-gates-updated` hold.

### Phase 5: CI and tester checks
**Tasks**:
- [ ] 5.1 Confirm both verified lines and digests in the CI log
- [ ] 5.2 PR run duration in the PR body
- [ ] 5.3 Hand the local-build and emulator checks to the tester

**Completion Criteria**: the CI log criteria hold; the tester has the build commands for the machine slot.

## Risks and Mitigations
| Risk | Mitigation |
|------|------------|
| Release resource paths are shortened | Rule files found by resource name; short paths in the fake |
| CI time grows to 9 to 12 min (estimate) | One Gradle call; measured and recorded in the PR body |
| Test APK mistaken for a release | `docs/setup.md` says it is a test build and not a release |
| Testers still build locally until the owner decides on publishing | `docs/setup.md` gives the full local build, verify and install steps |
| Public key lets anyone sign an update | Certificate check against the pinned digest before install |

## Open Questions
- None for this change. Publishing a test APK waits for the owner's decision, outside this change.
