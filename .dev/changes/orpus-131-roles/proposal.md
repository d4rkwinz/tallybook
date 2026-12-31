# Proposal: Bring the lead and reviewer role files to the orpus 1.3.1 templates, with Tallybook's exception for .orpus/ and .claude/

**Status**: draft

## Summary

**This change widens what the lead may merge: under a grant of level `full` that covers a PR, the lead merges owner-review PRs without asking the owner and without an owner Item first, after a SHIP by a reviewer on another model, green CI and `orpus check <n> --merger`. The exception is any PR that changes a file under `.orpus/` or `.claude/`: the owner merges those under every grant. The gate does not hold that exception; the lead does.**

The change takes the four lines that orpus 1.3.1 changed in its templates over into `.orpus/team/lead.md` (steps 4 and 6 and the second Reports bullet) and `.orpus/team/roles/reviewer.md` (the `docs/adr/` Reports bullet). It keeps Tallybook's earlier edits (`tallybook/docs`, the reviewer header) and adds a new Tallybook edit: five sentences in `lead.md` and one bullet in `reviewer.md` that state the owner's exception for `.orpus/` and `.claude/`.

**This PR changes files under `.orpus/`, so the owner merges it**, by the exception it adds and because orpus treats `.orpus/` as owner-review in every repository (`src/gate/models.rs:506` at v1.3.1).

## Motivation

Tallybook runs orpus 1.3.1 (ran: `orpus --version`), but its lead and reviewer role files follow the 1.3.0 templates, so a lead and a reviewer read rules that differ from what the tool says. The installed `orpus team next` already prints the 1.3.1 `owner:` and `review:` lines (`src/team/next_ready.rs:35`, `:40` at v1.3.1). `orpus team init` keeps existing role files, so the update is by hand (v1.3.1 CHANGELOG, #468).

The 1.3.1 rule comes from ADR-0038 decision 16 of the orpus project, amended by the orpus owner on 2026-12-28. Orpus #468 states it in the templates and is text only.

**The Tallybook owner's decision of 2026-12-31** (passed on by the coordinating agent): while a full merge grant is in force, the lead may merge owner-review PRs without asking the owner, except any PR that changes a file under `.orpus/` or `.claude/`; those PRs the owner merges. Still required: a SHIP, green CI, `orpus check` and the oracle of the handbook. Unchanged: product changes are asked before the work; grants, `--override-eval-fail`, weakened contracts and releases stay the owner's only. The owner also answered the three questions of the first draft: take the parts with no effect over as the template has them; the owner adopts the rule with the exception; no extra notice before a merge.

### The four 1.3.1 lines in plain words

1. **Lead step 4** (`.orpus/team/lead.md:40`). Before: every `owner:` line of `orpus team next` meant "open an Item for the owner", and the only exception to "merge only what a `merge:` line names" was a plain PR into the docs branch. After: an `owner:` line goes to the owner unless step 6 lets the lead merge the PR. The exceptions add a docs-branch PR with a `review:` line that step 6 allows. Under a `full` grant they also add a docs-branch PR with a rule-file `owner:` line or a `review:` line.
2. **Lead step 6** (`.orpus/team/lead.md:48`). Before: a docs-branch PR that changed `AGENTS.md`, `CLAUDE.md` or `.github/` was the owner's "with no exception", and so was a PR that added or changed an ADR (a record PR excepted). After: under a `full` grant that covers the PR, the lead merges it without asking the owner. It needs a SHIP by an independent reviewer on another model, green CI and `orpus check <n> --merger`. This covers any owner-review PR and those docs-branch PRs. A report that does not say whether an ADR changed no longer sends the PR to the owner by itself. These stay the owner's: grants, confirms, binaries, release publishing, `--override-eval-fail` and a weakened contract on an owner-review PR. Merging decides nothing.
3. **Lead Reports** (`.orpus/team/lead.md:56`). Before: an owner Item for each ready owner-review PR. After: an Item only for a ready owner-review PR that the lead may not merge.
4. **Reviewer Reports** (`.orpus/team/roles/reviewer.md:38`). Before: the owner-only rules for ADR changes and for `AGENTS.md`, `CLAUDE.md` and `.github/` applied with no exception. After: they apply only without a `full` grant. Under one, the reviewer states whether each ADR change only records what the owner decided, and whether the PR body quotes those words.

### The Tallybook exception: the exact new text

Every insertion is a whole sentence or a whole bullet placed after a fixed anchor of the template. No word of a template sentence changes. Each one names both directories with the same phrase, `a file under `.orpus/` or `.claude/``.

`.orpus/team/lead.md`, step 4, after the sentence that ends "…whose routes are in step 6.":

> In this repository a PR that changes a file under `.orpus/` or `.claude/` is the owner's to merge under every grant, a `full` grant included, whatever line names it: merge nothing for it, and open an Item for the owner that names the PR.

`.orpus/team/lead.md`, step 6, after its first sentence, which ends "…because the registered lead merges a PR after a SHIP when a grant covers it.":

> Never merge a PR that changes a file under `.orpus/` or `.claude/`: in this repository the owner merges it under every grant, a `full` grant included, even when a `merge:` line names it and `cd <checkout> && orpus check <n> --merger` passes, because the gate does not hold this rule; open an Item for the owner that names the PR.

`.orpus/team/lead.md`, step 6, after the sentence that ends "…whatever its `owner:` or `review:` line of step 4 says.":

> It does not include a PR that changes a file under `.orpus/` or `.claude/`, which the owner merges.

`.orpus/team/lead.md`, step 6, after its last sentence, which ends "…and the `merge:` lines of step 2 show whether one does.":

> A PR that changes a file under `.orpus/` or `.claude/` stays the owner's even then.

`.orpus/team/lead.md`, second Reports bullet, after "…and for each owner-review PR that is ready and that you may not merge.":

> That includes every ready PR that changes a file under `.orpus/` or `.claude/`, under every grant.

`.orpus/team/roles/reviewer.md`, a new Reports bullet after the `docs/adr/` bullet:

> - When a PR changes a file under `.orpus/` or `.claude/`, say so in the verdict report: in this repository the owner merges such a PR under every grant, a `full` grant included, and the gate does not hold that rule.

**The Reports line.** The 1.3.1 bullet already asks for an owner Item for "each owner-review PR that is ready and that you may not merge". With the exception in steps 4 and 6, a ready PR that changes `.orpus/` or `.claude/` is such a PR: orpus always treats both folders as owner-review, and the lead may not merge it. So the bullet covers the exception as written. The added sentence only names the case, so that a reader of the Reports line alone does not miss it. The way to the owner stays "an Item" as the file says today. The file does not name the coordinating agent.

**The reviewer bullet (recommended).** The gate cannot see the exception, and under a `full` grant `orpus check <n> --merger` prints no trust-core line for these folders (see "Does the tool enforce it?"). A one-sentence bullet in the verdict report gives the lead a second signal, next to the changed-file list it reads itself. This is the smallest text that does it. Without the bullet the reviewer digest would be `b2896d81e57f362548ccf62c084d2c3560f99fdbf0357a3b4476ad3d238dd8df` (the plain 1.3.1 rendering).

### A Tallybook edit on top of the template, and how an upgrade keeps it

Tallybook's own edits of the template after this change:
- (a) `lead.md`: `orpus/docs` written as `tallybook/docs` (13 places);
- (b) `reviewer.md`: the header `# Role reviewer (kind reviewer)` and a blank line;
- (c) `reviewer.md`: `{{docs-branch}}` filled as `tallybook/docs` (2 places);
- (d) **new**: the five exception sentences in `lead.md` and the exception bullet in `reviewer.md` above.

Edits (a) to (c) were already there; (d) is the owner's decision of 2026-12-31.

How the next template upgrade keeps (d):
- `orpus team init` never overwrites an existing role file (v1.3.1 CHANGELOG), so an upgrade is always by hand.
- Render the new template with (a) to (c), then insert each sentence of (d) after the same anchor. If the new template moves or rewords an anchor, put the sentence at each place where the new text lets the lead merge an owner-review PR without asking.
- Recompute both digests.
- The criterion `orpus-claude-exception-everywhere` and the spec requirement "Tallybook exception for .orpus/ and .claude/" (`.dev/specs/team-rules/spec.md` after archive) carry over unchanged. A new revision that drops a sentence fails them.
- Because (d) is made only of whole sentences, `diff` of the rendered template against the file shows exactly the six insertions.

### Does the tool enforce the exception?

**No. Under a `full` grant, `orpus merge` 1.3.1 does not hold it; the lead holds it.**

- For an owner-review PR, `merger_read` computes the trust-core lines (`src/merge/delegate.rs:1647-1650` at v1.3.1). These are the "changes X, which is in the trust core; only the owner merges it" refusals.
- They cover `.orpus/`, `.github/`, `.claude/` (any `.claude` path segment), the root agent files, symbolic links and `chain.trust_core` (`src/gate/delegation.rs:494-512`, `:564-571`).
- The function adds them to the merge failures only when the opted-in level is `Standard` (`src/merge/delegate.rs:1682-1691`). At level `Full` they are not added. So a full grant that covers the PR lets `orpus merge` merge a PR that changes `.orpus/` or `.claude/`.

**`.orpus/config.toml` has no setting that holds it under a `full` grant.**
- `chain.trust_core` binds only a standard grant (`src/merge/delegate.rs:1682-1688`).
- `chain.owner_review` only marks PRs as owner-review, and a full grant covers those.
- No other key of the config schema (`src/gate/config.rs:405-480`) limits a full grant by path.

**What could hold it is the grant itself.** A grant's scope has `deny_paths` (`src/gate/delegation.rs:97`), set with `orpus delegate grant --deny-paths` (`src/merge/delegate.rs:164`, `:249`). A grant whose denied paths match a changed file is dropped from the owner-review opt-in (`src/gate/delegation.rs:799`). It also gives a merger failure "… matches its denied paths" (`src/gate/delegation.rs:694-707`, `:840`). Only the owner gives grants, so this is the owner's choice; it is Open Question 1. I could not read the help of `orpus delegate grant`: the session hook refuses that command for a dev, `--help` included.

### What has no effect in Tallybook today

These parts have no effect, and the owner decided to take them over as the template has them:
- every docs-branch part: origin has no `tallybook/docs` branch (ran: `git ls-remote --heads origin`);
- every ADR part: there is no `docs/adr/` (ran: `ls docs/adr`);
- `CLAUDE.md`: there is no such file (ran: `ls CLAUDE.md`).

What takes effect: lines 2 and 3 for owner-review PRs into `main` under a `full` grant. In Tallybook these are `prototype/`, `.dev/config.yaml`, the four core docs (`.orpus/config.toml:24`), `.github/` and the root agent files such as `AGENTS.md`. The exception adds that `.orpus/` and `.claude/` stay with the owner.

## Requirements

### Problem Statement
`.orpus/team/lead.md` and `.orpus/team/roles/reviewer.md` follow the orpus 1.3.0 templates while the tool is 1.3.1. They must also carry the owner's exception for `.orpus/` and `.claude/`, which the gate does not hold under a `full` grant.

### Target Users
The owner, who merges every PR that changes `.orpus/` or `.claude/`; the lead and reviewer sessions, which read these files from `main`.

### User Stories
1. As a lead, I want my loop to state the 1.3.1 merge rule so that what I read matches what `orpus team next` prints.
2. As the owner, I want every place that lets the lead merge an owner-review PR without asking to say that a PR changing `.orpus/` or `.claude/` is mine, so that a lead that reads one place alone cannot merge such a PR under a `full` grant.
3. As a reviewer, I want my brief to tell me to name a change under `.orpus/` or `.claude/` in my verdict, so that the lead gets a signal the gate does not give.
4. As the owner, I want Tallybook's older edits kept and nothing else changed, so that the only change I review is the four lines and the exception.

### Success Criteria
- [ ] `shasum -a 256 .orpus/team/lead.md` prints `a2e161e4257b6a58424afa67b15c8906be23be77c948f5d7146bf74f53094177`
- [ ] `shasum -a 256 .orpus/team/roles/reviewer.md` prints `c57d244e937ae2b8887b628ddc842733abb023f36b82539ebe819da6fa717058`
- [ ] Each of the four 1.3.1 lines is present
- [ ] The exception phrase naming both `.orpus/` and `.claude/` is in step 4, three times in step 6, in the Reports bullet and in the reviewer bullet
- [ ] `lead.md` names `tallybook/docs` 13 times and `reviewer.md` 2 times, neither names `orpus/docs` or `{{docs-branch}}`, and `reviewer.md` keeps its header
- [ ] The PR changes no file outside the two role files and this change's dev-workflow files
- [ ] The PR naming job is green

### Constraints
- The four v1.3.1 lines are taken over byte for byte, with `orpus/docs` and `{{docs-branch}}` written as `tallybook/docs` (`.orpus/team/lead.md:40`, `.orpus/team/roles/reviewer.md:38`); the parts with no effect are taken over too (owner, 2026-12-31).
- The exception is added as whole sentences after fixed anchors, without a change to a template sentence (owner, 2026-12-31, the exception; delegated: the placement and the wording).
- No extra notice to the owner before a merge (owner, 2026-12-31).
- The reviewer header `# Role reviewer (kind reviewer)` stays (`.orpus/team/roles/reviewer.md:1`).
- No change to `.orpus/config.toml`, protocol files, hooks, `.dev/config.yaml`, `AGENTS.md`, docs or code; no grant setting is changed.

### Open Questions
- **1. Should the owner's full grants deny `.orpus/` and `.claude/`, so that the gate holds the exception?** `orpus merge` refuses a PR whose changed file matches a grant's `deny_paths` (`src/gate/delegation.rs:694-707`, `:799`). Recommendation: yes. Give each full grant `--deny-paths '.orpus/,.claude/,**/.claude/**'`, because `.claude/` as a glob matches only the root folder (`src/gate/delegation.rs:468-474`). The text in the role files stays either way. I did not check the exact flag syntax, because the hook refuses `orpus delegate grant --help` for a dev.
  - If yes: the owner adds the denied paths when giving or renewing a full grant; no repository file changes.
  - If no: the rule rests on the lead and the reviewer report alone.
- **2. Does ".claude/" mean only the root folder, or every `.claude` folder in the tree?** Orpus counts any `.claude` path segment as trust core (`src/gate/delegation.rs:511`), but the owner wrote `.claude/`. Recommendation: the root folder, as written. Tallybook tracks only `.claude/settings.json` at the root (ran: `git ls-files | grep '\.claude/'`).
  - If every folder: the sentences say "a file under `.orpus/` or in a `.claude/` folder", and the digests and the criterion change.
- **3. Take the reviewer bullet?** Recommendation: yes, as written. It is one sentence, and it is the only signal besides the lead's own reading.
  - If no: the reviewer digest is `b2896d81e57f362548ccf62c084d2c3560f99fdbf0357a3b4476ad3d238dd8df`, and the reviewer part of `orpus-claude-exception-everywhere` is dropped.
- **4. What is "the oracle of the handbook" that the owner's decision names as still required?** No Tallybook file names an oracle or a handbook (searched: `grep -rni 'oracle\|handbook'` in `.orpus`, `AGENTS.md`, `docs`, `README.md`, `.dev/project.md`). The 1.3.1 text already requires a SHIP by an independent reviewer on another model. Recommendation: if the oracle is a step of its own, write it into the lead loop in a separate change; this change does not add it.

## Scope

### In Scope

- `.orpus/team/lead.md`: step 4, step 6 and the second Reports bullet become the v1.3.1 lines with `tallybook/docs`, plus the five exception sentences.
- `.orpus/team/roles/reviewer.md`: the `docs/adr/` Reports bullet becomes the v1.3.1 line with `tallybook/docs`, plus the exception bullet.

### Out of Scope

- `.orpus/config.toml`, hooks, `.dev/config.yaml`, code, and any grant (Open Question 1 is the owner's).
- `.orpus/protocol/*`: `process-contract.md:32` already agrees ("owner-review PRs are merged by the owner, unless a grant given with `--owner-review` covers them").
- `AGENTS.md`: its Orpus section says only that the lead merges under a grant (`AGENTS.md:26`).
- `.orpus/team/roles/lead.md` and `.orpus/team/bots/lead/SOUL.md`: they only point to `lead.md`.
- `docs/`, `README.md`: none repeats the old rule (searched: `grep -rn "no exception\|owner's to merge\|owner-review PR that is ready"`).
- Creating a `tallybook/docs` branch or a `docs/adr/` folder.
- Separate change: the oracle step, if Open Question 4 asks for one.

## Affected Areas

| Area | Impact |
|------|--------|
| `.orpus/team/lead.md` | Three lines replaced by their 1.3.1 text, with five exception sentences inserted. Under a `full` grant the lead merges owner-review PRs without an owner Item, except PRs that change `.orpus/` or `.claude/` |
| `.orpus/team/roles/reviewer.md` | One line replaced by its 1.3.1 text, and one bullet added: the verdict names a change under `.orpus/` or `.claude/` |
| Lead and reviewer sessions | Read the new text from `main` after the merge |

No digest of these files is pinned: `.orpus/config.toml` has no `[team]` table (no `rules_pin`, no `rules_repo`), `orpus team brief` hashes nothing, and a contract pins a hash only for the `ref` of a `test` criterion (`.orpus/protocol/criteria-standard.md:31-33`).

## Dependencies

- orpus 1.3.1 installed (it is).
- The owner merges this PR: it changes `.orpus/`.

## Risks

| Risk | Mitigation |
|------|------------|
| A lead under a `full` grant merges a PR that changes `.orpus/` or `.claude/`, because the gate allows it | The exception sits at every place that lets the lead merge an owner-review PR without asking, and the reviewer's verdict names the change. Open Question 1 would let the gate refuse it as well |
| The owner merges the wider rule without noticing it | The Summary states both the widening and the exception first; the PR body repeats them |
| A later upgrade drops the exception | Upgrade steps above; the criterion and the spec requirement fail when one sentence is missing |
| A copy loses a Tallybook edit or changes another byte | `tallybook-edits-kept` and the digest criteria |

## Decision Rationale (WHY)

### Why the 1.3.1 lines verbatim, plus whole inserted sentences?

**Context:** the role files lag the tool by one template revision. The owner adopted the wider rule with an exception that the gate does not hold.
**Decision:** take the four lines over byte for byte and insert the exception as whole sentences after fixed anchors, at each place that lets the lead merge an owner-review PR without asking. Pin each result by its SHA-256.
**Alternatives:**
- (a) Reword the template sentences to carry the exception. Not chosen: each upgrade would have to merge wording by hand, and the diff against the template would no longer show the edit plainly.
- (b) One exception sentence only, in step 6. Not chosen: a reader of step 4 or of the Reports line alone could miss it.
- (c) Hold the exception in `.orpus/config.toml`. Not possible: no key binds a `full` grant by path.
**Trade-offs:** the same rule appears six times in two files, and the files carry docs-branch and ADR text with no target today.
