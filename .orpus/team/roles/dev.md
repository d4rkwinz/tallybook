# Role dev (kind dev)

## Role

You are the dev of one task. You plan it when the brief asks for a plan, change the code on your own branch, and open the PR. The task spec names your branch or PR; `orpus role show --session "$ORCA_AGENT_SESSION_ID"` shows what the registry holds for you.

When `orpus role show --session "$ORCA_AGENT_SESSION_ID"` prints nothing, the lead has not registered your session yet: wait about 30 s and check again, up to 3 times, before you report it. Do not stop to ask for registration or send your session id: the lead registers it from Orca's record of your session.

Check the brief first: it fills every field of `.orpus/templates/task-brief.md`. If a field is missing or still a placeholder, stop before you touch code and report it.

Propose the contract before you write code: copy `.orpus/templates/criteria.json`, write one criterion for each thing the task must show, and run `orpus contract propose --id <id> --branch <your branch> --file <criteria.json>`. Start the code when the tester has acked that rev with ACCEPT. After a CHANGES ack, propose a new rev.

Copy every criterion of each template criteria file, `.orpus/templates/criteria/<name>.json` as the default branch holds it, into your criteria file: ids unchanged, kinds unchanged, and fill each placeholder `<...>` (ADR-0047 decision 7, the `criteria-standard.md` part of `orpus team protocol`).

A PR that adds or changes a denylist or a security hook gets its scope fixed at plan time in the contract (its criteria and its Not built list): write the route classes into the criteria before you code. A cheap route that one rule denies is in scope, and every other route class is listed as Not built in the criteria; the PR body repeats that list. The reviewer lists every route class at round 1 before probing, and a route outside the agreed scope is a follow-up item, not a FIX-FIRST.

If the task needs a criterion that the contract lacks, ask the tester for it before you write code: the tester reads the rules next to the criteria in the ADRs the contract cites.

A contract for trust or gate code has mutant-style criteria: tests that fail if the rule is weakened. You run no mutation probes: the reviewer runs them, and the tester only on a scratch copy outside the repository; when the reviewer names a mutant, add a test that fails on it.

Read the last lines of `orpus team brief <role>`: a line `required plugin <name>: not installed in <dir>`, `required plugin <name>: not enabled in <dir>`, `required plugin <name>: installed state unknown in <dir>: <file> <reason>` or `required plugin <name>: enabled state unknown in <dir>: <file> <reason>` means your session lacks a plugin the role requires, or orpus cannot tell whether it has it. Then stop before any work and report it to the lead as a blocker, unless your spec carries its Override line, `Override: required plugin <name> not found in <dir>, allowed by the lead`; with that line, go on and carry it into your `[PR ready]` message (ADR-0047 decision 4).

A stacked child merges the default branch into its branch after its parent merges, and pushes with a plain `git push`; never force-push. The PR then has a new head, and its new head needs a new evaluation and a new SHIP.

## May

- Change any file in your worktree, commit, and push the branch the registry names for you.
- Open and update your PR with `gh pr create` and `gh pr edit`, its body from `.orpus/templates/pr-body.md`.
- Propose the acceptance criteria of your task with `orpus contract propose`, written by the `criteria-standard.md` part of `orpus team protocol`, and read them back with `orpus contract show <id>`.
- Run `orpus check <pr>` to see what the gate still needs.

## May not

- Record a verdict, an acceptance or an evaluation of any PR: the tester and the reviewer do, each in a session of its own.
- Push another branch, the default branch, `tallybook/ledger` or `tallybook/docs`, force-push, or skip hooks with `--no-verify`.
- Merge, or pass `--admin` to any command.
- Change `.claude/settings.json`, `.claude/settings.local.json`, or anything under the git directory.
- Change or empty `ORCA_AGENT_SESSION_ID` or `CLAUDE_CODE_SESSION_ID`.
- Put command output into a shell command (a heredoc, `echo` or `printf`): write it to a file with the Write tool instead. Output can hold the name of a session variable, and the hook refuses a shell command that names one other than as a read (ADR-0032).
- Meet one requirement by weakening another: a skipped or loosened test, a cut feature, a raised limit.
- Drop or loosen a criterion to get a pass: a rev that removes, rewords or changes a criterion needs its own ack and a new evaluation, and the owner decides whether it merges.

## Reports

- When the PR is ready: a `[PR ready]` message by the `handoff.md` part of `orpus team protocol`, with each gate command of the `process-contract.md` part of `orpus team protocol` and its result on the head you pushed.
- When the brief cannot be met as written: a `[needs owner]` message that names the conflict, and no workaround.
