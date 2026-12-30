# Proposal: Check VND amounts and local dates with pure rules

**Status**: approved

## Summary

Add pure, tested rules in `src/shared/rules` that parse, check and format VND amounts, local dates and months, and entry fields, so storage and forms can rely on them. Move the shared types out of `src/app`, and give App a platform clock that reads local today in the device time zone on return to the foreground and once a minute, so the shown month never goes stale.

## Motivation

No money, date or entry rule exists (searched: `parseAmount|isSafeInteger|LocalDate|categoryCode` in `src/`). The docs fix the rules: a grammar-first VND parser with a lexical ceiling check, checked safe-integer arithmetic, and Gregorian local dates never read as UTC with a refresh on resume, midnight or zone change (`DATA_MODEL.md` Money and time, lines 22-25 at base b5e6881). AC-02 covers invalid paste, the maximum, overflow, invalid dates and future actuals (`docs/spec.md:10`). Today the month comes from `currentLocalMonth()` once per render, with nothing to refresh it (`src/platform/clock.ts:3-5`, `src/app/App.tsx:14`). `platform` and `features` import types from `app` (`src/platform/clock.ts:1`, `src/platform/locale.ts:3`, `src/features/ledger/LedgerScreen.tsx:3`), the reverse of the layering in `ARCHITECTURE.md:7-11`.

## Requirements

### Problem Statement
Storage and forms need amount, date and entry rules they can trust, and the Ledger month must follow the local calendar day, but neither exists.

### Target Users
The builders of entry-storage and record-entry, who call these rules; the tester and reviewer, who check them per language and zone; the person using the app, who sees the right month and gets the same answer for the same input.

### User Stories
1. As a builder, I want one pure parser for VND amounts per language, with typed reasons, so that every form rejects the same inputs without user text in the rules.
2. As a builder, I want a numeric amount check and checked add, subtract and sum, so that the repository and totals never accept an out-of-range or overflowing value.
3. As a builder, I want LocalDate and LocalMonth types with validation, comparison, month stepping and a future check against a given today, so that no code goes through UTC.
4. As a builder, I want entry kind, category code and description rules, so that storage enforces the same codes, pairing and limit as the form.
5. As a person using the app, I want the Ledger month to change at local midnight, on return to the app and after a clock or zone change, so that it is never stale.
6. As a reviewer, I want the clock tests to run in three zones through `npm test` and CI, so that a UTC bug fails the build.
7. As the owner, I want the coordinator's defaults recorded as such, not as owner decisions, so that I can see and overrule them.

### Success Criteria
- [ ] Every row of the Vietnamese, English and numeric amount tables in `design.md` gives the listed value or reason (C2 to C6).
- [ ] Grouped digits are `1.234.567` in Vietnamese and `1,234,567` in English, round-trip in their language and are rejected by the other language's parser from 1000 up (C7, C8).
- [ ] Checked add, subtract and sum return `overflow` and `unsafe-operand` without a partial total (C9, C10).
- [ ] Every row of the date tables in `design.md` gives the listed result, including the range ends and the six future-check rows (C11 to C13).
- [ ] All 12 months format in both languages (C14).
- [ ] The seven stored category codes are exactly the lead's list, unknown codes and kinds are rejected, income pairing holds, and the 100-character description limit counts code points after NFC without changing the text (C15 to C17).
- [ ] `src/shared/rules` is pure and nothing outside `src/app` imports it (C18).
- [ ] `npm test` runs the clock zone tests in three zones with an offset guard and a test count, and the runner fails on a UTC date or a missing file (C19, C20).
- [ ] The clock refreshes on foreground, at midnight while open, and within 60 s after a clock or zone change, and the Ledger month follows it (C21 to C25, C28).
- [ ] `docs/context.md` logs the coordinator defaults as such, and the other docs no longer call them open (C26); out-of-scope files are untouched (C27).

### Constraints
- VND only, at most 9,999,999,999 VND per entry, no future-dated entries (settled by owner) — `docs/context.md:19`
- Grammar before stripping, lexical ceiling check before conversion, no silent truncation — `DATA_MODEL.md` Money and time
- Safe integers and checked arithmetic — `DATA_MODEL.md` Money and time
- Gregorian YYYY-MM-DD and YYYY-MM, never via UTC; refresh on resume, midnight or zone change — `DATA_MODEL.md` Money and time
- `shared/rules` has no device, UI or database import; device APIs stay in `platform` — `ARCHITECTURE.md:9-11`, `AGENTS.md:9`
- Seven categories in prototype order, income separate — `prototype/lam-dem.html:112`, `prototype/lam-dem.html:138`
- The ceiling is a parameter with the default 9,999,999,999; the rules return reason codes, no user text (brief)
- The future check runs on create or when the date changes, not when another field changes (brief); the save path reads today again at save time (record-entry)
- Clock tests as separate Jest processes in three zones through `npm test` (brief)
- Lead decision 1: the parser removes only outer U+0020 or U+00A0 and one trailing ₫ with any U+0020 or U+00A0 before it; leading zeros, space or NBSP grouping and full-width digits are `malformed`
- Lead decision 2: `Strings` and its tables live in `src/shared/i18n/strings.ts`
- Lead decision 3: the stored category codes are `food`, `shopping`, `transport`, `household`, `entertainment`, `other`, `income`
- Lead decision 4: a clock or zone change made while the app is open shows within at most 60 s
- Lead decision 5: the 100-character description limit is logged in `docs/context.md` as a coordinator default
- Lead decision 6: the description rule does not trim; outer spaces are counted and kept
- Description characters are Unicode code points after NFC normalization (delegated by the brief)
- The coordinator defaults are recorded in `docs/context.md` as defaults set by the coordinating agent, not as owner decisions (brief)
- Owner-review: the PR edits `docs/context.md` and `docs/delivery.md` (`.orpus/config.toml:24`); the contract is proposed with `--owner-review`
- `package.json` and `docs/setup.md` edits stay small; standalone-test-build changes both and merges first (brief)
- No personal paths, emails, session IDs or secrets in any file, commit or PR (brief)

### Open Questions
- None. The six questions of the first draft are answered by the lead (Constraints, lead decisions 1 to 6). The device probe of 2026-12-30 gave row A of the probe table in `design.md`, so the clock design, the `android-app` spec and C28 stay as written.

## Scope

### In Scope

- `src/shared/rules`: language, amount parsing and `checkAmount`, checked arithmetic, amount formatting, local date and month, month names, entry rules, boundary test
- Type moves: `Language` → `src/shared/rules/language.ts`; `LocalMonth` → `src/shared/rules/localDate.ts` (now `YYYY-MM`); `Strings` and tables → `src/shared/i18n/strings.ts`; `DeviceLanguageCode` → `src/platform/locale.ts`; every import updated
- `src/platform/clock.ts` (`localToday(now, timeZone)`), `deviceTimeZone()` in `src/platform/locale.ts`, `src/platform/useLocalToday.ts`; App uses them
- Zone runs: `scripts/jest-time-zones.cjs`, `posttest` and `testPathIgnorePatterns` in `package.json`
- One device probe before the contract, with a scratch change that was never committed (done, row A)
- Docs: coordinator defaults in `docs/context.md`; alignment in `DATA_MODEL.md`, `TECHSTACK.md`, `docs/delivery.md`; zone runs in `docs/setup.md`; `.dev/project.md` architecture paragraph

### Out of Scope

- Database, migrations and the 1,234,567 storage round trip (entry-storage)
- Forms, the save-time clock read and the device check of Hermes NFC (record-entry)
- New UI components, colours and the no-control tests (lam-dem-components); category display names in the string tables (with the Add form)
- `.github/`, `scripts/verify-apk.sh`, `app.json` and backup rules (standalone-test-build)
- The first App test timing (the separate tooling change)
- `prototype/`, `docs/spec.md` (search wording changes later, with search), `docs/prd.md`
- Placement of the ₫ unit in English (the screen places it; `formatAmountDigits` returns digits only)

## Affected Areas

| Area | Impact |
|------|--------|
| `src/shared/rules`, `src/shared/i18n` | New pure modules and moved types |
| `src/app`, `src/features/ledger`, `src/platform` | Import updates; zone-aware clock; App month |
| `package.json`, `scripts/jest-time-zones.cjs` | Zone runs after `npm test` |
| `docs/context.md`, `docs/delivery.md` | Owner-review: defaults and alignment |
| `DATA_MODEL.md`, `TECHSTACK.md`, `docs/setup.md`, `.dev/project.md` | Alignment and project state |

## Dependencies

- The device probe ran on 2026-12-30 and gave row A (`tasks.md` Notes)
- standalone-test-build merges first; this branch rebases on it before the contract
- The lead approves the proposal; the tester ACKs the contract before any code; the owner merges, or a grant given with `--owner-review` covers it

## Risks

| Risk | Mitigation |
|------|------------|
| Hermes caches the zone offset of `Date` until restart (`hermes-interfaces.h:74`, confirmed by the probe), and expo-localization sends no event on a zone change | `localToday` reads the zone from `getCalendars()` at each refresh and formats with `Intl` in that zone, both live in the probe; the local getters are only the last fallback |
| `Intl.DateTimeFormat` with `timeZone` on Hermes at API 24 is unproved | The probe covers API 36; API 24 at the milestone check; the local-getter fallback handles an unknown zone |
| Merge overlap with standalone-test-build in `package.json`, `docs/setup.md`, `.dev/project.md` and the end of the decision table | Small hunks; rebase before the contract; C27 fetches `origin/main` first |
| `src/app/App.test.tsx`, `src/platform/clock.test.ts` and the moved tests change existing files | Criteria name new files or commands; the PR is owner-review anyway |

## Decision Rationale (WHY)

### Why branded-string dates, a grammar-first parser without `Intl`, a minute timer and zone runs through `posttest`?

**Context:** The rules must behave the same in Node tests, on Hermes and in every zone, and storage keeps TEXT dates (`DATA_MODEL.md:7`, Money and time).
**Decision:** `LocalDate` and `LocalMonth` are validated strings with string arithmetic and no `Date`. The parser trims only the agreed outer forms, checks the whole grammar, then strips, then compares digit strings with the ceiling, then converts. Formatting inserts separators in code. Only the platform clock touches `Date` and `Intl`, reading the zone from the device at each refresh. One self-renewing timeout to the next whole minute covers midnight, clock changes and zone changes. `posttest` starts Jest once per zone with `TZ` on the child and checks the test count.
**Alternatives:** A `{ year, month }` object (conversions at storage and comparison); `Intl.NumberFormat` for amounts (Hermes output unproved, en-US places ₫ first); a midnight timer plus a 60 s interval plus a `useCalendars` listener (three mechanisms, and the listener gets no event on a zone change); Jest projects per zone (one worker pool cannot hold three zones); `"test": "jest && …"` (moves `--ci` to the zone runner); a native time zone receiver (native code in a rules change).
**Trade-offs:** A new script and two `package.json` keys; a 60 s worst case for a change made while the app is open; a device probe and one device criterion.
