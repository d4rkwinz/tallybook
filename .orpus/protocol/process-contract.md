# Process contract

Rules every role of this repository follows. Edit them for this repository; they are owner-review.

## Gates

A dev runs every gate below on the head it reports, and lists each command with its result in the `[PR ready]` message. The tester and the reviewer run them again on the same head.

- Naming: `node .github/pr-naming/standard.cjs test`, then `node .github/pr-naming/standard.cjs check --branch '<branch>' --title '<PR title>'`, and the same check with `--title` set to each commit subject.
- Prototype bytes: `shasum -a 256 prototype/lam-dem.html` matches the digest in README.md.
- Specs: `node "<dev-workflow plugin dir>/scripts/dev-spec.js" validate`, run from the repository root, exits 0.

The repository has no application code yet, so it has no build, format, lint or test gate. The change that adds the app adds those commands here and in `.dev/project.md`.

A gate that cannot run (a broken environment, a busy machine) is reported as not run, with the reason. It is never reported as passed.

## Effort

`orpus team start-cmd` picks each session's model and effort from the table of ADR-0014 rule 6, by role and impact tier, and prints the tier and the reason. Raise a tier only for a written reason; never lower the one the changed paths give.

## Dispatch

- One task, one PR, one branch.
- Each PR has three sessions: a dev, a tester and a reviewer. No session holds two of these roles on one PR.
- The lead starts each session with the lines `orpus team start-cmd` prints, and registers it with the `orpus role set` line printed last.
- A session reads its persona first: `orpus team brief <role>`.
- Only the lead merges, with `orpus merge`, under a grant; owner-review PRs are merged by the owner, unless a grant given with `--owner-review` covers them.
