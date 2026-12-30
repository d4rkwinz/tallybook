# Proposal: Lam Đêm shared visual parts

**Status**: approved

## Summary

Add tested Lam Đêm building blocks in a new `src/shared/ui` boundary: one tokens module, shared text styles, a button, a labelled input with an error message and a transaction row, with Vietnamese and English copy. Record-entry and later screens use these parts, so no screen sets its own colours or touch targets. The Ledger takes its colours from the tokens and looks the same. Both "no control" tests also catch a Pressable or Touchable without a role. Nothing visible changes in the running app.

## Motivation

Today the Ledger keeps its own colour table (`src/features/ledger/LedgerScreen.tsx:5-14`), and `App.tsx` repeats a white literal (`src/app/App.tsx:30`). Record-entry (M1, AC-01 to AC-04) is the next screen. It needs a Save button, labelled fields with inline errors (AC-02, AC-04) and a transaction row on the Ledger (AC-01). Without shared parts, each screen would copy colours, sizes and accessibility rules, and AC-15 (localized accessible names, no clipped values) would be checked screen by screen. The "no control" tests query only the `button` and `link` roles and `TextInput` (`src/features/ledger/LedgerScreen.test.tsx:41-47`, `src/app/App.test.tsx:104-122`). A Pressable or Touchable without a role spreads its press handlers onto a host view with no role (`Pressable.js:337`, `TouchableOpacity.js:343`, RN 0.86.3), so those tests do not see it.

## Requirements

### Problem Statement
Screens have no shared, tested source for the Lam Đêm colours, sizes, touch targets and accessible controls, and the "no control" tests miss controls without a role.

### Target Users
The builders of record-entry and later screens, and through them the people who use Tallybook in Vietnamese or English, including people who use TalkBack or large text.

### User Stories
1. As a builder of record-entry, I want a button, a labelled input and a transaction row that already meet the Lam Đêm look and the Android accessibility targets, so that the form reuses them and does not set its own colours or touch targets.
2. As a person who reads the Ledger with large text, I want the amount of every row to stay visible in full, so that I never misread a value.
3. As a TalkBack user, I want each control to have a role, a localized name and its state, so that I know what it does and when it is disabled or busy.
4. As a reviewer, I want the "no control" tests to fail for any pressable element, with or without a role, so that a control cannot reach the empty Ledger unseen.

### Success Criteria
- [ ] Every Lam Đêm light-surface colour, spacing, radius and text size is in `src/shared/ui/tokens.ts` with the prototype value, and no other non-test source file under `src` holds a hex colour
- [ ] The Ledger's rendered styles equal those of the base commit
- [ ] Every text colour pair the components render reaches at least 4.5:1, and the pairs below the AA threshold are reported here
- [ ] Button, input and row report role, accessible name and state, and every control is at least 48 dp high
- [ ] The row shows the category name for an empty description, formats signed amounts in both languages up to 9,999,999,999, and keeps the amount whole with a long description and at font scale 2
- [ ] The category names and kind words exist in Vietnamese and English
- [ ] The shared no-control check fails for a role-less Pressable or Touchable, both "no control" tests use it, and the Ledger still renders no control

### Constraints
- Preserve `prototype/lam-dem.html` byte for byte (AGENTS.md); DESIGN.md roles are the reference (`DESIGN.md:7-15`)
- 48 dp touch areas, 4.5:1 normal text and 3:1 large text contrast (`DESIGN.md:31`)
- An empty note is stored empty, and the Ledger shows the category name in its place (`docs/context.md:77`)
- Amounts are formatted with `src/shared/rules` (`src/shared/rules/formatAmount.ts:5`); the ceiling is 9,999,999,999 (`src/shared/rules/amount.ts:3`)
- Both locales; the English copy stays a draft (`docs/context.md:58,72`)
- No component is connected to a screen; the Ledger still renders no control (`.dev/specs/android-app/spec.md`, "No storage or entry actions")
- No new dependency; at most one Jest worker on the shared machine
- `App.test.tsx` changes only inside "opens no database and renders no control", on top of `clock-zone-and-storage-boundary`, keeping that test's name

### Open Questions
1. **Focus outline colour.** The prototype draws keyboard focus as a 2 px #8993EB outline (`prototype/lam-dem.html:11`). On white it reaches 2.82:1, below the 3:1 that WCAG 2.2 SC 1.4.11 asks of a focus indicator. Should the app keep #8993EB or use the action colour #244EDB (6.59:1), which the prototype already uses to outline a selected field (`prototype/lam-dem.html:148`)? Recommendation: #244EDB, approved by the owner or the design review. Until then the token keeps the approved #8993EB.
   - If #244EDB: change `colors.focusRing` and its literal in `src/shared/ui/tokens.test.ts`; the Button looks test reads the token and does not change — `src/shared/ui/tokens.ts`
2. **Category glyphs.** The prototype draws its category icons as inline SVG paths (`prototype/lam-dem.html:91,137`). The app has no SVG or icon package (`package.json:23-30`). Should the row show glyphs now? Recommendation: not in this change. The badge shows only the category fill. A separate change adds `react-native-svg` and draws the prototype paths.
   - If glyphs now: `npx expo install react-native-svg` adds native code, so the Android build must be rebuilt and checked on the emulator; `@expo/vector-icons` adds no native code (it uses `expo-font`, which `expo` already includes), but its icons are not the prototype's shapes
3. **Font scale at which the row stacks.** At which `fontScale` should the amount move to its own line? Recommendation: 1.3 and above (Android's "Large" step). The test checks 1 (side by side) and 2 (stacked), which holds for any threshold between them.
4. **Caption for an empty description.** The prototype stores the category name as the note (`prototype/lam-dem.html:174`), so its row shows the category name twice. The settled rule stores the note empty and shows the category name in its place (`docs/context.md:77`). Should the small category line still show when the title already is the category name? Recommendation: hide it to avoid the repeat. Until answered the row keeps the prototype rendering (title and caption).
5. **Input outline contrast.** The input's inset fill #F1F5FB reaches only 1.09:1 against the white canvas. That fails 3:1 if the fill alone has to identify the field (WCAG SC 1.4.11). Recommendation: keep the approved fill, because the visible label and the 2 dp focus border identify the field. Ask the design review to confirm. The divider (1.20:1) and the badge fills (1.12–1.18:1) are decorative and exempt.
6. **Ledger sizes that differ from the prototype.** The Ledger month is 17 px (prototype 21 px), top padding 12 (17), summary padding 20 (16/18/14) and summary label 14 px (13 px) (`src/features/ledger/LedgerScreen.tsx:60-135`, `prototype/lam-dem.html:58-64`). This change keeps the Ledger's styles as they are. Should a later change align them with the tokens? Recommendation: yes, as a separate change after a design review, because it changes the running app.
7. **Busy look of the button.** The prototype has no busy state. Recommendation: a small `ActivityIndicator` in the label colour before the label, with the label kept. Until answered the busy button reports `busy: true`, ignores presses and looks like the disabled button.
8. **Row accessible name.** The proposed name is "description, category, kind word amount", for example "Phở, Ăn uống, Chi 45.000 ₫". For income in English the category and the kind word are both "Income". Is this order and wording right? Recommendation: keep it for now. Settle it when the English copy is approved.

## Scope

### In Scope

- `src/shared/ui/tokens.ts` and `contrast.ts`, with tests
- `src/shared/ui/textStyles.ts`, `Button.tsx`, `LabelledInput.tsx`, `TransactionRow.tsx`, with tests, including the touch-target test
- `src/shared/i18n/entryCopy.ts`, with test
- `src/testing/controls.ts`, with test; both "no control" tests call it
- The Ledger and App colours moved to tokens, with the Ledger styles test
- `src/shared/ui/boundary.test.ts`
- The `shared/ui` row in `ARCHITECTURE.md` and the Architecture line of `.dev/project.md`

### Out of Scope

- Forms, navigation, the date picker, storage, charts and the budget ring (M2)
- Connecting any component to a screen
- `prototype/`, `docs/spec.md`, `docs/prd.md`, `.github/`
- New dependencies, including fonts and icons (Open Question 2)
- Aligning the Ledger's sizes with the prototype (Open Question 6)
- The narrow-width (≤354 px) prototype variants; their values are recorded as tokens but no component switches on width yet
- Device checks (TalkBack, 200 % text, keyboard): they follow at the M1 exit

## Affected Areas

| Area | Impact |
|------|--------|
| `src/shared/ui/` | New: tokens, contrast, text styles, three components, tests |
| `src/shared/i18n/entryCopy.ts` | New copy module; `strings.ts` unchanged |
| `src/testing/controls.ts` | New test helper next to `storageImports.ts` |
| `src/features/ledger/LedgerScreen.tsx` | Colours from tokens; same styles |
| `src/app/App.tsx` | Safe-area colour from tokens |
| `src/features/ledger/LedgerScreen.test.tsx` | No-control test renamed "renders no control" and uses the helper |
| `src/app/App.test.tsx` | Control assertions of "opens no database and renders no control" use the helper |
| `ARCHITECTURE.md`, `.dev/project.md` | Name the `shared/ui` boundary |

Owner-review paths (`.orpus/config.toml:24`): none. The change does not touch `prototype/`, `.dev/config.yaml`, `docs/spec.md`, `docs/prd.md`, `docs/context.md` or `docs/delivery.md`.

## Dependencies

- `clock-zone-and-storage-boundary` merges first; this change merges `origin/main` before code and edits `App.test.tsx` on top of it
- `entry-storage` touches no file of this change

## Risks

| Risk | Mitigation |
|------|------------|
| Jest renders no layout, so "no clipped amount" is proven only by structure | Tests check no line limit, no shrink and stacking at font scale 2; TalkBack and 200 % text on hardware follow at the M1 exit (`docs/delivery.md:117`) |
| What `fontScale` jest-expo returns without a mock is unknown | Every row test mocks `useWindowDimensions` explicitly |
| Conflict in `App.test.tsx` with the in-flight fix | Merge main first and change only the three control lines; keep the test name |
| The detector could flag a future ScrollView or list | It keys on `onClick`, which Pressability sets and ScrollView does not; the plain-tree case includes a ScrollView |
| Rounded font weights and no letter spacing differ slightly from the prototype | Recorded in tokens; checked in the design review |

## Decision Rationale (WHY)

### Why `src/shared/ui`?

**Context:** Record-entry (Ledger feature), Budget (M2) and Recurring (M3) all need the same tokens and controls. ARCHITECTURE.md gives features their own screens and keeps `shared/rules` pure, and `shared/i18n` already sits under `shared` outside the listed boundaries.
**Decision:** A new `src/shared/ui` boundary for tokens and presentational components. It may import `react`, `react-native`, `shared/rules` and `shared/i18n`, and nothing from `app`, `features`, `platform` or `data`. Copy and language come in as props, as `LedgerScreen` does today.
**Alternatives:** `src/features/ledger/components`, not chosen because Budget and Recurring would then import from another feature. Putting the tokens in `shared/rules`, not chosen because rules must stay free of React and UI (`src/shared/rules/boundary.test.ts`).
**Trade-offs:** One more boundary to document and guard with a test. The components stay unused until record-entry lands.

### Contrast of the token pairs (WCAG 2.x)

| Pair | Ratio | Result |
|------|-------|--------|
| Main text #162235 on white / on inset #F1F5FB | 15.98 / 14.60 | AA |
| Secondary text #526176 on white / on inset | 6.31 / 5.76 | AA |
| Action #244EDB on white / on inset; white on action | 6.59 / 6.02 / 6.59 | AA |
| Error #B42332 on white / on inset | 6.51 / 5.95 | AA |
| Income #12684F on white | 6.73 | AA |
| Warning #894900 on white | 6.96 | AA |
| Summary label #D2DEEF on navy #10213D / on glow #24467C | 11.81 / 6.88 | AA |
| White on navy / on glow | 16.07 / 9.37 | AA |
| Remaining #99F2DF on navy / on glow | 12.33 / 7.19 | AA |
| Over limit #FFC2B7 on navy / on glow | 10.45 / 6.09 | AA |
| #C0CDE3, #79E6D3, #84A8ED, #7994B8 on navy | 10.01, 10.77, 6.74, 5.16 | AA |
| Category glyph on its fill (food, shopping, transport, household, entertainment, other, income) | 5.30, 5.64, 5.51, 5.27, 4.70, 6.44, 5.10 | AA |
| Focus outline #8993EB on white | 2.82 | **Fails 3:1** (non-text, SC 1.4.11), Open Question 1 |
| Input fill #F1F5FB on white | 1.09 | **Fails 3:1** if the fill alone identifies the field, Open Question 5 |
| Divider #E5EBF2 on white; badge fills on white | 1.20; 1.12–1.18 | Decorative, exempt |
