# Delta for Delivery Pipeline

## MODIFIED Requirements

### Requirement: Strict type checking and unit tests
The system SHALL compile with TypeScript `strict: true`. It SHALL provide `npm run typecheck` (`tsc --noEmit`) and `npm test` (Jest with the jest-expo preset), and both SHALL pass on the head. After the Jest run, `npm test` SHALL run the clock zone tests as separate Jest processes with `TZ` set on the child process to Asia/Ho_Chi_Minh, America/Los_Angeles and Pacific/Kiritimati. Each run SHALL include a guard test that checks the January and July offsets of that zone, and the runner SHALL fail when a run fails or runs fewer tests than expected.

#### Scenario: Strict mode on
- WHEN `npx tsc --showConfig` runs
- THEN the output contains `"strict": true`

#### Scenario: Checks pass locally
- WHEN a person runs `npm run typecheck` and `npm test` on the head
- THEN both exit 0

#### Scenario: Clock tests in three zones
- WHEN `npm test` runs, locally or as `npm test -- --ci` in CI
- THEN the clock zone tests run once in each of Asia/Ho_Chi_Minh, America/Los_Angeles and Pacific/Kiritimati, and the output contains `zone runs passed: Asia/Ho_Chi_Minh, America/Los_Angeles, Pacific/Kiritimati`

#### Scenario: A zone run fails
- WHEN the zone runner runs and local today reads the UTC date, or the zone test file is missing
- THEN the runner exits non-zero and shows the failed zone run

## ADDED Requirements

### Requirement: Provisional defaults recorded
The decision log in `docs/context.md` SHALL record, as defaults set by the coordinating agent and not as owner decisions:
- the 9,999,999,999 VND ceiling for limit, plan and payment fields;
- the fixed v1 categories from the prototype, with the draft English names Food, Shopping, Transport, Household, Entertainment, Other and Income and the stored codes `food`, `shopping`, `transport`, `household`, `entertainment`, `other`, `income`;
- real data starting with the M1 + M2 build, with M1 test data wiped only by hand and never by the app;
- search over note and category name in all months, accent-insensitive, in effect only when the search change revises AC-01;
- M1 showing only the Ledger and Add tabs;
- the provisional device matrix of Pixel_API_36 for every PR and API 24 at milestones, until the owner's phone is known;
- the lead defaults: the kind of a saved entry cannot change, an empty note is stored empty and shows the category name, and a draft lives only while its form is open;
- the 100-character description limit.

`DATA_MODEL.md`, `TECHSTACK.md` and `docs/delivery.md` SHALL no longer call the ceiling for those fields or the device matrix open or not agreed, and SHALL point to the recorded defaults, which the owner can overrule. `DATA_MODEL.md` SHALL say that category codes are checked in the rules and the repository, not in a SQLite `CHECK`.

#### Scenario: Defaults logged with their source
- WHEN the decision log in `docs/context.md` is read
- THEN each default above appears once, marked as set by the coordinating agent and not by the owner

#### Scenario: No stale open items
- WHEN `DATA_MODEL.md`, `TECHSTACK.md`, `docs/delivery.md` and the pending decisions in `docs/context.md` are read
- THEN none calls the bound for limit, plan and payment fields or the device matrix open or not agreed, and each points to the provisional default

#### Scenario: Out-of-scope files untouched
- WHEN the branch is compared with its merge base on the default branch
- THEN nothing under `prototype/` or `.github/` changed, and neither did `docs/spec.md`, `docs/prd.md`, `app.json` or `scripts/verify-apk.sh`
