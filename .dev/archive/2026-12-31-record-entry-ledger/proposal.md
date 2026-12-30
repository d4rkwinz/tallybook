# Proposal: The Ledger on stored data

**Status**: approved

## Summary

The app opens the ledger database at its composition root and the Ledger shows the opener's state, then the month's rows by day under the "Đã chi / Đã thu" toggle with each kind's total, in Vietnamese and English. It writes no entry. The Add form follows in record-entry-form.

## Motivation

Today the Ledger renders a fixed `0` and the empty message and reads nothing (`src/features/ledger/LedgerScreen.tsx:25-44`). PR 7 delivers the opener, migration 1, `listMonth` and `monthTotals`. Reads come before writes so that the opener's states and the month snapshot are proven on the device before any write path exists (critique of record-entry, "The lead's leanings").

## Requirements

### Problem Statement
The Ledger does not show stored data or the opener's state, so an error or a slow read would look like an empty month.

### Target Users
A person who records personal spending and income in VND on an Android phone, in Vietnamese or English.

### User Stories
1. As a person, I want the Ledger to show the month's rows by day and each kind's total under its own toggle, so that I see what I spent and earned.
2. As a person, I want to see that the ledger is opening, reading, or could not be opened, so that I never take an error or a wait for an empty month.

### Success Criteria
- [ ] The Ledger shows opening, failed with retry, too-new without retry, a reading state, and data only from a snapshot of the shown month (ledger-screen: Ledger follows the opener state; One month snapshot).
- [ ] F1 shows 170,000 ₫ spent and 900,000 ₫ income under their toggles, by day with the prototype's labels and day sums, in the stored order, in both languages (Rows by day under the kind toggle).
- [ ] Rows and totals come from one snapshot and agree on a real opener (One month snapshot: Rows and totals agree).
- [ ] The month follows local today while `ledgerMonth` is null, and the kind survives a rerender (Month and kind held by the app).

### Constraints
- Settled by the owner: VND only, at most 9,999,999,999 VND per entry, device-only storage, application ID com.kobiqx.tallybook (`docs/context.md:19-21`).
- Expo SDK 57 with minimum Android API 24 is the current default; the owner has not objected, but it is not a formal approval (`docs/context.md:17`, `.dev/project.md:18`). Feature-first MVVM is the owner's choice (`ARCHITECTURE.md:3`).
- Recorded defaults, not owner decisions (`docs/context.md:35-42`): fixed categories with stored codes; income uses `income` only; an empty note shows the category name.
- Lead defaults of 2026-12-30, not owner decisions: two changes, ledger then form (decision 1); day groups as in the prototype, with labels and the day's sum from the same snapshot (decision 4); the on-navy outline #8993EB (decision 6); this change's build is not handed to the owner (decision 7).
- Storage names as in PR 7: `ledgerDatabase`, `DatabaseOpener`, `OpenerState`, `MonthList`, `MonthTotals`, `StoredEntry`, `monthOf`.
- The approved prototype is read only.

### Open Questions
- None that blocks this change. The Vietnamese copy is a draft: the lead merges it as a draft and the owner approves it before release (`docs/context.md:46`).

## Scope

### In Scope

- `src/app/ledgerStorage.ts` with `ledgerDatabase()`; the port type in `src/features/ledger/ports.ts`.
- `useLedgerMonth`: opener states read with `getState()`, one snapshot per month, reading state, late results dropped, read retry, stored-value problems and overflow.
- `LedgerScreen` with `month`, `kind` and `onKindChange` props; `KindToggle` on navy; day groups with labels and sums; rows of the selected kind.
- `formatDayLabel(date, today, language)` pure rule: "Hôm nay", "Hôm qua", "19 tháng 5"; "Today", "Yesterday", "May 19".
- App state `ledgerMonth` (null follows local today) and `kind`.
- Kit corrections: TransactionRow reads `entryCopy[language]` and treats a blank note as empty; `focusOutlineOnNavy`; a font-scale scan over all of `src`.
- Retired tests and the adjusted App tests, as listed below; `.dev/project.md`.

### Out of Scope

- The Add form, navigation tabs, the date dialog, `LabelledInput` limits and the category picker: record-entry-form.
- Edit, delete, month navigation, search, charts, budget and remaining, recurring, category glyphs, backup.
- Separate change: U1, the AST import scanner, which merges before this change's code.
- Separate change: record-entry-form, then month-navigation directly after it (lead decision 3).

## Departures from the approved prototype

For the design review; none is an owner decision.

| Departure | Why |
|---|---|
| Summary shows only the kind's total: no remaining, usage ring or chart | Budget and charts are M2 (`docs/delivery.md:7`) |
| Focus outline #244EDB on white instead of #8993EB | Lead decision 1 of PR 8, contrast 2.82:1 |
| Day sum under the income toggle is the day's income | The prototype sums the shown rows (`prototype/lam-dem.html:144,156`); this is the simplest reading of it, listed because the prototype shows it only under Đã chi in its sample |
| No year in day labels | The prototype has none; the month label carries the year |
| Rows have no tap action | Edit is a later change |

## Affected Areas

| Area | Impact |
|------|--------|
| `src/app/App.tsx`, new `src/app/ledgerStorage.ts` | Composition root, month and kind state |
| `src/features/ledger/*` | Port, view model, screen |
| `src/shared/ui/TransactionRow.tsx`, `tokens.ts`, new `KindToggle.tsx` | Kit corrections and toggle |
| `src/shared/i18n/ledgerCopy.ts` | New copy (no key added to `strings` or `entryCopy`) |
| `src/shared/rules/formatDayLabel.ts` | New pure rule |
| `.dev/project.md` | Current state |

### Tests and requirements this change replaces

| Existing item | Replaced by | Why |
|---|---|---|
| `LedgerScreen.baseline.test.tsx`, `ledgerBaseline.json` (requirement "Ledger looks the same after the move") | Deleted with the requirement | The Ledger tree changes |
| `LedgerScreen.tokens.test.tsx` | Deleted; new Ledger tests read colours from the rendered tree | It compared against the retired baseline |
| `LedgerScreen.test.tsx` "renders no control" and its empty-Ledger tests | Retired; new `LedgerScreen.states.test.tsx`, `LedgerScreen.month.test.tsx` | The Ledger gains controls and takes state from the opener |
| `App.test.tsx` "opens no database and renders no control" | Retired; new `src/app/storageBoundary.test.ts`, `src/app/App.storage.test.tsx` | The App opens the database at the root |
| `App.test.tsx`, `App.month.test.tsx`, `App.zoneError.test.tsx` (other tests) | Kept; each mocks `../data/ledgerDatabase` with a ready opener on `node:sqlite`, and each check of "0 ₫" or the empty message right after `render` becomes `await findBy…` after the snapshot (`App.test.tsx:31-38,56-57` read them at once today); the month test also expects the new month's snapshot | A real opener answers later than the first render |
| `TransactionRow.test.tsx`, `touchTarget.test.tsx` | Kept; the `copy` prop is removed from their calls | Item 8 |
| `tokens.test.ts` | Kept; gains `focusOutlineOnNavy` | New token |
| `src/shared/ui/boundary.test.ts` | Unchanged; new `src/testing/fontScale.test.ts` scans all of `src` | Item 7, without editing a pinned file |
| android-app "Empty Ledger on launch", scenario "No storage or entry actions" | MODIFIED | The rule said record-entry opens it |
| lam-dem-ui scenarios "Components not connected in this rev", "Planted control in a copy of the head", "Ledger and App" | Dropped in the MODIFIED requirements | Screens now use the kit and have controls |

## Dependencies

- PR 7 (entry-storage) and U1 merged into main before any code of this change.
- No new package.

### Owner-review paths and orpus risks

- No owner-review path: the change touches no `prototype/`, `.dev/config.yaml`, `docs/spec.md`, `docs/prd.md`, `docs/context.md` or `docs/delivery.md`.
- The task tier is owner-review (it reads money entries); the lead decides the grant.
- Criteria name new test files; edits of existing test files are judged in `a-existing-test-scope`, which pins no file.
- Gate `[chain] mode = "note"`: a tester FAIL stops the merge.

## Risks

| Risk | Mitigation |
|------|------------|
| A stale state reaches the subscriber | Every subscriber reads `getState()`; a test passes a wrong argument |
| Rows and total from two moments | One snapshot, both reads in one tick; a real-opener test queues a save between them |
| Old rows under a new month label | The reading state whenever the snapshot is not of the shown month |
| The App tests read the empty Ledger before the opener answers | `findBy…` after the snapshot, named in the table above |
| This build is taken for a usable app | Not handed to the owner (lead decision 7) |

## Decision Rationale (WHY)

### Why one snapshot per month?

**Context:** rows and totals are two reads (`listMonth`, `monthTotals`); a save between them gave 0 rows and 45,000 spent in the critique's run.
**Decision:** call both in one tick, so they are adjacent in the one storage queue, and publish them together.
**Alternatives:** compute totals from the rows in the view model; not chosen, because `monthTotals` already folds with checked math in storage and reports overflow by kind.
**Trade-offs:** two reads per refresh.

### Why month and kind in `src/app`?

**Context:** after a save the form will set the month and kind; the Ledger must follow midnight when the person has not chosen a month.
**Decision:** `ledgerMonth: null` follows local today; `kind` lives beside it; the screen takes both as props so the form change does not rewrite it.
**Alternatives:** state inside `LedgerScreen`; not chosen, because it resets to Spent after Add.
**Trade-offs:** one more prop pair.
