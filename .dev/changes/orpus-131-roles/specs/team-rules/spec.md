# Delta for Team Rules

## ADDED Requirements

### Requirement: Lead loop follows the orpus 1.3.1 template
The system SHALL keep `.orpus/team/lead.md` equal to the orpus v1.3.1 `templates/lead.md` with every `orpus/docs` written as `tallybook/docs` and the five sentences of the requirement "Tallybook exception for .orpus/ and .claude/" inserted, byte for byte, so that its step 4, its step 6 and its second Reports bullet state the lead merge rule of ADR-0038 decision 16 as amended on 2026-12-28, and no template sentence is changed.

#### Scenario: The three changed lines of the lead loop are present
- WHEN a reader opens `.orpus/team/lead.md` on the head
- THEN step 4 says that an `owner:` line is for the owner unless step 6 lets the lead merge its PR
- AND step 6 says that under a `full` grant that covers the PR, listed by `orpus delegate show` as `owner-review PRs at level full`, the lead merges it without asking the owner after a SHIP by an independent reviewer on another model, with green CI and `orpus check <n> --merger` showing the grant covers it
- AND step 6 keeps grants, confirms, binaries, release publishing, `--override-eval-fail` and a weakened contract on an owner-review PR with the owner
- AND the second Reports bullet asks for an owner Item for an owner-review PR that is ready and that the lead may not merge

#### Scenario: The file has the expected digest
- WHEN `shasum -a 256 .orpus/team/lead.md` runs on the head
- THEN it prints `a2e161e4257b6a58424afa67b15c8906be23be77c948f5d7146bf74f53094177`

#### Scenario: A missing line or another change fails
- WHEN any one of the three 1.3.1 lines or of the five exception sentences is missing or reworded, or any other byte differs
- THEN the digest differs and the check fails

### Requirement: Reviewer brief follows the orpus 1.3.1 template
The system SHALL keep `.orpus/team/roles/reviewer.md` equal to the orpus v1.3.1 `templates/roles/reviewer.md` with the header `# Role reviewer (kind reviewer)` and one blank line before it, every `{{docs-branch}}` written as `tallybook/docs`, and the exception bullet inserted after the `docs/adr/` bullet, byte for byte.

#### Scenario: The changed Reports bullet is present
- WHEN a reader opens `.orpus/team/roles/reviewer.md` on the head
- THEN the `docs/adr/` bullet says that a PR that adds an ADR or changes an ADR decision or Status is the owner's to merge only without a `full` grant that covers the PR
- AND it asks the reviewer to state whether each ADR decision or Status change only records what the owner decided and whether the PR body quotes those words

#### Scenario: The file has the expected digest
- WHEN `shasum -a 256 .orpus/team/roles/reviewer.md` runs on the head
- THEN it prints `c57d244e937ae2b8887b628ddc842733abb023f36b82539ebe819da6fa717058`

### Requirement: Tallybook exception for .orpus/ and .claude/
The system SHALL state, at every place of the role files that lets the lead merge an owner-review PR without asking, that a PR that changes a file under `.orpus/` or `.claude/` is the owner's to merge under every grant, a `full` grant included: one sentence in lead step 4, three in lead step 6 (after its first sentence, after the full-grant "That includes" sentence and after its last sentence), one in the lead's second Reports bullet, and one Reports bullet in `reviewer.md` that tells the reviewer to name such a change in the verdict report. Each names both directories with the phrase "a file under `.orpus/` or `.claude/`". The text SHALL say that the gate does not hold this rule.

#### Scenario: The exception is at every place
- WHEN the two files are read on the head
- THEN the phrase "a file under `.orpus/` or `.claude/`" is at least once in lead step 4, at least three times in lead step 6, at least once in the Reports bullet that asks for an owner Item, and in the reviewer bullet that starts "- When a PR changes a file under"

#### Scenario: A directory or a place is missing
- WHEN one sentence of the exception is missing, or one sentence names only `.orpus/` or only `.claude/`
- THEN the exception check fails

### Requirement: Tallybook's own edits are kept
The system SHALL keep, in the two files, every edit Tallybook made of the 1.3.0 templates: the docs branch is named `tallybook/docs` everywhere (13 places in `lead.md`, 2 in `reviewer.md`), neither file names `orpus/docs` or holds `{{docs-branch}}`, and `reviewer.md` starts with the line `# Role reviewer (kind reviewer)`.

#### Scenario: Docs branch name and header kept
- WHEN the two files are read on the head
- THEN `lead.md` names `tallybook/docs` 13 times and `reviewer.md` names it 2 times
- AND neither file contains `orpus/docs` or `{{docs-branch}}`
- AND the first line of `reviewer.md` is `# Role reviewer (kind reviewer)`

#### Scenario: A lost edit fails
- WHEN a new line is copied from the template with `orpus/docs` or `{{docs-branch}}` left in it, or the reviewer header is dropped
- THEN the edit check fails

### Requirement: Only the two role files change
The system SHALL change, in this PR, no file outside `.orpus/team/lead.md`, `.orpus/team/roles/reviewer.md` and this change's own dev-workflow files (`.dev/changes/orpus-131-roles/`, its archive folder and `.dev/specs/team-rules/spec.md`). The system SHALL NOT change `.orpus/config.toml`, the protocol files, hooks, `.dev/config.yaml`, `AGENTS.md`, docs or code.

#### Scenario: The diff names only the two files
- WHEN the files the PR changes against `origin/main` are listed without the change's own dev-workflow files
- THEN the list is exactly `.orpus/team/lead.md` and `.orpus/team/roles/reviewer.md`

#### Scenario: The branch and title follow the naming standard
- WHEN the PR is opened from `docs/orpus-131-roles`
- THEN the `naming` job of `.github/workflows/pr-naming.yml` is green on the head

#### Scenario: Another file fails
- WHEN the PR also changes any other file, such as `.orpus/protocol/process-contract.md` or `AGENTS.md`
- THEN the scope check fails
