# Proposal: Bring the lead and reviewer role files to the orpus 1.3.1 templates

**Status**: draft

## Summary

**This change widens what the lead may merge: under a grant of level `full` that covers a PR, the lead merges owner-review PRs without asking the owner and without an owner Item first, after a SHIP by a reviewer on another model, green CI and `orpus check <n> --merger`. In Tallybook today these are PRs that touch `prototype/`, `.dev/config.yaml`, the four core docs, `.orpus/` (the team's own rules), `.github/` (CI) or `.claude/`.**

The change takes the four lines that orpus 1.3.1 changed in its templates over into `.orpus/team/lead.md` (steps 4 and 6 and the second Reports bullet) and `.orpus/team/roles/reviewer.md` (the `docs/adr/` Reports bullet), writes the docs branch as `tallybook/docs` as Tallybook already does, and changes nothing else.

## Motivation

Tallybook runs orpus 1.3.1 (ran: `orpus --version`), but its lead and reviewer role files follow the 1.3.0 templates, so a lead and a reviewer read rules that differ from what the tool says. The installed `orpus team next` already prints the 1.3.1 `owner:` and `review:` lines (`src/team/next_ready.rs:35`, `:40` at v1.3.1), which say that a `full` grant lets the lead merge rule-file and ADR docs PRs; `.orpus/team/lead.md:40` and `:48` still say those PRs are the owner's "with no exception". `orpus team init` keeps existing role files, so the update is by hand (v1.3.1 CHANGELOG, #468).

The rule comes from ADR-0038 decision 16 of the orpus project, amended by the orpus owner on 2026-12-28 ("I agree that the lead merges everything without asking"). Orpus #468 states it in the templates and is text only: the gate and `orpus merge` already allow these merges under the grant. In Tallybook, then, the old text was stricter than the tool, and taking it over lets the lead do what the tool already permits.

### The four lines in plain words

1. **Lead step 4** (`.orpus/team/lead.md:40`). Before: every `owner:` line of `orpus team next` meant "open an Item for the owner", and the only exception to "merge only what a `merge:` line names" was a plain PR into the docs branch. After: an `owner:` line goes to the owner unless step 6 lets the lead merge the PR; the exceptions add a docs-branch PR with a `review:` line that step 6 allows and, under a `full` grant, a docs-branch PR with a rule-file `owner:` line or a `review:` line.
2. **Lead step 6** (`.orpus/team/lead.md:48`). Before: a docs-branch PR that changes `AGENTS.md`, `CLAUDE.md` or `.github/` was the owner's "with no exception"; a PR that adds an ADR or changes an ADR's Status or decisions was the owner's except a record PR; a reviewer report that did not say whether an ADR changed sent the PR to the owner. After: under a `full` grant that covers the PR, the lead merges it without asking the owner, after a SHIP by an independent reviewer on another model, green CI and `orpus check <n> --merger` showing the grant covers it. That includes any owner-review PR and docs-branch PRs that add an ADR, change an ADR's Status or decisions, or change `AGENTS.md`, `CLAUDE.md` or `.github/`. A report that does not say whether an ADR changed no longer sends the PR to the owner by itself: the lead reads the change and the PR body. Limits that stay: merging decides nothing, a Proposed ADR stays Proposed, a Status or decision change only records what the owner decided with the owner's words quoted in the PR body; grants, confirms, binaries, release publishing, `--override-eval-fail` and a weakened contract on an owner-review PR stay the owner's; every limit and the pause on unconfirmed merges stand. Without a `full` grant the old rules apply.
3. **Lead Reports** (`.orpus/team/lead.md:56`). Before: an owner Item for each owner-review PR that is ready. After: only for a ready owner-review PR that the lead may not merge. So the owner gets no Item before the lead merges an owner-review PR under a `full` grant; the merge shows in the digest.
4. **Reviewer Reports** (`.orpus/team/roles/reviewer.md:38`). Before: the verdict report treats a PR that adds or changes an ADR as the owner's (record PR excepted) and a docs-branch PR that changes `AGENTS.md`, `CLAUDE.md` or `.github/` as the owner's "with no exception". After: both hold only without a `full` grant that covers the PR; under one, the reviewer states whether each ADR decision or Status change only records what the owner decided and whether the PR body quotes those words. The reviewer gains no power of its own; its report now carries what the lead needs to merge such a PR.

### What has no effect in Tallybook today

- Every part about the docs branch: origin has no `tallybook/docs` branch (ran: `git ls-remote --heads origin`).
- Every part about ADRs: the repository has no `docs/adr/` (ran: `ls docs/adr`).
- `CLAUDE.md`: the repository has none (ran: `ls CLAUDE.md`).

What does take effect: lines 2 and 3 for owner-review PRs into `main` under a `full` grant. The old step 6 already let the lead merge an owner-review PR that a grant in force covers (its last sentence), but the old Reports bullet made it open an owner Item first; the new text drops that Item and adds the other-model reviewer, green CI and `--merger` conditions on the `full` route (Inferred from `.orpus/team/lead.md:48` and `:56`). Orpus treats `.orpus/`, `.github/` and `.claude/` as owner-review in every repository (`src/gate/models.rs:506` at v1.3.1), next to Tallybook's own list (`.orpus/config.toml:24`), so a later change of these very rule files could merge this way.

The design takes the no-effect parts over all the same (Open Question 1).

## Requirements

### Problem Statement
`.orpus/team/lead.md` and `.orpus/team/roles/reviewer.md` follow the orpus 1.3.0 templates while the tool is 1.3.1, so the lead and the reviewer read a merge rule that differs from the tool's lines.

### Target Users
The owner, who must see the widened lead merge rule before it applies; the lead and reviewer sessions, which read these files from `main`.

### User Stories
1. As a lead, I want my loop to state the 1.3.1 merge rule so that what I read matches what `orpus team next` prints.
2. As a reviewer, I want my brief to state the 1.3.1 `docs/adr/` rule so that my verdict report says what a lead needs under a `full` grant.
3. As the owner, I want Tallybook's own edits kept and nothing else changed so that the only change I review is the four lines.

### Success Criteria
- [ ] `shasum -a 256 .orpus/team/lead.md` prints `40a026abdfa20d37d90cccee920bc56ab262e8851a983467c59e7a9834ba5257`
- [ ] `shasum -a 256 .orpus/team/roles/reviewer.md` prints `b2896d81e57f362548ccf62c084d2c3560f99fdbf0357a3b4476ad3d238dd8df`
- [ ] Each of the four new lines is present
- [ ] `lead.md` names `tallybook/docs` 13 times and `reviewer.md` 2 times, neither names `orpus/docs` or `{{docs-branch}}`, and `reviewer.md` keeps its header
- [ ] The PR changes no file outside the two role files and this change's dev-workflow files
- [ ] The PR naming job is green

### Constraints
- Byte-for-byte take-over of the four v1.3.1 lines, with `orpus/docs` and `{{docs-branch}}` written as `tallybook/docs` (Tallybook's existing edit, `.orpus/team/lead.md:40`, `.orpus/team/roles/reviewer.md:38`).
- The reviewer header `# Role reviewer (kind reviewer)` stays (`.orpus/team/roles/reviewer.md:1`).
- No change to `.orpus/config.toml`, protocol files, hooks, `.dev/config.yaml`, `AGENTS.md`, docs or code (brief).
- No other rule change.

### Open Questions
- **1. Take over the parts that have no effect in Tallybook?** The docs-branch, ADR and `CLAUDE.md` parts of lines 1, 2 and 4 name a `tallybook/docs` branch and a `docs/adr/` folder that do not exist. Recommendation: take them over, because the files then stay byte-equal to the rendered 1.3.1 templates (a later upgrade is a clean diff), they match the lines `orpus team next` 1.3.1 already prints, and the hook already names `tallybook/docs` (`AGENTS.md`, lead May not).
  - If no: lines 1, 2 and 4 become Tallybook edits of their own, the digest criteria need new values, and each later orpus upgrade must merge them by hand.
- **2. Does the Tallybook owner adopt the widened rule?** The 2026-12-28 answer was given for orpus (ADR-0038 on `orpus/docs`), not for Tallybook. Recommendation: the owner says yes or no on the PR; the owner's merge is the record, and no other file changes. Under Tallybook's AGENTS.md, a deviation from recommended tooling goes into the decision log; taking over the tool's own default is not a deviation.
  - If no: keep the 1.3.0 lines and record in `docs/context.md` that Tallybook keeps the stricter rule (owner-review doc, a separate change).
- **3. Should the lead keep telling the owner before it merges an owner-review PR under a `full` grant?** Line 3 drops that Item. Recommendation: take line 3 over unchanged; the owner controls the route by giving or not giving a `full` grant, and every merge appears in the lead digest.
  - If yes: that is a Tallybook edit of line 3, outside "take the four lines over"; it needs its own decision and changes the digest criterion.

## Scope

### In Scope

- `.orpus/team/lead.md`: step 4, step 6 and the second Reports bullet become the v1.3.1 lines with `tallybook/docs`.
- `.orpus/team/roles/reviewer.md`: the `docs/adr/` Reports bullet becomes the v1.3.1 line with `tallybook/docs`.

### Out of Scope

- `.orpus/config.toml`, hooks, `.dev/config.yaml`, code.
- `.orpus/protocol/*`: `process-contract.md:32` already agrees ("owner-review PRs are merged by the owner, unless a grant given with `--owner-review` covers them").
- `AGENTS.md`: its Orpus section says only that the lead merges under a grant (`AGENTS.md:26`).
- `.orpus/team/roles/lead.md` and `.orpus/team/bots/lead/SOUL.md`: they only point to `lead.md`.
- `docs/`, `README.md`, `CLAUDE.md` (none exists): none repeats the old rule (searched: `grep -rn "no exception\|owner's to merge\|owner-review PR that is ready"`).
- Creating a `tallybook/docs` branch or a `docs/adr/` folder.
- Any other rule change, and the hook changes of 1.3.1 (they come with the binary).

## Affected Areas

| Area | Impact |
|------|--------|
| `.orpus/team/lead.md` | Three lines replaced; under a `full` grant the lead merges owner-review PRs without an owner Item |
| `.orpus/team/roles/reviewer.md` | One line replaced; the verdict report states whether each ADR change only records the owner's decision |
| Lead and reviewer sessions | Read the new text from `main` after the merge |

No digest of these files is pinned: `.orpus/config.toml` has no `[team]` table (no `rules_pin`, no `rules_repo`), `orpus team brief` hashes nothing, and a contract pins a hash only for the `ref` of a `test` criterion (`.orpus/protocol/criteria-standard.md:31-33`).

## Dependencies

- orpus 1.3.1 installed (it is). The PR is owner-review, because `.orpus/` is in orpus's built-in owner-review list.

## Risks

| Risk | Mitigation |
|------|------------|
| The owner merges the wider rule without noticing it | The Summary's first sentence states it; the PR body repeats it |
| A copy loses a Tallybook edit (`orpus/docs` or `{{docs-branch}}` left in a new line, header dropped) | `tallybook-edits-kept` and the digest criteria |
| A copy changes another byte | Digest criteria on both files |
| A wrong expected digest | Rendering the v1.3.0 templates with the same edits gives today's files exactly (`cmp`), so the edit list is complete; the digests come from the v1.3.1 templates rendered the same way |

## Decision Rationale (WHY)

### Why take the four lines over verbatim?

**Context:** the role files lag the tool by one template revision, and the new lines widen what the lead may merge.
**Decision:** replace the four lines with their v1.3.1 text, keep Tallybook's two edits, and pin each result by its SHA-256.
**Alternatives:** (a) take only the parts that have effect in Tallybook, not chosen because it makes Tallybook-only text that each upgrade must merge by hand (Open Question 1); (b) leave the files at 1.3.0, not chosen because the lead then reads rules that `orpus team next` contradicts (Open Question 2 covers the owner keeping them); (c) delete the files and run `orpus team init` again, not chosen because it drops the reviewer header and the `tallybook/docs` name and touches the other role files.
**Trade-offs:** the files carry docs-branch and ADR text with no target today.
