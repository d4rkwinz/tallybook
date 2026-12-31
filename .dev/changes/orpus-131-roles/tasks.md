# Tasks: orpus-131-roles

## Progress: [5/8]

## 1. Take over the four lines

- [x] 1.1 Replace lines 40 (step 4), 48 (step 6) and 56 (second Reports bullet) of `.orpus/team/lead.md` with the orpus v1.3.1 lines of `templates/lead.md`, writing every `orpus/docs` as `tallybook/docs` · Check: criteria `four-new-lines-present`, `tallybook-edits-kept` in `criteria.draft.json`
- [x] 1.2 Replace line 38 (the `docs/adr/` Reports bullet) of `.orpus/team/roles/reviewer.md` with the orpus v1.3.1 line, writing every `{{docs-branch}}` as `tallybook/docs`; keep the header and the blank line after it · Check: criteria `four-new-lines-present`, `tallybook-edits-kept`

## 2. Add the owner's exception and conditions

- [x] 2.1 Insert into `.orpus/team/lead.md`, byte for byte as proposal.md gives them: the "May not" bullet after the owner-review bullet, the short sentence at its five places, the two conditions and the weakened-contract sentence after short sentence 3 · Check: criteria `orpus-claude-exception-everywhere`, `owner-conditions-in-step-6`, `lead-file-is-131`
- [x] 2.2 Insert into `.orpus/team/roles/reviewer.md` the sentence in the `docs/adr/` bullet and the new bullet; append the sentence to the last line of `.orpus/protocol/process-contract.md` · Check: criteria `orpus-claude-exception-everywhere`, `reviewer-file-is-131`, `process-contract-adds-one-sentence`
- [x] 2.3 Add the row "Owner decision · 2026-12-31" to the first decision log of `docs/context.md`, after the 2026-12-30 APK row · Check: criterion `decision-recorded-in-context`

## 3. Check scope and hand off

- [ ] 3.1 Confirm that exactly the four files and this change's dev-workflow files differ from `origin/main`. Run `node .github/pr-naming/standard.cjs check` for the branch, the title and the commit subjects, then `dev-spec validate`, then `shasum -a 256 prototype/lam-dem.html` and compare it with README.md · Check: criteria `only-named-files-change`, `context-diff-is-the-one-row`, `ci-naming`
- [ ] 3.2 Write the PR body by file (`gh pr create --body-file`). It holds the owner's statement (proposal.md, "The owner's decision") word for word, unbroken on one line, and the sentence "This PR changes `.orpus/`, so the owner merges it." unbroken on one line; bold or `> ` quoting is fine. It also lists the five routes of blueprint.md, "Not covered by the words" · Check: criterion `pr-body-quotes-owner`
- [ ] 3.3 When the change is archived, leave `.dev/project.md` alone: `only-named-files-change` allows only the change folder, its archive folder and `.dev/specs/team-rules/spec.md` besides the four files · Check: criterion `only-named-files-change`

---

## Notes

- No Jest test covers these files; the commands in `criteria.draft.json` are the checks. Each command criterion starts with `cd "$(git rev-parse --show-toplevel)" &&` and gives the same result in /bin/sh, bash and zsh, from the root and from a subfolder.
- A commit message or a command line that names the `.claude` folder is refused by the session hook as a write to it; pass such text by file (`git commit -F`, `gh pr create --body-file`).
- The new text takes effect for the lead and the reviewer only after it merges into `main`.
- No Gradle, emulator or adb step is needed.
