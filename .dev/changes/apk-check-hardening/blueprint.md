# Architecture Blueprint: apk-check-hardening

## Design Summary
`verify-apk.sh` checks every file of each rule resource and requires a debuggable debug APK, proven in a new test file; the documents and CI comment record the owner's no-publishing decision and the debug-build limit; setup-java moves to v6.

## File Blueprint

### Files to CREATE
| File | Purpose | Phase |
|------|---------|-------|
| `scripts/verify-apk.hardening.test.ts` | Fake aapt2 tests for qualified rule files, the debug slot and the untested faults; honors `VERIFY_APK_SCRIPT` | 1 |

### Files to MODIFY
| File | Modifications | Phase |
|------|---------------|-------|
| `scripts/verify-apk.sh` | `resource_file` returns all files with their configuration; `check_rule_file` loops; `check_badging` requires debug debuggable | 2 |
| `.github/workflows/ci.yml` | `actions/setup-java@v6`; comment above the hash step | 3 |
| `docs/setup.md` | `android:verify` bullet, CI paragraph, Backup and transfer | 4 |
| `docs/context.md` | Owner decision row; no-backup row limit | 4 |
| `.dev/project.md` | Remove the stale sentence | 4 |

## Data Model and Interface Changes
None. The script's arguments, exit codes and existing mismatch names stay; qualified files add `<resource>(<config>)` names.

## Errors and Edge Cases
- A qualified file that aapt2 cannot dump: `mismatch <variant>:<resource>(<config>)` "cannot read <path>", like the `()` file today.
- A resource with no `(file)` line: the existing `-resource` mismatch.
- A configuration string with several qualifiers (`(night-v31)`): taken as written.
- A debug APK without `application-debuggable`: `mismatch debug:debuggable`.

## Testing
All in `scripts/verify-apk.hardening.test.ts`, unit level with a fake aapt2 and real `zip`, one worker, 30 s per test: the wrong `(v31)` cases, two good configurations, the debug slot, and the untested faults. The criterion `new-tests-catch-the-old-script` runs the same file against commit 8cba3e9's script. The real APK path is covered by `android-debug-build` in CI. Docs are checked by grep criteria and one judged criterion.

## Implementation Phases

### Phase 1: Tests first
**Tasks**:
- [ ] 1.1 to 1.4 in `tasks.md`

**Completion Criteria**: the new tests fail on the current script for the two gaps and pass for the rest.

### Phase 2: Script
**Tasks**:
- [ ] 2.1 to 2.3 in `tasks.md`

**Completion Criteria**: all three verify-apk test files pass; the old script fails the new tests.

### Phase 3: CI
**Tasks**:
- [ ] 3.1 in `tasks.md`

**Completion Criteria**: `android-debug-build` green on the head.

### Phase 4: Documents and merge
**Tasks**:
- [ ] 4.1 and 4.2 in `tasks.md`

**Completion Criteria**: the doc criteria print their markers; gates pass after merging main.

## Risks and Mitigations
| Risk | Mitigation |
|------|------------|
| Other qualifier forms | Configuration taken as written; real aapt2 format used in tests |
| setup-java v6 behavior | Release notes read; inputs unchanged; problem matcher off only affects annotations |
| Conflicts with running changes | Other sections only; merge main before the last CI run |

## Open Questions
- Strict refusal of a second file (critique F2) instead of checking it — see `proposal.md`.
- The PR 4 review's list of test gaps was not available — see `proposal.md`.
- Slow App test, LogBox warning, npm audit, stale spec scenario — see `proposal.md`.
