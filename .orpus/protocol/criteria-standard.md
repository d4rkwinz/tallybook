# Criteria standard

The standard the dev and the tester agree on for acceptance criteria. Edit the prose and examples for this repository; it is owner-review. The kinds and their required fields are fixed by Orpus (ADR-0015).

## Criterion format

Each criterion has:

- an `id`, unique in its contract: 1 to 128 of `A-Z a-z 0-9 - _`, not starting with `-`;
- a `text` that states observable behaviour, not the steps to build it;
- a `verify` of exactly one kind below, with that kind's required fields and no other field.

Every criterion is a hard threshold: one failing criterion fails the evaluation. There is no averaging.

The dev writes the criteria into a file, `{"criteria": [...]}`, starting from `.orpus/templates/criteria.json`, which has one criterion of each kind. `orpus contract propose --id <id> --branch <branch> --file <file>` stores it as a rev of the contract.

## Kinds

| Kind | Decided by | Fields of `verify` |
|---|---|---|
| `ci-check` | The gate, from CI on the head | `name` of the check; never `orpus/verdict` |
| `test` | The tester runs it | `ref` (the test file), `name` (the test) |
| `command` | The tester runs it | `run` (a command), `expect`: `{"exit": <code>}` or `{"contains": "<text>"}` |
| `threshold` | Orpus compares the value the tester reports | `metric`, `comparator` (`<=`, `>=`, `==`), `value` (a number), `unit` |
| `judged` | The tester judges | `how`: the steps a person would take; `ref` (a file) is optional |

Prefer `ci-check`, then `test`, then `command`. Use `judged` only when no check can decide it.

A `ci-check` criterion is met only when every run of the named check on the head ended `success`. A run that was skipped or ended `neutral` is not proven: the chain shows `needs-evaluation` and names the check and its conclusion. A job that starts on a prose-only PR, skips its steps and ends `success` meets the criterion but proves nothing, so a contract for a prose-only PR that is not light should not use such a job to say that the suite passes.

Orpus hashes each `ref` file itself, on the default branch, when the contract is proposed, and stores the hash as `ref_sha256`; a file the PR will write has no hash yet. Do not write a hash into the criteria file.

A `test` criterion whose `ref` names a file that already exists pins that file's hash. If the PR then changes the file, the PR is owner-review (ADR-0016): the owner merges it, unless a grant given with `--owner-review` covers it. Name a new test file where the task allows it; where the task must edit an existing test file, expect the owner-review marker and say so in the brief.

Such a criterion is also weak evidence: a test that already exists can pass before the change. `orpus contract propose`, `contract show` and `contract ack` warn about such a criterion. For a new test in an existing file, use kind `command` with a `run` that runs the new test and an `expect` of `{"contains": "test <name> ... ok"}`, as `.orpus/templates/criteria.json` shows: it pins no file, so a change to that file does not make the PR owner-review.

## Template criteria

A policy template writes its criteria to `.orpus/templates/criteria/<name>.json` (ADR-0047 decisions 6 and 7). The dev copies every criterion of each file there, as the default branch holds it (ADR-0013 rule 1), into its criteria file: ids and kinds unchanged, and each placeholder `<...>` filled. The tester's ack compares the contract with the same default-branch copy: for a template criterion that is missing, of another kind, changed beyond its filled placeholders, or with a placeholder left, the ack is CHANGES. A light PR has no contract (ADR-0045 decision 1), so the template criteria do not apply to it.

## Records

Each record is one line on `tallybook/ledger`, written only by the command named here. Every line has `schema`, `kind`, `ts` and `by` (the GitHub login, the session and the role kind of the writer).

| Record | Written by | Where | Fields |
|---|---|---|---|
| `contract` | `orpus contract propose` (dev, or the owner) | `contracts/<id>.jsonl` | `id`, `rev`, `branch`, `base_sha`, `criteria` |
| `contract-ack` | `orpus contract ack` (tester) | `contracts/<id>.jsonl` | `id`, `rev`, `digest`, `decision` (`ACCEPT` or `CHANGES`), `reason` for `CHANGES` |
| `evaluation` | `orpus evaluate` (tester) | `prs/<n>.jsonl` | `pr`, `sha`, `contract`, `rev`, `digest`, `results`, `ran`, `base_ref`, `merge_base` |
| `assign` | `orpus assign` (lead, or the owner) | `prs/<n>.jsonl` | `pr`, `session`, `role`, `role_kind`, `task` |

A rev is frozen by an ACCEPT ack of its digest. A new rev that removes, rewords or changes a criterion is weakened: it needs its own ack and a new evaluation, and the owner decides whether the PR merges.

## Evidence

The tester reports the results in a file, `{"results": [...]}`, at most 1 MiB, with exactly one result for each criterion id of the rev: `{"id": "<criterion id>", "result": "pass" | "fail", "evidence": {...}}`. `orpus evaluate <pr> --sha <head> --contract <id> --rev <n> --file <file>` stores it.

| Kind | Fields of `evidence` |
|---|---|
| `ci-check` | None: the gate reads CI on the head, whatever the file says |
| `test` | `command` (what the tester ran), `exit` (its exit code) |
| `command` | `output` (the path of the saved output), `exit` (the exit code) |
| `threshold` | `value` (the measured number), `source` (the file it came from) |
| `judged` | `steps` (what the tester did), `observed` (what the tester saw) |

Orpus hashes each `test` file at the head itself and ignores any hash in the results file.

## How a tester evaluates

Run each criterion on the head named in `[PR ready]`, in a worktree you did not edit. Report every criterion, passing ones included. A criterion you could not run is a `fail` with the reason, never a pass. A new head needs a new evaluation.

## A FAIL stops the merge

A tester FAIL on the head that no later evaluation clears stops the merge (ADR-0015 rules 9 and 11): with `[chain]` mode `note` or `require`, `orpus merge` refuses the owner and every agent, at every grant level. The ways out, in order: the dev pushes a fix, and the new head needs its own evaluation; when the FAIL was wrong, a fresh tester session records a pass with `--replaces <ledger commit> --reason '<why>'`; when the criterion was wrong, a new rev changes it, with its own ACCEPT ack and a pass on the head; last, the owner runs `orpus merge <pr> --override-eval-fail <id> --override-reason '<reason>'` in their own terminal. An agent never merges past a FAIL, and a weakened rev that clears a FAIL is the owner's decision.

## Calibration

- `command`, pass: `run` is `make check`, `expect` is `{"exit": 0}`; the tester ran it on the head and it exited 0.
- `command`, fail: the same command exited 0 only after the tester edited a file. The result is `fail`.
- `judged`, pass: `how` says "open the settings page and change the name"; the tester did, saw the new name after a reload, and wrote both down.
- `judged`, fail: the tester could not follow `how` without guessing a step. The result is `fail`, naming the missing step.
