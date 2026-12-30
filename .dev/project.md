# Project Context

## Overview

Tallybook (Vietnamese name Sổ Kỳ) is a personal spending ledger with a monthly budget, analysis and recurring fees. It ships in Vietnamese and English.

**Current state: documentation and prototype only.** The repository holds product, design, architecture and data documents plus the approved HTML prototype. It contains no application code, package manifest, lockfile, build command or test command yet. See [README.md](../README.md) for the document map.

## Tech Stack

Nothing below is installed in this repository yet. Each item is **planned**.

### Languages
- Planned: strict TypeScript ([TECHSTACK.md](../TECHSTACK.md))
- Present today: Markdown documents and one self-contained HTML prototype

### Frameworks
- Planned: React Native on Expo. The current default is Expo SDK 57 with minimum Android API 24. The owner has not objected to it, but it is not a formal approval. Android v1 comes first and iOS follows later.
- Planned: expo-sqlite for device storage and expo-notifications for local reminders. No backend.

### Testing
- None yet. Planned: pure rule unit tests, SQLite integration tests and Android device checks, as described in [docs/delivery.md](../docs/delivery.md).

### Build Tools
- None yet. Planned: Expo development builds, `npx expo install`, `npx expo-doctor`. Node, the package manager, the JDK, the Android SDK and the exact versions are not yet pinned.

## Key Directories

| Directory | Purpose |
|-----------|---------|
| `docs/` | PRD, research and decisions, acceptance spec, roadmap and delivery checks |
| `prototype/` | Approved Lam Đêm HTML prototype. Preserve its bytes exactly; the digest is recorded in README.md |
| `.orpus/` | Orpus merge gate configuration |
| `.github/pr-naming/` | Vendored PR naming validator (dev-workflow) |
| `.dev/` | dev-workflow specs, changes and archive |

## Architecture

The architecture is planned only; no code exists yet. Follow [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_MODEL.md](../DATA_MODEL.md). The plan is feature-first MVVM in one offline-first app. The planned boundaries are `app`, `features/*`, `shared/rules` (pure money and date rules), `data` (repositories, SQLite and migrations) and `platform` (device adapters).

Run `/dev-workflow:init` with "Deep" analysis once application code exists to populate this section.

## Conventions

### Naming
- Keep AC identifiers stable across edits. Retire obsolete IDs explicitly. Give each changed requirement a revision.

### Code Style
- Planned: keep device APIs behind adapters, keep money rules pure and enforce write invariants in repository transactions. There is no linter or formatter configuration yet.

### Testing
- No test suite exists yet. When reporting, state untested behavior explicitly.

### Git
- The naming standard is in `.github/pr-naming/README.md`. Before branching, committing and submitting, run `node .github/pr-naming/standard.cjs check --branch '<branch>' --title '<title>'`. The PR naming GitHub Actions workflow checks the branch and title on each pull request.
- Use fictional records only. Never commit personal paths, credentials, session IDs or review material.
- Orpus is the merge gate (`.orpus/config.toml`). Changes under `prototype/`, `.dev/config.yaml` and the core `docs/` files need owner review.

## Build Commands

There are no build, test or lint commands yet. Add them here once the app is scaffolded and verified.

| Command | Purpose |
|---------|---------|
| `node .github/pr-naming/standard.cjs test` | Self-test the vendored naming validator |
| `shasum -a 256 prototype/lam-dem.html` | Compare with the digest in README.md before handoff |

## Notes

- Engineering prose is in English. Review both product locales (Vietnamese and English) together.
- Settled product rules are in [docs/context.md](../docs/context.md): VND only, a ceiling of 9,999,999,999 VND per entry, no future-dated entries, device-only storage without backup and the application ID com.kobiqx.tallybook.
