# Tallybook repository instructions

Apply within this tree. Follow the [document map](README.md). Keep engineering prose in English and review both product locales together. Use fictional records only. Exclude personal paths, review material, credentials and private evaluation data.

Preserve the approved HTML byte for byte. For a newly approved revision, add a separate snapshot, record its scope and digest and update the decision history. Give changed requirements a revision and retain AC identifiers across edits. Retire obsolete IDs explicitly. Update milestone coverage with each scope change.

Before handoff check relative links, compare `shasum -a 256 prototype/lam-dem.html` with the README, inspect the staged file list and verify the committed bytes. Report untested behavior explicitly. This documentation task grants no release authority.

Follow the [architecture](ARCHITECTURE.md) and [data model](DATA_MODEL.md). Keep device APIs behind adapters, money rules pure and write invariants in repository transactions. Preserve Android-first delivery and both locales. Record deviations from recommended tooling in the decision log. Keep implementation and release actions within the assigned scope.

## dev-workflow

Project context and conventions: @.dev/project.md

## Orpus team rules

Orpus gates the merges of this repository: a reviewer records a verdict bound to the head sha of a PR, and the gate reads it. This section is a guide to the team's rules. The rule itself is the Orpus hook and the orpus commands; where they differ from this text, they win.

The role lists below bind only a session registered with that role (`orpus role show --session <id>` shows the entry). A session with no role, such as the owner's own session or an agent that Orpus did not start, is not judged by the role rules of the hook; for it, this section only describes the team.

### The roles and their commands

- **dev**: changes the code on its own branch and opens the PR. Before the code, it proposes the acceptance criteria: `orpus contract propose --id <id> --branch <branch> --file <criteria.json>`.
- **tester** (reviewer kind): acks a contract rev with `orpus contract ack`, then evaluates the PR against it: `orpus evaluate <pr> --sha <head> --contract <id> --rev <n> --file <results.json>`.
- **reviewer** (reviewer kind): records the verdict on the head sha with `orpus verdict <pr> <verdict>`, and, after that, reads what the gate still needs with `orpus check <pr>`.
- **lead**: runs the team's loop with `orpus team tick` and `orpus team start-cmd`, records who works on a PR with `orpus assign`, raises a question to the owner with `orpus team escalate`, reads `orpus team digest --reader lead`, and merges with `orpus merge <pr>` under a grant of the owner.

### What the hook denies

Every registered session:

- `--admin` on a `git` or `gh` command;
- `gh pr merge` and a merge through `gh api`: merges go through `orpus merge`;
- `orpus confirm`, `orpus delegate grant` and `orpus delegate renew`, which only the owner runs;
- a change under the git directory, and a change of the session variables.

A dev:

- a change to the harness settings (`.claude/settings.json`, `.claude/settings.local.json`);
- a commit or a push off its registered branch;
- `orpus verdict`, `orpus contract ack` and `orpus evaluate`;
- `orpus role set` and `orpus role clear`, `orpus assign`, `orpus team escalate` and `orpus team digest --reader lead`.

A tester or a reviewer (the reviewer kind):

- a change to the harness settings, and a file write outside the `report_paths` of `[hooks]`;
- `git commit`, `push`, `pull`, `merge`, `rebase`, `cherry-pick`, `revert`, `reset`, `clean`, `am` and `update-ref`;
- `git stash` other than `list` and `show`, and a branch change (`git checkout --detach <sha>` is allowed);
- `gh pr close`, `gh pr ready` and `gh pr edit`, and `gh pr review --approve` or `--request-changes` (a `--comment` review is allowed);
- `orpus contract propose`, `orpus role set` and `orpus role clear`, `orpus assign`, `orpus team escalate` and `orpus team digest --reader lead`.

A lead:

- a push to the default branch, `tallybook/ledger` or `tallybook/docs`;
- `orpus verdict`, `orpus contract propose`, `orpus contract ack` and `orpus evaluate`;
- `orpus role set` of its own session, with `--role lead`, or of a session that is already registered;
- `orpus role clear` of its own session or of a lead's entry.

### Process rules

- Never stop processes by a broad pattern: no `pkill -f`, no `killall`.
- Stop only the processes your own session started, by PID.

The hook denies these only where `[hooks] deny` in `.orpus/config.toml` on the default branch lists a pattern for them.
