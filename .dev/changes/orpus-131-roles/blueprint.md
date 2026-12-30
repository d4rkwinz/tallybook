# Architecture Blueprint: orpus-131-roles

## Design Summary

Replace four lines in two role files with their orpus v1.3.1 text, written with Tallybook's docs branch name `tallybook/docs`, so that each file equals the rendered v1.3.1 template byte for byte. Nothing else changes.

## File Blueprint

### Files to MODIFY
| File | Modifications | Phase |
|------|---------------|-------|
| `.orpus/team/lead.md` | Line 40 (step 4), line 48 (step 6) and line 56 (second Reports bullet) become the v1.3.1 lines, each `orpus/docs` written as `tallybook/docs` (13 in the file after the edit) | 1 |
| `.orpus/team/roles/reviewer.md` | Line 38 (first Reports bullet) becomes the v1.3.1 line, each `{{docs-branch}}` written as `tallybook/docs`; the header on lines 1-2 stays | 1 |

## Data Model and Interface Changes

None. No config, hook, gate or command changes; orpus #468 is text only.

## Errors and Edge Cases

- A new line copied with `orpus/docs` or `{{docs-branch}}` left in it: `tallybook-edits-kept` and the digest criteria fail.
- The reviewer header dropped by copying the whole template file: `reviewer-file-is-131` and `tallybook-edits-kept` fail.
- A line left at 1.3.0 or reworded: the digest criteria and `four-new-lines-present` fail.
- A trailing newline or whitespace change: the digest criteria fail.
- Another file changed (for example `process-contract.md` or `AGENTS.md`): `only-two-files-change` fails.

## Testing

No Jest test reads these files; the checks are the commands of `criteria.draft.json`, run from the repository root:
- `lead-file-is-131` and `reviewer-file-is-131`: `shasum -a 256` of each file equals the digest of the rendered v1.3.1 template.
- `four-new-lines-present`: `grep -qF` for one phrase of each new line.
- `tallybook-edits-kept`: counts of `tallybook/docs`, no `orpus/docs` or `{{docs-branch}}`, and the reviewer header.
- `only-two-files-change`: `git diff --name-only origin/main...HEAD` without this change's dev-workflow files lists exactly the two files.
- `ci-naming`: the PR naming job.

Checked at proposal time (2026-12-31) on scratch copies outside the repository: criteria 1 to 4 pass on the rendered files and fail on today's files, on a copy with one `orpus/docs` left, on a reviewer file without the header, and on a lead file without the new Reports bullet. The filter of criterion 5 passes on a simulated good file list and fails on lists with `AGENTS.md`, `.dev/config.yaml`, a missing reviewer file or a stray file next to the spec. The `git diff origin/main...HEAD` part of criterion 5 was not run: a test in a scratch repository needed a branch switch, which the session hook refuses.

## Implementation Phases

### Phase 1: Take over the four lines
**Tasks**:
- [ ] 1.1 Replace lines 40, 48 and 56 of `.orpus/team/lead.md` with the v1.3.1 lines of `templates/lead.md`, writing `orpus/docs` as `tallybook/docs` · Check: criteria `lead-file-is-131`, `four-new-lines-present`, `tallybook-edits-kept`
- [ ] 1.2 Replace line 38 of `.orpus/team/roles/reviewer.md` with the v1.3.1 line of `templates/roles/reviewer.md`, writing `{{docs-branch}}` as `tallybook/docs` and keeping lines 1-2 · Check: criteria `reviewer-file-is-131`, `four-new-lines-present`, `tallybook-edits-kept`

**Completion Criteria**: criteria 1 to 4 exit as expected from the repository root.

### Phase 2: Check scope and hand off
**Tasks**:
- [ ] 2.1 Confirm that only the two files and this change folder differ from `origin/main`, run the naming check, `dev-spec validate` and the prototype digest check · Check: criteria `only-two-files-change`, `ci-naming`

**Completion Criteria**: all six criteria pass on the pushed head.

## Risks and Mitigations
| Risk | Mitigation |
|------|------------|
| The owner merges a wider lead merge rule without seeing it | The proposal Summary states it in one sentence; the PR body repeats it |
| Hand copy drops or alters a byte | Digest criteria on both files |
| The digest is computed from a wrong rendering | Rendering the v1.3.0 templates the same way gives today's files exactly (`cmp`), so the edit list is complete |

## Open Questions
- See `proposal.md`.
