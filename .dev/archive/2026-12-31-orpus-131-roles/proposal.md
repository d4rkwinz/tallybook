# Proposal: Bring the lead and reviewer role files to the orpus 1.3.1 templates, with the owner's exception for .orpus/ and .claude/

**Status**: approved

## Summary

**What the lead gains.** While a `full` grant covers a PR, the lead may merge owner-review PRs into `main` without asking the owner. In Tallybook these are PRs that change:
- `prototype/`, `.dev/config.yaml`, `docs/spec.md`, `docs/prd.md`, `docs/context.md` or `docs/delivery.md`;
- `.github/`, which includes the CI that produces the lead's own "green CI";
- `AGENTS.md` and the other root agent instruction files.

**The exception.** A PR that adds, changes, renames or deletes a file under `.orpus/` or `.claude/` stays the owner's under every grant.

**What every merge still needs.** A reviewer SHIP, green CI, a passing `orpus check <n> --merger`, a fresh oracle critique of the head with its must-fix items closed, and, for a product change, the owner's approval before the work (an approved plan, spec or prototype, or the owner's answer, named in the PR body).

**What enforces it.** The gate does not hold the exception until every `full` grant in force denies those paths; until then the lead holds it.

**This PR changes `.orpus/`, so the owner merges it.**

The change takes the four lines that orpus 1.3.1 changed in its templates over into `.orpus/team/lead.md` and `.orpus/team/roles/reviewer.md`. It adds the owner's exception and the two conditions as Tallybook's own sentences: one full statement in the lead's "May not" list and one identical short sentence at each other place. One sentence goes into `.orpus/protocol/process-contract.md`, and the decision is recorded in `docs/context.md`.

## The owner's decision

The decision reached this repository through the coordinating agent. The PR body quotes it word for word, so that the owner's merge confirms it:

> Decided by the owner on 2026-12-31, passed on by the coordinating agent: while the full merge grant is in force the lead may merge PRs that change important files without asking the owner, except a PR that changes any file in .orpus/ or .claude/; those the owner merges. Still required: reviewer SHIP, green CI, orpus check passed, and an oracle as the handbook says. Unchanged: product changes are asked before the work; granting rights, overriding a failed criterion, merging a weakened contract and releasing are done by the owner only.

Two choices are lead defaults, not owner decisions; the owner confirms them by merging this PR: the template parts that have no effect in Tallybook are taken over as the template has them, and the lead gives no extra notice before a merge.

## Motivation

Tallybook runs orpus 1.3.1 (ran: `orpus --version`), but its lead and reviewer role files follow the 1.3.0 templates. The installed `orpus team next` already prints the 1.3.1 `owner:` and `review:` lines (`src/team/next_ready.rs:35`, `:40` at v1.3.1). `orpus team init` keeps existing role files, so the update is by hand (v1.3.1 CHANGELOG, #468). Orpus #468 is text only: the 1.3.1 rule comes from ADR-0038 decision 16 of the orpus project, amended on 2026-12-28.

A `full` grant on `main` without `deny_paths` is in force until 2027-01-06T02:26Z (`dlg-5fcfdf0a` in `delegations.jsonl` on `tallybook/ledger`, per the oracle critique). Today's files still say the owner's no-exception rules, but the gate already lets that grant cover PRs that change `.orpus/`: #3 and #4 changed `.orpus/protocol/process-contract.md` and were merged as owner-review PRs under it (oracle critique, answer 4).

### The four 1.3.1 lines in plain words

1. **Lead step 4** (`.orpus/team/lead.md:40`). An `owner:` line goes to the owner unless step 6 lets the lead merge the PR. Under a `full` grant the lead may also merge a docs-branch PR with a rule-file `owner:` line or a `review:` line.
2. **Lead step 6** (`.orpus/team/lead.md:48`). Under a `full` grant that covers the PR, the lead merges it without asking the owner, after a SHIP by an independent reviewer on another model, green CI and `orpus check <n> --merger`. That includes any owner-review PR and docs-branch PRs that add or change an ADR or change `AGENTS.md`, `CLAUDE.md` or `.github/`. A report that does not say whether an ADR changed no longer sends the PR to the owner by itself. Grants, confirms, binaries, release publishing, `--override-eval-fail` and a weakened contract on an owner-review PR stay the owner's. Merging decides nothing.
3. **Lead Reports** (`.orpus/team/lead.md:56`). An owner Item only for a ready owner-review PR that the lead may not merge.
4. **Reviewer Reports** (`.orpus/team/roles/reviewer.md:38`). The owner-only rules for ADR changes and for `AGENTS.md`, `CLAUDE.md` and `.github/` apply only without a `full` grant. Under one, the reviewer states whether each ADR change only records the owner's decision.

**Parts with no effect today.** The docs-branch, ADR and `CLAUDE.md` parts have no target: origin has no `tallybook/docs` branch (ran: `git ls-remote --heads origin`), there is no `docs/adr/` and no `CLAUDE.md`, and the grant in force names only `main`. They become active if someone creates that branch, that folder or that file.

## Tallybook's insertions: exact text and places

Each insertion is a whole sentence or a whole bullet after a fixed anchor of the file. No word of a template sentence changes.

### `.orpus/team/lead.md`

**The full statement**, a new bullet of "May not", directly after the bullet "- Merge an owner-review PR: one that changes `.orpus/`, `.github/`, `.claude/`, …" (line 27 today):

> - Merge a PR that adds, changes, renames or deletes a file under `.orpus/` or `.claude/`. In this repository the owner merges it under every grant, a `full` grant included, and this rule comes before every other line of this file. The gate does not hold it: a `merge:`, `ready:`, `owner:` or `review:` line, or a passing `cd <checkout> && orpus check <n> --merger`, does not make the PR yours. Before each merge, list the PR's files, old names included: `cd <checkout> && gh api --paginate 'repos/{owner}/{repo}/pulls/<n>/files' --jq '.[] | .filename, (.previous_filename // empty)'`. When a name starts with `.orpus/` or `.claude/`, or the list cannot be read, merge nothing for that PR.

**The short sentence**, byte for byte the same at five places:

> A PR that changes a file under `.orpus/` or `.claude/` is the owner's to merge under every grant (see "May not").

1. Step 4, after the sentence that ends "…whose routes are in step 6."
2. Step 6, after its first sentence, which ends "…because the registered lead merges a PR after a SHIP when a grant covers it."
3. Step 6, after the sentence that ends "…whatever its `owner:` or `review:` line of step 4 says."
4. Step 6, after its last sentence, which ends "…and the `merge:` lines of step 2 show whether one does."
5. The second Reports bullet, after "…for each owner-review PR that is ready and that you may not merge." This bullet already asks for an owner Item for a ready PR the lead may not merge, which covers the exception. The short sentence does not ask for an Item on every run, so the Reports bullet decides when an Item is due.

**The two conditions**, in step 6 directly after short sentence 3:

> Two more conditions hold for every merge of yours, and no command checks them. First, a fresh oracle critique, by a session that did not write, test, review or lead the PR, has judged the head you merge, and its must-fix items are closed. Second, a product change was approved by the owner before the work, and the PR body names where: the approved plan, spec or prototype, or the owner's answer. What departs from them needs an answer of its own, and a lead default in `docs/context.md` is not an approval. When one is missing, merge nothing for that PR; for a missing answer, open an Item for the owner.

Two parts of this text are readings, not the owner's words. **The owner confirms both by merging this PR.**
- The definition of "fresh" ("by a session that did not write, test, review or lead the PR") is the oracle's wording.
- The second condition is the lead's reading of "product changes are asked before the work". It differs from the critique's text ("a requirement or decision in `docs/`"), because that text would ask the owner about every row added to `docs/context.md`, lead defaults included, and said nothing about work the owner had already approved in a plan.

**Weakened contracts**, directly after the two conditions:

> A weakened contract is the owner's on every PR.

### `.orpus/team/roles/reviewer.md`

In the `docs/adr/` bullet, after the sentence that ends "…with green checks and `orpus check <n> --merger` showing that the grant covers it.":

> That does not include a PR that changes a file under `.orpus/` or `.claude/`, which the owner merges.

A new Reports bullet after the `docs/adr/` bullet:

> - When a PR changes a file under `.orpus/` or `.claude/`, say so in the verdict report: in this repository the owner merges such a PR under every grant, a `full` grant included, and the gate does not hold that rule.

### `.orpus/protocol/process-contract.md`

After its last sentence, "…owner-review PRs are merged by the owner, unless a grant given with `--owner-review` covers them.", on the same line:

> A PR that changes a file under `.orpus/` or `.claude/` is merged by the owner under every grant.

### `docs/context.md`

A new row of the first decision log, after the row "Owner decision · 2026-12-30 | No APK is published on GitHub …":

> | Owner decision · 2026-12-31 | Passed on by the coordinating agent. While a `full` merge grant is in force, the lead may merge owner-review PRs without asking the owner, except a PR that changes any file in `.orpus/` or `.claude/`, which the owner merges. Each such merge still needs a reviewer SHIP, green CI, a passing `orpus check` and a fresh oracle critique of the head, and a product change is asked before the work. Granting rights, overriding a failed criterion, merging a weakened contract and releasing stay with the owner. The rule is in `.orpus/team/lead.md`; the gate does not hold the exception until each `full` grant denies those paths. |

`docs/context.md:21` says the coordinating agent "approves proposals and merges, each time after an independent critique"; the new row records the exception and the conditions next to it.

## The gate and the grant

`orpus merge` 1.3.1 does not hold the exception under a `full` grant. The trust-core refusals ("changes X, which is in the trust core; only the owner merges it") cover `.orpus/` and `.claude/`. `merger_read` adds them only when the grant level is `Standard` (`src/merge/delegate.rs:1682-1691` at v1.3.1). `.orpus/config.toml` has no key that limits a `full` grant by path: `chain.trust_core` binds only a standard grant (`src/merge/delegate.rs:1682-1688`).

The gate does not hold the rule until every `full` grant in force has `--deny-paths '.orpus/' --deny-paths '.claude/' --deny-paths '**/.claude/**'`, each pattern with its own flag; its `deny_paths` in `delegations.jsonl` on `tallybook/ledger` must then read `[".orpus/",".claude/","**/.claude/**"]` (`orpus delegate show` cannot tell a comma-joined value from three). That is asked of the owner outside this PR.

## Tallybook's own edits, the next upgrade and undo

After this change, Tallybook's own edits are:
- `lead.md` writes `orpus/docs` as `tallybook/docs` (13 places);
- `reviewer.md` has the header `# Role reviewer (kind reviewer)` and fills `{{docs-branch}}` as `tallybook/docs` (2 places);
- the insertions above: the "May not" bullet, the short sentence at five places, the two conditions and the weakened-contract sentence in `lead.md`; two insertions in `reviewer.md`; one in `process-contract.md`.

`orpus team init` never overwrites an existing role file, so an upgrade is always by hand. Once this change is archived, nothing runs its criteria or its spec again. They are no safeguard for a later upgrade; the upgrade's own contract must carry the checks again. The digests therefore stay in the criteria only, not in the spec.

**Undo.** At once: `orpus delegate revoke <id>` (or `--all`) stops the lead's merges; any session may run it. Then a PR that reverts this commit, which the owner merges because it changes `.orpus/`. The lead reads its file from the default branch at the start of each run, so the old text applies from its next run. A merge already made is not undone.

**Next upgrade.** Before replacing a role file, list Tallybook's own lines: render the old template with the name edits and `diff` it against the file. Put the "May not" bullet back first, then the short sentence at each place where the new text lets the lead merge. The upgrade's own contract must carry the exception criterion again. The upgrade changes `.orpus/`, so the owner merges it and sees that diff.

## Requirements

### Problem Statement
The lead and reviewer role files follow orpus 1.3.0 while the tool is 1.3.1, and none of the repository's rule texts states the owner's decision of 2026-12-31: its exception for `.orpus/` and `.claude/`, which the gate does not hold under a `full` grant, and its two conditions.

### Target Users
The owner, who merges every PR that changes `.orpus/` or `.claude/`; the lead and reviewer sessions, which read these files from `main`.

### User Stories
1. As a lead, I want my loop to state the 1.3.1 merge rule so that what I read matches what `orpus team next` prints.
2. As the owner, I want the exception stated in full once and in the same short sentence at every other place that lets the lead merge, so that a lead that reads one place alone cannot merge a PR that changes `.orpus/` or `.claude/`.
3. As the owner, I want the oracle critique and the product-change rule in the step where the lead merges, so that the lead's rules are no wider than my decision.
4. As a reviewer, I want my brief to take the two folders out of the full-grant rule and to ask me to name such a change in my verdict.
5. As a later reader, I want the decision in `docs/context.md` and the process contract to agree with the lead's file.
6. As the owner, I want Tallybook's older edits kept and nothing else changed.

### Success Criteria
- [ ] `lead.md`, `reviewer.md` and `process-contract.md` match the digests in `criteria.draft.json`
- [ ] Each of the four 1.3.1 lines is present
- [ ] The "May not" bullet is in the "May not" section word for word; the short sentence stands exactly once in step 4, three times in step 6 and once in Reports; the reviewer and protocol sentences are there word for word
- [ ] Step 6 holds the two conditions and the weakened-contract sentence word for word
- [ ] `docs/context.md` holds the 2026-12-31 row word for word
- [ ] Tallybook's older edits are kept
- [ ] The PR changes exactly the four named files, apart from this change's dev-workflow files
- [ ] The PR naming job is green

### Constraints
- The four v1.3.1 lines are taken over byte for byte with `tallybook/docs`; the parts with no effect too (lead default, not an owner decision).
- The exception: one full statement in "May not" and one identical short sentence at five places (lead decision on the oracle's answer 2).
- The texts of the oracle critique for M1, M2, M3 and S7 are used as written (lead decision).
- No extra notice to the owner before a merge (lead default, not an owner decision).
- No change to `.orpus/config.toml`, hooks, `.dev/config.yaml`, `AGENTS.md`, other docs, code or any grant.

### Open Questions
- None. The grant's `deny_paths` are asked of the owner outside this PR (see "The gate and the grant").

## Scope

### In Scope

- `.orpus/team/lead.md`: the three 1.3.1 lines and the insertions above.
- `.orpus/team/roles/reviewer.md`: the 1.3.1 line and the two insertions above.
- `.orpus/protocol/process-contract.md`: one sentence.
- `docs/context.md`: one decision row.

### Out of Scope

- `.orpus/config.toml`: it has `[team.roles.*]` tables (lines 8 to 20) but no `rules_pin` and no `rules_repo`, so no digest of these files is pinned; no key of it can hold the exception.
- Hooks, `.dev/config.yaml`, code and any grant.
- `AGENTS.md`, `.orpus/team/roles/lead.md`, `SOUL.md`, `dev.md`, `tester.md`, `handoff.md`: they do not contradict the rule (oracle critique, answer 5).
- `.orpus/protocol/criteria-standard.md:33`: it repeats "unless a grant given with `--owner-review` covers it" for pinned test files; it is harmless once the "May not" bullet is in.
- Creating a `tallybook/docs` branch, a `docs/adr/` folder or a `CLAUDE.md`.

## Affected Areas

| Area | Impact |
|------|--------|
| `.orpus/team/lead.md` | 1.3.1 lines; under a `full` grant the lead merges owner-review PRs without asking, except `.orpus/` and `.claude/`, and only after an oracle critique and, for product changes, the owner's prior answer |
| `.orpus/team/roles/reviewer.md` | 1.3.1 line; the two folders taken out of the full-grant rule; the verdict names such a change |
| `.orpus/protocol/process-contract.md` | The protocol agrees with the exception |
| `docs/context.md` | The decision is recorded |

No digest of these files is pinned: `.orpus/config.toml` has no `rules_pin` and no `rules_repo`, `orpus team brief` hashes nothing, and a contract pins a hash only for the `ref` of a `test` criterion (`.orpus/protocol/criteria-standard.md:31-33`).

## Dependencies

- orpus 1.3.1 installed (it is).
- The owner merges this PR: it changes `.orpus/`.

## Risks

| Risk | Mitigation |
|------|------------|
| Under a `full` grant the lead merges a PR that changes `.orpus/` or `.claude/`, because the gate allows it | The "May not" bullet says the rule comes before every other line and that no passing line or check makes the PR the lead's; the short sentence at each other place; the file-list command with old names; the reviewer's verdict. The grant patterns, asked outside this PR, would let the gate hold it too |
| The lead merges a change to the CI that produces its own "green CI" | Stated to the owner in the Summary; the fresh oracle critique is required before every such merge |
| A product decision lands without the owner | The second condition in step 6: the owner approved the change before the work, the PR body names where, a departure needs its own answer, and a lead default is no approval |
| The `gh api` file list fails for a lead session | Tried from the lead session on a merged PR (2026-12-31): it works and the hook allows it. The bullet still says to merge nothing when the list cannot be read |
| A later upgrade drops the exception | The upgrade text above; the upgrade's own contract carries the criterion |
| A copy loses or changes a byte | Digest criteria |

## Decision Rationale (WHY)

### Why one full statement plus one identical short sentence?

**Context:** the first draft had five different wordings and missed the "May not" bullet, the one place that named both folders in a merge permission (oracle M1).
**Decision:** one full statement in "May not", which says how to find the files and that it overrides every other line, and one identical short sentence at each other place that lets the lead merge.
**Alternatives:**
- (a) Five wordings. Not chosen: they can drift apart, and they missed a place.
- (b) A reference with no content ("see May not"). Not chosen: it fails a lead that reads one step; the short sentence carries the rule itself.
- (c) Rely on `.orpus/config.toml`. Not possible: no key binds a `full` grant by path.
**Trade-offs:** the rule appears six times in `lead.md`; the files carry docs-branch and ADR text with no target today.
