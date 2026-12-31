# Team Rules Specification

## Purpose

The Orpus team rule files that the lead and reviewer sessions read from `main`: they follow the orpus 1.3.1 templates, keep Tallybook's own edits, and state the owner's exception for `.orpus/` and `.claude/` and the owner's conditions for a lead merge.

## Requirements

### Requirement: Lead loop follows the orpus 1.3.1 template
The system SHALL keep `.orpus/team/lead.md` equal to the orpus v1.3.1 `templates/lead.md` with every `orpus/docs` written as `tallybook/docs` and only the Tallybook insertions of the requirements below added as whole sentences or bullets after fixed anchors, so that its step 4, its step 6 and its second Reports bullet state the 1.3.1 lead merge rule and no template sentence is changed.

#### Scenario: The three changed lines of the lead loop are present
- WHEN a reader opens `.orpus/team/lead.md` on the head
- THEN step 4 says that an `owner:` line is for the owner unless step 6 lets the lead merge its PR
- AND step 6 says that under a `full` grant that covers the PR, listed by `orpus delegate show` as `owner-review PRs at level full`, the lead merges it without asking the owner after a SHIP by an independent reviewer on another model, with green CI and `orpus check <n> --merger` showing the grant covers it
- AND the second Reports bullet asks for an owner Item for an owner-review PR that is ready and that the lead may not merge

#### Scenario: Another change fails
- WHEN any byte of the file differs from the rendered template plus the insertions
- THEN the digest criterion of the change fails

### Requirement: Reviewer brief follows the orpus 1.3.1 template
The system SHALL keep `.orpus/team/roles/reviewer.md` equal to the orpus v1.3.1 `templates/roles/reviewer.md` with the header `# Role reviewer (kind reviewer)` and one blank line before it, every `{{docs-branch}}` written as `tallybook/docs`, and only the two insertions of the exception requirement added.

#### Scenario: The changed Reports bullet is present
- WHEN a reader opens `.orpus/team/roles/reviewer.md` on the head
- THEN the `docs/adr/` bullet says that a PR that adds an ADR or changes an ADR decision or Status is the owner's to merge only without a `full` grant that covers the PR

### Requirement: Tallybook exception for .orpus/ and .claude/
The system SHALL state that a PR that changes a file under `.orpus/` or `.claude/` is the owner's to merge under every grant, a `full` grant included, as follows:
- once in full, as a bullet of the "May not" section of `lead.md` that also covers adding, renaming and deleting, says that the rule comes before every other line, says that no `merge:`, `ready:`, `owner:` or `review:` line and no passing `orpus check <n> --merger` makes the PR the lead's, and gives the command that lists the PR's files with old names;
- in one identical short sentence that points to "May not": once in step 4, three times in step 6 (after its first sentence, after the full-grant "That includes" sentence and after its last sentence), and once in the second Reports bullet;
- in `reviewer.md`, one sentence that takes the two folders out of the full-grant rule and one bullet that asks the reviewer to name such a change in the verdict;
- in `.orpus/protocol/process-contract.md`, one sentence.

#### Scenario: The exception is at every place
- WHEN the files are read on the head
- THEN the "May not" bullet is in the "May not" section word for word
- AND the short sentence stands word for word exactly once in step 4, exactly three times in step 6 and exactly once in the Reports bullet
- AND the reviewer sentence, the reviewer bullet and the process-contract sentence are there word for word

#### Scenario: A missing or inverted statement fails
- WHEN one statement is missing, names only one of the two folders, is moved out of "May not", or is inverted (for example "is the owner's to merge" written as "is yours to merge", or "merge nothing for that PR" written as "merge that PR")
- THEN the exception criterion fails

### Requirement: The owner's conditions in step 6
The system SHALL state in step 6 of `lead.md`, after the short sentence that follows the full-grant "That includes" sentence, the two conditions that no command checks: a fresh oracle critique, by a session that did not write, test, review or lead the PR, has judged the head and its must-fix items are closed; and a product change was approved by the owner before the work, with the PR body naming where (the approved plan, spec or prototype, or the owner's answer), a departure from them needing an answer of its own, and a lead default in `docs/context.md` being no approval. When one is missing the lead merges nothing for that PR, and for a missing answer it opens an Item for the owner. After them the system SHALL state that a weakened contract is the owner's on every PR.

#### Scenario: Conditions present
- WHEN step 6 of `lead.md` is read on the head
- THEN it holds both conditions and the weakened-contract sentence word for word

#### Scenario: A missing or inverted condition fails
- WHEN either condition, the sentence that a lead default in `docs/context.md` is not an approval, or the weakened-contract sentence is missing or inverted
- THEN the conditions criterion fails

### Requirement: The decision is recorded
The system SHALL hold in the first decision log of `docs/context.md`, after the row "Owner decision · 2026-12-30 | No APK …", a row "Owner decision · 2026-12-31" with the rule, the exception for `.orpus/` and `.claude/`, the two conditions, what stays the owner's, and the fact that the gate does not hold the exception until each `full` grant denies those paths.

#### Scenario: Row present
- WHEN `docs/context.md` is read on the head
- THEN the row is there word for word

#### Scenario: Row missing or changed
- WHEN the row is missing or says that the lead merges such a PR
- THEN the decision criterion fails

### Requirement: Tallybook's own edits are kept
The system SHALL keep, in the two role files, every edit Tallybook made of the 1.3.0 templates: the docs branch is named `tallybook/docs` everywhere (13 places in `lead.md`, 2 in `reviewer.md`), neither file names `orpus/docs` or holds `{{docs-branch}}`, and `reviewer.md` starts with the line `# Role reviewer (kind reviewer)`.

#### Scenario: Docs branch name and header kept
- WHEN the two files are read on the head
- THEN `lead.md` names `tallybook/docs` 13 times and `reviewer.md` names it 2 times
- AND neither file contains `orpus/docs` or `{{docs-branch}}`
- AND the first line of `reviewer.md` is `# Role reviewer (kind reviewer)`

#### Scenario: A lost edit fails
- WHEN a line is copied from the template with `orpus/docs` or `{{docs-branch}}` left in it, or the reviewer header is dropped
- THEN the edit check fails

### Requirement: Only the named files change
The system SHALL change, in this PR, exactly `.orpus/protocol/process-contract.md`, `.orpus/team/lead.md`, `.orpus/team/roles/reviewer.md` and `docs/context.md`, apart from this change's own dev-workflow files (`.dev/changes/orpus-131-roles/`, its archive folder and `.dev/specs/team-rules/spec.md`). The system SHALL NOT change `.orpus/config.toml`, hooks, `.dev/config.yaml`, `AGENTS.md`, other docs or code.

#### Scenario: The diff names only the four files
- WHEN the files the PR changes against `origin/main` are listed without the change's own dev-workflow files
- THEN the list is exactly the four files

#### Scenario: The branch and title follow the naming standard
- WHEN the PR is opened from `docs/orpus-131-roles`
- THEN the `naming` job of `.github/workflows/pr-naming.yml` is green on the head

#### Scenario: Another file or a missing file fails
- WHEN the PR also changes any other file, such as `AGENTS.md` or `.orpus/config.toml`, or leaves one of the four files unchanged
- THEN the scope check fails
