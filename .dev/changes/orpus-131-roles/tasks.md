# Tasks: orpus-131-roles

## Progress: [0/4]

## 1. Take over the four lines

- [ ] 1.1 Replace lines 40 (step 4), 48 (step 6) and 56 (second Reports bullet) of `.orpus/team/lead.md` with the orpus v1.3.1 lines of `templates/lead.md`, writing every `orpus/docs` as `tallybook/docs`; change no other line · Check: criteria `four-new-lines-present`, `tallybook-edits-kept` in `criteria.draft.json`
- [ ] 1.2 Replace line 38 (the `docs/adr/` Reports bullet) of `.orpus/team/roles/reviewer.md` with the orpus v1.3.1 line of `templates/roles/reviewer.md`, writing every `{{docs-branch}}` as `tallybook/docs`; keep the header `# Role reviewer (kind reviewer)` and the blank line after it · Check: criteria `four-new-lines-present`, `tallybook-edits-kept`

## 2. Add the Tallybook exception

- [ ] 2.1 Insert the five sentences and the reviewer bullet of proposal.md, "The Tallybook exception: the exact new text", each after its anchor, byte for byte · Check: criteria `orpus-claude-exception-everywhere`, `lead-file-is-131`, `reviewer-file-is-131`

## 3. Check scope and hand off

- [ ] 3.1 Confirm that only the two files and this change's dev-workflow files differ from `origin/main`. Run `node .github/pr-naming/standard.cjs check` for the branch, the title and the commit subjects, then `dev-spec validate`, then `shasum -a 256 prototype/lam-dem.html` and compare it with README.md. Say in the PR body that the owner merges it (it changes `.orpus/`) · Check: criteria `only-two-files-change`, `ci-naming`

---

## Notes

- No Jest test covers these files; the commands in `criteria.draft.json` are the checks. Each command criterion starts with `cd "$(git rev-parse --show-toplevel)" &&` and gives the same result in /bin/sh, bash and zsh.
- The new text takes effect for the lead and the reviewer only after it merges into `main`.
- No Gradle, emulator or adb step is needed.
