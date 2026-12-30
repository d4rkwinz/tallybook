# Architecture Blueprint: apk-check-hardening

## Design Summary
`verify-apk.sh` accepts each rule resource only as one default file, compares each rule file with the one expected list in order and nesting, reads the backup attributes from `<application>` only, refuses a backup agent and requires a debuggable debug APK, proven in a new test file; the documents and CI comment record the owner's no-publishing decision and the debug-build limits; setup-java moves to v6.

## File Blueprint

### Files to CREATE
| File | Purpose | Phase |
|------|---------|-------|
| `scripts/verify-apk.hardening.test.ts` | Fake aapt2 tests for rule values, rule layout, application attributes, backup agent, the debug slot and the untested faults; honors `VERIFY_APK_SCRIPT` | 1 |

### Files to MODIFY
| File | Modifications | Phase |
|------|---------------|-------|
| `scripts/verify-apk.sh` | Strict one-default-file rule; indentation in `rule_facts` and exact comparison; `<application>` attributes only; `backupAgent` refused; debug debuggable | 2 |
| `.github/workflows/ci.yml` | `actions/setup-java@v6`; comment above the hash step | 3 |
| `docs/setup.md` | `android:verify` bullet, CI paragraph, Backup and transfer | 4 |
| `docs/context.md` | Owner decision row; no-backup row limits | 4 |
| `.dev/project.md` | Remove the stale sentence | 4 |

## Data Model and Interface Changes
None. The script's arguments, exit codes and existing mismatch names stay; new mismatch names are `<resource>-variants`, `<resource>:layout`, `backupAgent` and `debug:debuggable`.

## Errors and Edge Cases
- A rule resource with a second value, a reference value, or no default value: `<variant>:<resource>-variants`, listing the values.
- A rule resource with no value line: the existing `-resource` mismatch.
- A rule file that aapt2 cannot dump: the existing `cannot read` mismatch.
- A rule file in another order or nesting: `<variant>:<resource>:layout`, beside any existing per-section mismatch.
- `allowBackup` false only on an element other than `<application>`: `<variant>:allowBackup`.
- An `android:backupAgent` anywhere in the manifest: `<variant>:backupAgent`.
- A debug APK without `application-debuggable`: `debug:debuggable`.
- A failed dump of badging, manifest or resources: the existing `:badging`, `:manifest`, `:resources` mismatches, now tested.

## Testing
All in `scripts/verify-apk.hardening.test.ts`, unit level with a fake aapt2 and real `zip`, one worker, 90 s per test: rule values, layout and application attributes, backup agent, debug slot, and the untested faults. The criterion `new-tests-catch-the-old-script` runs the same file against commit 8cba3e9's script and requires the already-caught-faults test to pass there. The real APK path is covered by `android-debug-build` in CI. Docs are checked by grep criteria and one judged criterion.

## Implementation Phases

### Phase 1: Tests first
**Tasks**:
- [ ] 1.1 to 1.5 in `tasks.md`

**Completion Criteria**: the new tests fail on the current script for the new checks and pass for the already-caught faults.

### Phase 2: Script
**Tasks**:
- [ ] 2.1 to 2.3 in `tasks.md`

**Completion Criteria**: all three verify-apk test files pass unchanged; the old script fails the new tests while the fixture works.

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
| The exact comparison fails a correct real APK | Real aapt2 indentation and the plugin's order match the expected list; `android-debug-build` runs it on both real APKs |
| A correct variant is wanted later | Refused on purpose (lead default); a later change edits the script and tests |
| setup-java v6 behavior | Release notes confirmed by the lead; inputs unchanged; drop the step change if CI turns red |
| Conflicts with running changes | Other sections only; merge main before the last CI run |

## Open Questions
- LogBox warning, npm audit and the stale spec scenario are reported only — see `proposal.md`.
