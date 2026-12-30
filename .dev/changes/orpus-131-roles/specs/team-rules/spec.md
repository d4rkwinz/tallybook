# Delta for Team Rules

## ADDED Requirements

### Requirement: Lead loop follows the orpus 1.3.1 template
The system SHALL keep `.orpus/team/lead.md` equal to the orpus v1.3.1 `templates/lead.md` with every `orpus/docs` written as `tallybook/docs`, byte for byte, so that its step 4, its step 6 and its second Reports bullet state the lead merge rule of ADR-0038 decision 16 as amended on 2026-12-28, and no other line differs from the v1.3.1 template.

#### Scenario: The three changed lines of the lead loop are present
- WHEN a reader opens `.orpus/team/lead.md` on the head
- THEN step 4 says that an `owner:` line is for the owner unless step 6 lets the lead merge its PR
- AND step 6 says that under a `full` grant that covers the PR, listed by `orpus delegate show` as `owner-review PRs at level full`, the lead merges it without asking the owner after a SHIP by an independent reviewer on another model, with green CI and `orpus check <n> --merger` showing the grant covers it
- AND step 6 keeps grants, confirms, binaries, release publishing, `--override-eval-fail` and a weakened contract on an owner-review PR with the owner
- AND the second Reports bullet asks for an owner Item only for an owner-review PR that is ready and that the lead may not merge

#### Scenario: The file has the expected digest
- WHEN `shasum -a 256 .orpus/team/lead.md` runs on the head
- THEN it prints `40a026abdfa20d37d90cccee920bc56ab262e8851a983467c59e7a9834ba5257`

#### Scenario: A missing line or another change fails
- WHEN any one of the three new lines is missing or reworded, or any other line of the file differs from the rendered v1.3.1 template
- THEN the digest differs and the check fails

### Requirement: Reviewer brief follows the orpus 1.3.1 template
The system SHALL keep `.orpus/team/roles/reviewer.md` equal to the orpus v1.3.1 `templates/roles/reviewer.md` with the header `# Role reviewer (kind reviewer)` and one blank line before it and every `{{docs-branch}}` written as `tallybook/docs`, byte for byte, so that its first Reports bullet states the 1.3.1 rule and no other line differs.

#### Scenario: The changed Reports bullet is present
- WHEN a reader opens `.orpus/team/roles/reviewer.md` on the head
- THEN the `docs/adr/` bullet says that a PR that adds an ADR or changes an ADR decision or Status is the owner's to merge only without a `full` grant that covers the PR
- AND it says that under such a grant the lead merges every PR, ADR changes and `AGENTS.md`, `CLAUDE.md` or `.github/` changes included, after a SHIP by an independent reviewer on another model, with green checks and `orpus check <n> --merger` showing the grant covers it
- AND it asks the reviewer to state whether each ADR decision or Status change only records what the owner decided and whether the PR body quotes those words

#### Scenario: The file has the expected digest
- WHEN `shasum -a 256 .orpus/team/roles/reviewer.md` runs on the head
- THEN it prints `b2896d81e57f362548ccf62c084d2c3560f99fdbf0357a3b4476ad3d238dd8df`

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
