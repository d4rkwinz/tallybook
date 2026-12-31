# Architecture Blueprint: orpus-131-roles

## Design Summary

Replace four lines in two role files with their orpus v1.3.1 text, written with Tallybook's docs branch name `tallybook/docs`. Then insert the owner's exception for `.orpus/` and `.claude/` as whole sentences after fixed anchors: five in `lead.md` and one bullet in `reviewer.md`. Nothing else changes.

## File Blueprint

### Files to MODIFY
| File | Modifications | Phase |
|------|---------------|-------|
| `.orpus/team/lead.md` | Line 40 (step 4), line 48 (step 6) and line 56 (second Reports bullet) become the v1.3.1 lines, with each `orpus/docs` written as `tallybook/docs` (13 in the file); then one exception sentence in step 4, three in step 6 and one in the Reports bullet | 1, 2 |
| `.orpus/team/roles/reviewer.md` | Line 38 (first Reports bullet) becomes the v1.3.1 line, with each `{{docs-branch}}` written as `tallybook/docs`; the header on lines 1-2 stays; one exception bullet after line 38 | 1, 2 |

## Data Model and Interface Changes

None. No config, hook, gate, grant or command changes; orpus #468 is text only. The exception is held by the lead, not by `orpus merge` (proposal.md, "Does the tool enforce the exception?").

## Errors and Edge Cases

- A new line copied with `orpus/docs` or `{{docs-branch}}` left in it: `tallybook-edits-kept` and the digest criteria fail.
- The reviewer header dropped: `reviewer-file-is-131` and `tallybook-edits-kept` fail.
- A 1.3.1 line left at 1.3.0 or reworded: the digest criteria and `four-new-lines-present` fail.
- One exception sentence missing, or naming only one of the two folders: `orpus-claude-exception-everywhere` and a digest criterion fail.
- A trailing newline or whitespace change: the digest criteria fail.
- Another file changed: `only-two-files-change` fails.

## Testing

No Jest test reads these files; the checks are the commands of `criteria.draft.json`. Each starts with `cd "$(git rev-parse --show-toplevel)" &&` and uses no list of files in a variable.

Checked at proposal time (2026-12-31) on scratch copies outside the repository, each in its own git repository, run from a subfolder in /bin/sh, bash and zsh. All three shells gave the same result in every case.
- Criteria 1 to 5 pass on the rendered files and fail on today's files.
- They also fail on a copy without each one of the six exception insertions in turn, on copies where one insertion names only one folder (step 4, step 6, reviewer), and on a copy with one `orpus/docs` left.
- `only-two-files-change` passes when HEAD is a local commit on top of `origin/main` that changes the two files and this change's dev-workflow files. It fails when the commit also changes `AGENTS.md`, also changes `.dev/config.yaml`, lacks `reviewer.md`, or holds a stray `spec.md.bak`.

## Implementation Phases

### Phase 1: Take over the four lines
**Tasks**:
- [ ] 1.1 Replace lines 40, 48 and 56 of `.orpus/team/lead.md` with the v1.3.1 lines, writing `orpus/docs` as `tallybook/docs` · Check: `four-new-lines-present`, `tallybook-edits-kept`
- [ ] 1.2 Replace line 38 of `.orpus/team/roles/reviewer.md` with the v1.3.1 line, writing `{{docs-branch}}` as `tallybook/docs` and keeping lines 1-2 · Check: `four-new-lines-present`, `tallybook-edits-kept`

**Completion Criteria**: the 1.3.1 checks pass.

### Phase 2: Add the Tallybook exception
**Tasks**:
- [ ] 2.1 Insert the five sentences and the reviewer bullet of proposal.md after their anchors · Check: `orpus-claude-exception-everywhere`, `lead-file-is-131`, `reviewer-file-is-131`

**Completion Criteria**: criteria 1 to 5 pass from the repository root.

### Phase 3: Check scope and hand off
**Tasks**:
- [ ] 3.1 Confirm the diff, run the naming check, `dev-spec validate` and the prototype digest check; the PR body says the owner merges it · Check: `only-two-files-change`, `ci-naming`

**Completion Criteria**: all seven criteria pass on the pushed head.

## Risks and Mitigations
| Risk | Mitigation |
|------|------------|
| A lead under a `full` grant merges a PR that changes `.orpus/` or `.claude/`, because the gate allows it | The exception at every place, the reviewer bullet, and Open Question 1 (grant `deny_paths`) |
| The owner merges the wider rule without seeing it | The proposal Summary states the widening and the exception first; the PR body repeats them |
| Hand copy drops or alters a byte | Digest criteria on both files |
| The digest is computed from a wrong rendering | Rendering the v1.3.0 templates with edits (a) to (c) gives today's files exactly (`cmp`); the expected files come from the v1.3.1 templates rendered the same way, plus the six insertions |

## Open Questions
- See `proposal.md`.
