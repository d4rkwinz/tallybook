# Architecture Blueprint: orpus-131-roles

## Design Summary

Replace four lines in two role files with their orpus v1.3.1 text, written with `tallybook/docs`. Add the owner's decision of 2026-12-31 as whole sentences after fixed anchors:
- in `lead.md`: one full "May not" bullet, one identical short sentence at five places, the two conditions and the weakened-contract sentence;
- in `reviewer.md`: one sentence and one bullet;
- in `process-contract.md`: one sentence;
- in `docs/context.md`: one decision row.

## File Blueprint

### Files to MODIFY
| File | Modifications | Phase |
|------|---------------|-------|
| `.orpus/team/lead.md` | Lines 40, 48 and 56 become the v1.3.1 lines; then the "May not" bullet after line 27, the short sentence in step 4, three times in step 6 and in Reports, and the two conditions and the weakened-contract sentence in step 6 | 1, 2 |
| `.orpus/team/roles/reviewer.md` | Line 38 becomes the v1.3.1 line; one sentence in it and one bullet after it | 1, 2 |
| `.orpus/protocol/process-contract.md` | One sentence appended to the last line | 2 |
| `docs/context.md` | One row after the 2026-12-30 APK row | 2 |

## Data Model and Interface Changes

None. No config, hook, gate, grant or command changes. The exception is held by the lead; the gate holds it only once each `full` grant has the three `--deny-paths` patterns, which are asked outside this PR.

## Errors and Edge Cases

- A statement missing, naming only one folder, moved out of "May not", inverted or duplicated: `orpus-claude-exception-everywhere` and a digest criterion fail.
- A condition or the weakened-contract sentence missing or inverted: `owner-conditions-in-step-6` and the lead digest fail.
- The decision row missing or inverted: `decision-recorded-in-context` fails.
- `orpus/docs` or `{{docs-branch}}` left, or the reviewer header dropped: `tallybook-edits-kept` and a digest fail.
- A missing or an extra file in the diff: `only-named-files-change` fails.

## Testing

Checked at proposal time (2026-12-31) on scratch trees outside the repository, each in its own git repository. Every case ran in /bin/sh, bash and zsh, from the root and from `.orpus/team`, and all six runs agreed every time.
- The eight file criteria pass on the rendered tree and each fails on today's files.
- Each of these faults fails at least one criterion other than a digest:
  - drop each of the 12 insertions in turn (the "May not" bullet, each of the 5 short sentences, the conditions, the weakened-contract sentence, the 2 reviewer insertions, the protocol sentence, the decision row);
  - one folder name missing in the step 6 short sentence, in the "May not" bullet, in the protocol sentence and in the reviewer bullet;
  - inversions: the short sentence that replaced the old "Never merge" sentence, written as "is yours to merge"; "merge nothing for that PR" written as "merge that PR" in the bullet and in the conditions; the bullet moved from "May not" to "May"; the weakened-contract sentence given to the lead; "does not include" written as "does include" in the reviewer; "merged by the owner" written as "merged by the lead" in the protocol; the decision row saying the lead merges;
  - the first condition, the second condition, the departure sentence or only the clause "a lead default in `docs/context.md` is not an approval" dropped from step 6;
  - the short sentence doubled in step 4;
  - a lost `tallybook/docs` edit.
- `only-named-files-change` was run in scratch repositories where HEAD is a local commit on top of `origin/main`, on the same branch. It passes with and without the change's own files. It fails when `process-contract.md` or `docs/context.md` is missing, and when `AGENTS.md`, `.orpus/config.toml`, `.dev/config.yaml`, `docs/prd.md` or a stray `spec.md.bak` is added.
- `ci-naming` and `pr-body-quotes-owner` can be judged only on the PR.
- `context-diff-is-the-one-row` (added in rev 2 at the tester's request) was run in scratch repositories in /bin/sh and zsh, from the root and from a subfolder: it passes when the PR adds only the decision row, and fails with a second row next to it, with another row instead of it, and with no change to `docs/context.md`.

## Implementation Phases

### Phase 1: Take over the four lines
**Tasks**:
- [ ] 1.1 Lead lines 40, 48 and 56 · Check: `four-new-lines-present`, `tallybook-edits-kept`
- [ ] 1.2 Reviewer line 38 · Check: `four-new-lines-present`, `tallybook-edits-kept`

**Completion Criteria**: the 1.3.1 checks pass.

### Phase 2: Add the owner's exception and conditions
**Tasks**:
- [ ] 2.1 Lead insertions · Check: `orpus-claude-exception-everywhere`, `owner-conditions-in-step-6`, `lead-file-is-131`
- [ ] 2.2 Reviewer and protocol insertions · Check: `orpus-claude-exception-everywhere`, `reviewer-file-is-131`, `process-contract-adds-one-sentence`
- [ ] 2.3 Decision row · Check: `decision-recorded-in-context`

**Completion Criteria**: the eight file criteria pass from the repository root.

### Phase 3: Check scope and hand off
**Tasks**:
- [ ] 3.1 Diff, naming check, `dev-spec validate`, prototype digest; the PR body quotes the owner's decision and says the owner merges it · Check: `only-named-files-change`, `ci-naming`

**Completion Criteria**: all twelve criteria pass on the pushed head, `pr-body-quotes-owner` once the PR exists.

## Not covered by the words

The text rule covers only names that start with `.orpus/` or `.claude/` in the PR's file list. These routes are Not built (tester, contract rev 1). The PR body lists them too, so that the owner sees them before merging:
1. A nested `.claude/` folder below the root: decided as not covered (oracle, open question 2: root `.claude/` only).
2. A case variant of the folder names (`.Claude/`, `.ORPUS/`) on a case-insensitive checkout. Untested: the session hook refused the tester's scratch command that created such a folder.
3. The legacy root file `.orpus.toml`. Orpus treats it as owner-review (`owner_review()` in `src/gate/models.rs` at v1.3.1), but the words do not name it; the oracle noted it as a possible `--deny-paths` entry.
4. A symbolic link as a path. The gate's own trust-core list includes symbolic links; the words do not.
5. A PR with more files than the GitHub file list returns (3000). The list is cut without an error, so "the list cannot be read" does not apply.

Covering any of them in the words changes the `lead.md` bullet, hence the digests and a new contract rev.

## Risks and Mitigations
| Risk | Mitigation |
|------|------------|
| The gate lets a `full` grant cover a PR that changes `.orpus/` or `.claude/` | The "May not" bullet and the short sentences; the grant patterns asked outside this PR |
| The lead merges a CI change that produces its own green CI | Stated in the Summary; oracle critique required |
| The `gh api` file list fails for a lead session | Tried from the lead session on a merged PR: it works and the hook allows it; the bullet still says to merge nothing when the list cannot be read |
| A copy changes a byte | Digest criteria |

## Open Questions
- None.
