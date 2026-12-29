# Tallybook repository instructions

Apply within this tree. Follow the [document map](README.md). Keep engineering prose in English and review both product locales together. Use fictional records only. Exclude personal paths, review material, credentials and private evaluation data.

Preserve the approved HTML byte for byte. For a newly approved revision, add a separate snapshot, record its scope and digest and update the decision history. Give changed requirements a revision and retain AC identifiers across edits. Retire obsolete IDs explicitly. Update milestone coverage with each scope change.

Before handoff check relative links, compare `shasum -a 256 prototype/lam-dem.html` with the README, inspect the staged file list and verify the committed bytes. Report untested behavior explicitly. This documentation task grants no release authority.

Follow the [architecture](ARCHITECTURE.md) and [data model](DATA_MODEL.md). Keep device APIs behind adapters, money rules pure and write invariants in repository transactions. Preserve Android-first delivery and both locales. Record deviations from recommended tooling in the decision log. Keep implementation and release actions within the assigned scope.

## dev-workflow

Project context and conventions: @.dev/project.md
