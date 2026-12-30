# Tasks: orpus-131-roles

## Progress: [0/3]

## 1. Take over the four lines

- [ ] 1.1 Replace lines 40 (step 4), 48 (step 6) and 56 (second Reports bullet) of `.orpus/team/lead.md` with the orpus v1.3.1 lines of `templates/lead.md`, writing every `orpus/docs` as `tallybook/docs`; change no other line · Check: criteria `lead-file-is-131`, `four-new-lines-present`, `tallybook-edits-kept` in `criteria.draft.json`
- [ ] 1.2 Replace line 38 (the `docs/adr/` Reports bullet) of `.orpus/team/roles/reviewer.md` with the orpus v1.3.1 line of `templates/roles/reviewer.md`, writing every `{{docs-branch}}` as `tallybook/docs`; keep the header `# Role reviewer (kind reviewer)` and the blank line after it · Check: criteria `reviewer-file-is-131`, `four-new-lines-present`, `tallybook-edits-kept` in `criteria.draft.json`

## 2. Check scope and hand off

- [ ] 2.1 Confirm that only the two files and this change's dev-workflow files differ from `origin/main`; run `node .github/pr-naming/standard.cjs check` for the branch, title and commit subjects, `dev-spec validate` and `shasum -a 256 prototype/lam-dem.html` against README.md · Check: criteria `only-two-files-change`, `ci-naming` in `criteria.draft.json`

---

## Notes

- No Jest test covers these files; the commands in `criteria.draft.json` are the checks.
- The new text takes effect for the lead and the reviewer only after it merges into `main`, because `orpus team brief` and the lead read the default branch.
- No Gradle, emulator or adb step is needed.
