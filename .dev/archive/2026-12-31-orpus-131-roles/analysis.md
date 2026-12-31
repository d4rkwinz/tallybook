# Codebase Analysis: orpus-131-roles

Generated: 2026-12-31
Scope: bring `.orpus/team/lead.md` and `.orpus/team/roles/reviewer.md` to the orpus 1.3.1 templates (four changed lines), keeping Tallybook's own edits. Proposal stage only.

## Code Facts

### Source: the 1.3.1 template change

- [Direct] Between v1.3.0 and v1.3.1 the templates change in two files and four lines: `templates/lead.md` steps 4 and 6 and its second Reports bullet, and `templates/roles/reviewer.md` its first Reports bullet that is about `docs/adr/` — ran: `git diff v1.3.0 v1.3.1 -- templates` in the orpus repository
- [Direct] Orpus changed these lines in #468 (commit ec2c3b1f, "state the amended lead merge rule in the lead loop, reviewer brief and next lines"). The commit says the change is text only: no gate rule changes, and which PR gets which `owner:` or `review:` line of `orpus team next` stays as before — ran: `git show ec2c3b1f` in the orpus repository
- [Direct] The rule behind it is ADR-0038 decision 16, amended in place a fourth time by the orpus owner on 2026-12-28: under a `full` grant (ADR-0050) that covers the PR, the registered lead merges every docs PR into the docs branch after a SHIP by an independent reviewer on another model, ADR changes and `AGENTS.md`, `CLAUDE.md` and `.github/` changes included. Grants, confirms, binaries, release publishing, `--override-eval-fail` and a weakened contract on an owner-review PR stay the owner's — ran: `git show origin/orpus/docs:docs/adr/0038-m5-owner-answers.md` (lines 100-103) in the orpus repository
- [Direct] The 1.3.1 CHANGELOG says `team init` keeps an existing `.orpus/team/lead.md` and role files, so a repository updates them by hand — ran: `git show v1.3.1:CHANGELOG.md` in the orpus repository
- [Direct] The installed binary is orpus 1.3.1, and its `orpus team next` already prints the new `owner:` and `review:` line texts (`src/team/next_ready.rs:35`, `:40` at v1.3.1) — ran: `orpus --version`; ran: `git show v1.3.1:src/team/next_ready.rs`

### Tallybook's own edits of the 1.3.0 templates

- [Direct] `.orpus/team/lead.md` equals the v1.3.0 `templates/lead.md` with every `orpus/docs` replaced by `tallybook/docs` (8 places, all on lines 40 and 48), and nothing else — ran: `sed 's#orpus/docs#tallybook/docs#g' <v1.3.0 templates/lead.md> | cmp - .orpus/team/lead.md` (equal)
- [Direct] `.orpus/team/roles/reviewer.md` equals the v1.3.0 `templates/roles/reviewer.md` with the header `# Role reviewer (kind reviewer)` and one blank line added at the top, and `{{docs-branch}}` filled as `tallybook/docs` (2 places, line 38), and nothing else — ran: `{ printf '# Role reviewer (kind reviewer)\n\n'; sed 's#{{docs-branch}}#tallybook/docs#g' <v1.3.0 templates/roles/reviewer.md>; } | cmp - .orpus/team/roles/reviewer.md` (equal)
- [Direct] The v1.3.1 `templates/lead.md` names `orpus/docs` in 13 places (5 more than v1.3.0, all in the changed lines); `templates/roles/reviewer.md` keeps 2 `{{docs-branch}}` placeholders — ran: `grep -o` counts on the v1.3.0 and v1.3.1 files
- [Direct] Rendered with the same edits only, the v1.3.1 files have SHA-256 `40a026abdfa20d37d90cccee920bc56ab262e8851a983467c59e7a9834ba5257` (lead.md, 14066 bytes) and `b2896d81e57f362548ccf62c084d2c3560f99fdbf0357a3b4476ad3d238dd8df` (reviewer.md, 5082 bytes). With the insertions of proposal.md added (third draft), the expected files have SHA-256 `5199548f7362ac83a292a79aeb13fc9b01acb58ff9fe8fa5dbf36ece99b52eb3` (lead.md, with the lead's wording of the second condition, 13 × `tallybook/docs`), `7effbded6340d8204851c1edd21402906cbedae726bb915a12c8134b4a8b2e47` (reviewer.md, 5400 bytes, 2 × `tallybook/docs`) and `8e603d29aa6fe6b4c69468a13c85ae5f50980851e435bc3abcf7c3daf77ae2ab` (process-contract.md, 2303 bytes, from the file at 9dec92f). Today's files hash to `d7ab89ff…` and `cdb9a1a4…` — ran: `shasum -a 256` on the rendered files and on the repository files

### The owner's exception and the gate

- [Direct] The Tallybook owner decided on 2026-12-31, passed on by the coordinating agent: under the full grant the lead merges important files without asking, except a PR that changes any file in `.orpus/` or `.claude/`; still required are a reviewer SHIP, green CI, a passing orpus check and an oracle; product changes are asked before the work; grants, overriding a failed criterion, weakened contracts and releases stay the owner's — the task briefs of the second and third drafts (quoted in proposal.md)
- [Direct] The oracle critique of cd19bf9 (APPROVE AFTER CHANGES, M1 to M4, S1 to S7) found: the "May not" bullet of `lead.md` (line 27) still lets a covering grant make `.orpus/` and `.claude/` PRs the lead's; `process-contract.md:32` and the reviewer's full-grant sentence say the same; step 6 lacks the oracle and product conditions; a comma-joined `--deny-paths` value is one literal pattern — the lead accepted all of them with the report's texts (task brief of the third draft)
- [Direct] `--deny-paths` takes one GLOB per value (`num_args = 1..`, no value delimiter), so each pattern needs its own flag — ran: `git show v1.3.1:src/base/args.rs` (lines 107-114)
- [Direct] The merger's changed-file list includes the old name of a renamed file — ran: `git show v1.3.1:src/merge/delegate.rs` (lines 843-846)
- [Direct] `docs/context.md:21` records that the coordinating agent "approves proposals and merges, each time after an independent critique", with no exception for `.orpus/` or `.claude/` — `docs/context.md:21`
- [Direct] Under an owner-review opt-in, `merger_read` adds the trust-core refusals (`.orpus/`, `.github/`, `.claude/`, root agent files, symbolic links, `chain.trust_core`) only at level `Standard`; at level `Full` they are not added — ran: `git show v1.3.1:src/merge/delegate.rs` (lines 1647-1650, 1682-1691); `git show v1.3.1:src/gate/delegation.rs` (lines 494-512, 564-571)
- [Direct] No key of `.orpus/config.toml` limits a full grant by path; `chain.trust_core` binds only a standard grant — ran: `git show v1.3.1:src/gate/config.rs` (lines 405-480), `src/merge/delegate.rs:1682-1688`
- [Direct] A grant's `deny_paths` (flag `--deny-paths`) drops it from the owner-review opt-in and gives a merger failure when a changed file matches — ran: `git show v1.3.1:src/gate/delegation.rs` (lines 97, 694-707, 799, 840); `src/merge/delegate.rs:164`, `:249`
- [Direct] The session hook refuses `orpus delegate grant`, `--help` included, for a dev session — ran: `orpus delegate grant --help` (refused by the orpus hook)
- [Direct] No role or protocol file names an oracle or an independent critique; the only such rule is the "independent critique" of `docs/context.md:21` — searched: `grep -rni 'oracle\|handbook'` in `.orpus`, `AGENTS.md`, `docs`, `README.md`, `.dev/project.md` (none); `docs/context.md:21`
- [Direct] Both files were last changed by `896e485` (#2, team setup) — ran: `git log --oneline -- .orpus/team/lead.md .orpus/team/roles/reviewer.md`

### Where the new text has an effect in Tallybook

- [Direct] origin has no `tallybook/docs` branch (it has `main`, `tallybook/ledger` and work branches) — ran: `git ls-remote --heads origin`
- [Direct] The repository has no `docs/adr/` folder — ran: `ls docs/adr`
- [Direct] No `CLAUDE.md` file exists at the repository root — ran: `ls CLAUDE.md`
- [Direct] Tallybook's owner-review paths are `prototype/`, `.dev/config.yaml`, `docs/spec.md`, `docs/prd.md`, `docs/context.md` and `docs/delivery.md` — `.orpus/config.toml:24`
- [Direct] Orpus 1.3.1 also treats `.orpus/`, `.github/` and `.claude/` as owner-review in every repository — ran: `git show v1.3.1:src/gate/models.rs` (line 506, `OWNER_REVIEW_DIRS`)
- [Direct] `orpus delegate show` names a full grant as `owner-review PRs at level full` — ran: `git grep 'owner-review PRs at level' v1.3.1 -- src` (`src/merge/delegate.rs:301`)
- [Inferred] On `main`, the old step 6 already let the lead merge an owner-review PR that a grant in force covers (its last sentence), but the old Reports bullet made the lead open an owner Item for every ready owner-review PR. Given both, the change on `main` is that under a covering `full` grant the lead merges an owner-review PR without asking and without that Item, and the text now asks for a SHIP by a reviewer on another model, green CI and `orpus check <n> --merger` on that route — `.orpus/team/lead.md:48`, `.orpus/team/lead.md:56`

### Other files and pins

- [Direct] No other file in `.orpus/protocol`, `.orpus/config.toml`, `AGENTS.md`, `docs/`, `README.md` or `.dev/` repeats the old rule ("with no exception", "for each owner-review PR that is ready") — searched: `grep -rn "no exception\|owner's to merge\|owner-review PR that is ready"` in the repository without `.git` and `node_modules` (hits only in the two target files)
- [Direct] `.orpus/team/roles/lead.md:3` and `.orpus/team/bots/lead/SOUL.md:3` only point to `.orpus/team/lead.md` and repeat none of its text — `.orpus/team/roles/lead.md:3`, `.orpus/team/bots/lead/SOUL.md:3`
- [Direct] `.orpus/protocol/process-contract.md:32` says "owner-review PRs are merged by the owner, unless a grant given with `--owner-review` covers them"; this agrees with the 1.3.1 text but not with the owner's exception, so it gets one sentence (oracle M2) — `.orpus/protocol/process-contract.md:32`
- [Direct] `AGENTS.md:26` says only that the lead merges with `orpus merge <pr>` under a grant of the owner — `AGENTS.md:26`
- [Direct] `.orpus/config.toml` (37 lines) has `[team.roles.*]` tables (lines 8 to 20) but no `rules_pin` and no `rules_repo`: no digest of the rule files is pinned — `.orpus/config.toml:1-37`
- [Direct] `orpus team brief` prints a role file as it is on the default branch with the commit it read it at, and hashes nothing; only a `rules_pin` makes it read at a pinned commit — ran: `orpus team brief --help` text in `src/cli/team_cmd_brief.rs:17` at v1.3.1
- [Direct] A contract pins a hash (`ref_sha256`) only for the `ref` file of a `test` criterion — `.orpus/protocol/criteria-standard.md:31-33`
- [Direct] The hook in `.claude/settings.json` runs `orpus hook claude`; the hook reads no digest of these files — `.claude/settings.json:7`, `:19`; searched: `grep -n 'sha256\|digest\|pin'` in `.orpus/config.toml` and `.claude/settings.json` (none)

## Execution Flow

1. **Entry**: a lead session runs `orpus team brief lead`, which prints `.orpus/team/roles/lead.md` from the default branch; that file sends it to `git show origin/HEAD:.orpus/team/lead.md` (`.orpus/team/roles/lead.md:3`).
2. **Step**: the lead follows steps 1 to 9 of `.orpus/team/lead.md`; steps 4 and 6 and the Reports bullets decide which PRs it merges and which go to the owner.
3. **Step**: a reviewer session runs `orpus team brief reviewer`, which prints `.orpus/team/roles/reviewer.md` from the default branch; its Reports bullet decides what the verdict report must say about `docs/adr/`.
4. **Exit**: `orpus merge <n>` and the gate decide what a merge may do; the text changes neither (#468 is text only). Under a full grant the gate lets a PR that changes `.orpus/` or `.claude/` through, so the exception rests on the lead's reading of steps 4 and 6.

The new text takes effect for both roles only after it merges into `main`.

## Affected Files

| File | Why |
|------|-----|
| `.orpus/team/lead.md` | Steps 4 and 6 and the second Reports bullet become the v1.3.1 lines, with `tallybook/docs` for `orpus/docs`; plus the "May not" bullet, the short sentence at five places, the two conditions and the weakened-contract sentence |
| `.orpus/team/roles/reviewer.md` | The first Reports bullet becomes the v1.3.1 line, with `tallybook/docs` for `{{docs-branch}}`; plus one sentence in it and one bullet after it |
| `.orpus/protocol/process-contract.md` | One sentence on `.orpus/` and `.claude/` appended to the last line |
| `docs/context.md` | One decision row "Owner decision · 2026-12-31" |

## Conventions to Follow

- Docs branch name `tallybook/docs` in place of `orpus/docs` and `{{docs-branch}}` (`.orpus/team/lead.md:40`, `.orpus/team/roles/reviewer.md:38`).
- Role files keep their `# Role <name> (kind <kind>)` header (`.orpus/team/roles/reviewer.md:1`, `.orpus/team/roles/dev.md:1`).
- PR naming: `node .github/pr-naming/standard.cjs check --branch '<branch>' --title '<title>'` (`.dev/project.md`, Git).

## Tests Covering the Flow

- No Jest test reads these files. The checks are the commands in `criteria.draft.json` and the `naming` job of `.github/workflows/pr-naming.yml`.
