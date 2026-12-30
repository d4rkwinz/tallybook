# Architecture Blueprint: lam-dem-components

## Design Summary
A new `src/shared/ui` boundary holds the Lam Đêm tokens, the shared text styles and three components (button, labelled input, transaction row) that record-entry will use. The Ledger takes its colours from the tokens with no visible change, and a shared test helper lets both "no control" tests catch a Pressable or Touchable without a role, a Switch and any interactive role.

## Lead decisions applied (2026-12-30)
The lead review approved the proposal with these decisions; where they differ from `proposal.md`, they win. They are lead defaults, not owner decisions.

| Decision | Recorded as |
|----------|-------------|
| 1. Focus outline #244EDB, 2 dp wide with a 2 dp gap | Token `focus` = { colour #244EDB, width 2, offset 2 }; button and row focused looks; contrast ≥ 3:1 on white and inset; on the design-review list |
| 2. No glyphs | Badge shows the category fill only; no dependency |
| 3. Stack at font scale ≥ 1.3 | Row tests at 1, 1.15 (beside) and 1.3, 2 (stacked) |
| 4. Hide the caption when the title is the category name | Row test: category name appears once for an empty description |
| 5. Keep the input fill | Contrast requirement records 1.09:1 as accepted; on the design-review list |
| 6. Ledger sizes later | Out of scope; Ledger styles test pins today's sizes |
| 7. Busy: spinner before the label, label kept, full opacity | Button test: ActivityIndicator before the label, opacity 1, `busy: true`, presses ignored |
| 8. Row name says no part twice | Row test with four names (description or not, English income) |
| A. Fix the command criterion | `no-control-tests-use-detector` reads Jest's JSON report and requires both full test names to have status `passed` |
| B. No rule against importing components | Dropped from the boundary test |
| C. No narrow-width tokens | Token test compares whole groups, so an added key fails |
| D. Detector counts Switch and interactive roles | Detector test adds a Switch and Views with checkbox, switch, radio, tab and menuitem roles |
| E. Refuse `maxFontSizeMultiplier` | Boundary test refuses it next to `allowFontScaling={false}` |
| F. Buttons at least 48 dp wide | Touch-target test checks `minWidth` of each button variant |
| G. Row without action is one item, no role; row with action has pressed and focused looks | Row accessibility test |
| H. Live region stays mounted | Input test: region exists empty before the error and is the same node after; announcement is a TalkBack check at the M1 exit |

## Tester points applied to contract rev 2 (2026-12-30)
The tester acked rev 1 with CHANGES and 13 points; the coordinator added remarks. Rev 2 records all of them.

| Point | Recorded as |
|-------|-------------|
| 1. Ledger baseline | `ledger-looks-the-same` now compares the full host tree with `src/features/ledger/ledgerBaseline.json` in `LedgerScreen.baseline.test.tsx`, which never imports the tokens; new command `ledger-baseline-matches-base-commit` runs `checks/ledger-baseline.sh` (base commit copy with linked node_modules); new test `ledger-follows-tokens` in `LedgerScreen.tokens.test.tsx` mocks the summary token |
| 2. Components not connected | New command `components-not-connected` runs `checks/components-not-connected.sh`; it allows the kit's own files, test files and imports of the tokens module only. Evidence for this rev, not a repository test |
| 3. Detector | `no-control-detector` adds the `role` prop, `onLongPress`/`onPressIn`/`onPressOut` alone, accessibility actions, hidden subtrees, and a hidden View that passes |
| 4. Planted control | New command `no-control-tests-catch-a-planted-control` runs `checks/planted-control.sh` on a copy of HEAD; exits 0 only if both tests fail |
| 5. Button looks | Read from the rendered role-button node after `fireEvent(node, 'responderGrant', touchEvent)`/`'responderRelease'` and `'focus'`/`'blur'`; no scale or outline at rest; variant colours |
| 6. Input looks | Visible label, rendered field styles, focus border after `fireEvent(field, 'focus')` gone after `'blur'`, hint undefined without error |
| 7. Touch targets | Measured on the node that receives the press; no height or maxHeight below 48; row minHeight 59 |
| 8. Font scale | Through `useWindowDimensions` or `PixelRatio.getFontScale` mocks; 1.29 beside; flexDirection on the rendered node; no numberOfLines, adjustsFontSizeToFit or ellipsizeMode |
| 9. Row names | Four more names, including a typed "Food" description with no caption |
| 10. Amount unit | The ₫ unit is its own smaller Text; an expense is not in #12684F |
| 11. Contrast | On-navy colours and the warning on white and inset at 4.5:1 or more |
| 12. Category pairs | Listed with their values in `tokens-match-prototype` and the spec |
| 13. Boundary | Colour literals: 3/4/6/8 digit hex, rgb(, rgba(, hsl(, hsla(, quoted 'white' and 'black' (not words in names or comments), transparent allowed; import forms include require(, import() and export-from |

The probe for points 5 and 6 ran on Node 24.24.0 with RNTL 14.2 in a scratch copy outside the repository. It found:
- `fireEvent(host, 'pressIn')` leaves a Pressable's rendered style unchanged, because the host has no `onPressIn`, and RNTL 14 has no `fireEvent.pressIn` helper.
- `fireEvent(host, 'responderGrant', touchEvent)` sets the pressed style, and `'responderRelease'` clears it.
- `userEvent.press` releases before the test can read the pressed style; `userEvent.longPress` shows it mid-press.
- `fireEvent(node, 'focus')` and `'blur'` change the rendered style of both a Pressable and a TextInput.

The point 1 copy was proven on 2026-12-30: `sh checks/ledger-baseline.sh src/features/ledger/LedgerScreen.test.tsx` ran the current Ledger test in a copy of the base commit (6 passed, exit 0). The default run fails until the baseline files exist. `checks/components-not-connected.sh` passes today. `checks/planted-control.sh` exits 1 today, because the current App no-control test still passes with a role-less Pressable planted in the Ledger. That is the gap this change closes.

PR text lists these as untested: the TalkBack announcement, layout at font scale 1.3 and 2, and the pressed and focus looks on a device.

## File Blueprint

### Files to CREATE
| File | Purpose | Phase |
|------|---------|-------|
| `src/shared/ui/tokens.ts` | Colours, category colour pairs, focus outline, spacing, radii, text sizes, font weights, touch target 48, pressed scale .966, disabled opacity .38; no narrow-width variants | 1 |
| `src/shared/ui/tokens.test.ts` | Each token group equals its prototype values exactly | 1 |
| `src/shared/ui/contrast.ts` | Pure `contrastRatio(foreground, background)` (WCAG 2.x) | 1 |
| `src/shared/ui/contrast.test.ts` | Ratio function, every text pair (≥ 4.5) and the focus outline (≥ 3) | 1 |
| `src/features/ledger/ledgerBaseline.json` | Full host tree of the Ledger in vi and en, recorded from the base commit | 1 |
| `src/features/ledger/LedgerScreen.baseline.test.tsx` | Compares the rendered tree with the JSON; imports only LedgerScreen, strings and the JSON | 1 |
| `src/features/ledger/LedgerScreen.tokens.test.tsx` | Mocks the summary token and expects a different tree | 1 |
| `.dev/changes/lam-dem-components/checks/ledger-baseline.sh` | Evidence: runs the baseline test in a base commit copy | 1 |
| `.dev/changes/lam-dem-components/checks/components-not-connected.sh` | Evidence: nothing outside the kit uses more than its tokens | 1 |
| `.dev/changes/lam-dem-components/checks/planted-control.sh` | Evidence: a planted role-less Pressable fails both no-control tests | 1 |
| `src/shared/ui/boundary.test.ts` | Imports of `src/shared/ui`, no hex literal outside tokens, no `allowFontScaling={false}` or `maxFontSizeMultiplier` | 1 |
| `src/shared/i18n/entryCopy.ts` | Category names and kind words in both languages | 2 |
| `src/shared/i18n/entryCopy.test.ts` | Parity and exact copy | 2 |
| `src/shared/ui/textStyles.ts` | Shared text styles (row title, row caption, row amount, field label, field text, amount input, error message, button label) | 2 |
| `src/shared/ui/Button.tsx` | Button with variants and states; tests read its looks from the rendered node | 2 |
| `src/shared/ui/Button.test.tsx` | Role, name, states and looks | 2 |
| `src/shared/ui/LabelledInput.tsx` | Labelled input with focus, error, disabled and an always-mounted live region | 2 |
| `src/shared/ui/LabelledInput.test.tsx` | Label, error, focus, disabled, live region | 2 |
| `src/shared/ui/TransactionRow.tsx` | Row with badge, display rule, caption rule, signed amount, font-scale stacking, accessible name | 3 |
| `src/shared/ui/TransactionRow.test.tsx` | Display rule, amounts, long text, font scale, accessibility | 3 |
| `src/shared/ui/touchTarget.test.tsx` | Every control at least 48 dp high; buttons also 48 dp wide | 3 |
| `src/testing/controls.ts` | `findControls(root)` and `expectNoControls(screen)` test helper | 4 |
| `src/testing/controls.test.tsx` | Deliberately wrong trees and plain trees | 4 |

### Files to MODIFY
| File | Modifications | Phase |
|------|---------------|-------|
| `src/features/ledger/LedgerScreen.tsx` | Replace the local `colors` table with token imports; sizes unchanged | 1 |
| `src/app/App.tsx` | Safe-area background from `colors.canvas` | 1 |
| `src/features/ledger/LedgerScreen.test.tsx` | Rename "renders no button, link or text input" to "renders no control" and call `expectNoControls` | 4 |
| `src/app/App.test.tsx` | In "opens no database and renders no control", replace the three control assertions with `expectNoControls`; name and storage half unchanged | 4 |
| `ARCHITECTURE.md` | Add the `shared/ui` row: tokens and presentational components, no device, data or feature imports | 4 |
| `.dev/project.md` | Name `src/shared/ui` and `src/testing` in Architecture | 4 |

## Data Model and Interface Changes
None. No storage, schema or navigation change. New TypeScript interfaces:
- `ButtonProps = { label, onPress, variant?: 'primary' | 'secondary' | 'destructive', disabled?, busy?, testID? }`
- `LabelledInputProps = { label, value, onChangeText, error?, disabled?, emphasis?: 'amount', plus pass-through TextInput props such as keyboardType }`
- `TransactionRowProps = { entry: { kind, category, description, amount }, language, copy: EntryCopy, onPress? }`
- `EntryCopy = { expense, income, categories: Record<CategoryCode, string> }`

## Errors and Edge Cases
- Empty description: the title is the category name, the caption is hidden, and the entry object is not changed.
- A description equal to the category name: the caption is hidden as well (title equals category name).
- Amount 9,999,999,999: shown in full in both languages; amount text has no line limit and `flexShrink: 0`.
- Description of 100 characters: wraps with no line limit; the amount stays.
- Font scale: below 1.3 the amount is beside the title; at 1.3 and above it is on its own line.
- Negative or unsafe amount: `formatAmountDigits` throws a RangeError; stored amounts are checked before they reach the row, and the test documents the throw.
- Busy or disabled button pressed, or pressed twice while busy: the handler does not run.
- Error appears on the input: the always-mounted live region gets the message, and the field's hint becomes the message; clearing the error empties the region without unmounting it.
- Accessible names: in English the income category and the kind word are both "Income", so the category part is dropped; for an empty description the category is said once.

## Testing
- Tokens: `src/shared/ui/tokens.test.ts` (unit) compares each token group with `toEqual`, so a changed or added value fails.
- Ledger unchanged: `src/features/ledger/LedgerScreen.baseline.test.tsx` compares the full host tree with `ledgerBaseline.json`, recorded before the move; `checks/ledger-baseline.sh` proves the JSON is the base commit's tree; `LedgerScreen.tokens.test.tsx` proves the Ledger reads the tokens.
- Contrast: `src/shared/ui/contrast.test.ts` (unit).
- Components: `Button.test.tsx`, `LabelledInput.test.tsx`, `TransactionRow.test.tsx`, `touchTarget.test.tsx` (render with @testing-library/react-native). Pressed and focused looks are read from the flattened style of the rendered host node after `fireEvent(node, 'responderGrant', touchEvent)` / `'responderRelease'` and `fireEvent(node, 'focus')` / `'blur'`, never from an exported style function; the live region is found by test ID before and after the error; font scale is set through the API the row reads (a `useWindowDimensions` or `PixelRatio.getFontScale` mock) at 1, 1.15, 1.29, 1.3 and 2; sizes are measured on the node that receives the press.
- Copy: `src/shared/i18n/entryCopy.test.ts` (unit).
- No-control detector: `src/testing/controls.test.tsx` renders each wrong tree (role-less Pressable and Touchables, pressable Text, Switch, interactive roles) and expects the check to throw; renders plain trees and expects it to pass.
- Both no-control tests: the command criterion runs both files once with `--json --outputFile` and requires both full names to have status `passed` and the run to succeed. It was checked on 2026-12-30 against today's test names: pass when both pass (also with output sent to a file), fail when a name is missing, when a test is `it.skip` (status `pending`) and when one fails.
- Boundary: `src/shared/ui/boundary.test.ts` (source scan, like `src/shared/rules/boundary.test.ts`), with fixture strings for the failing and allowed cases.
- By hand only, not in this change: TalkBack reading order and the live-region announcement (change H), real 200 % text on a narrow phone, and real keyboard focus with the 2 dp gap. Jest renders no layout and no accessibility service, so these follow at the M1 exit on the device matrix (`docs/delivery.md:117`).
- Design review list: focus outline #244EDB instead of #8993EB (decision 1), input fill kept at 1.09:1 (decision 5), Ledger sizes (decision 6).

## Implementation Phases

### Phase 1: Tokens and the Ledger move
**Tasks**:
- [ ] 1.1 Merge `origin/main` (after `clock-zone-and-storage-boundary` lands) and run `npm test -- --maxWorkers=1`
- [ ] 1.2 Record `ledgerBaseline.json`, write `LedgerScreen.baseline.test.tsx`, and see `checks/ledger-baseline.sh` pass
- [ ] 1.3 Write `tokens.test.ts`, then `tokens.ts`
- [ ] 1.4 Write `contrast.test.ts`, then `contrast.ts`
- [ ] 1.5 Move the Ledger and App colours to tokens; the styles test still passes
- [ ] 1.6 Write `boundary.test.ts` for the UI kit

**Completion Criteria**: Ledger styles test, tokens test, contrast test and boundary test pass; typecheck passes.

### Phase 2: Copy, text styles, button and input
**Tasks**:
- [ ] 2.1 `entryCopy.test.ts`, then `entryCopy.ts`
- [ ] 2.2 `Button.test.tsx`, then `textStyles.ts` and `Button.tsx`
- [ ] 2.3 `LabelledInput.test.tsx`, then `LabelledInput.tsx`

**Completion Criteria**: copy, button and input tests pass.

### Phase 3: Transaction row and touch targets
**Tasks**:
- [ ] 3.1 `TransactionRow.test.tsx`, then `TransactionRow.tsx`
- [ ] 3.2 `touchTarget.test.tsx`

**Completion Criteria**: row and touch-target tests pass.

### Phase 4: No-control check and docs
**Tasks**:
- [ ] 4.1 `controls.test.tsx`, then `src/testing/controls.ts`
- [ ] 4.2 Use `expectNoControls` in `LedgerScreen.test.tsx` and `App.test.tsx`
- [ ] 4.3 Update `ARCHITECTURE.md` and `.dev/project.md`

**Completion Criteria**: full suite, typecheck and the criteria commands pass.

## Risks and Mitigations
| Risk | Mitigation |
|------|------------|
| Jest cannot see layout, so "no clipped amount" is proven only structurally | Structural checks (no line limit, no shrink, stacking from 1.3) plus the device check at the M1 exit |
| Android may not announce a live region that mounts with its text | The region stays mounted (decision H); the announcement joins the TalkBack checks at the M1 exit |
| The App test is also edited by `clock-zone-and-storage-boundary` | Merge main first; touch only the three control lines of that test and keep its name |
| A shared detector that counts every press handler would also flag a future ScrollView or list | The check counts `onClick`, which Pressability sets and ScrollView does not; the plain-tree case includes a ScrollView |
| `outlineOffset` support on Android | RN 0.86 supports `outline*` styles; Jest checks the computed style, and the visible gap is checked at the M1 exit |
| Prototype font weights are not RN weights | Round to the nearest hundred and record it in tokens |
| Letter spacing of the prototype is left out | Recorded as a visual difference for the design review |

## Open Questions
- None. Lead decisions 1–8 settle the proposal's open questions; items 1, 5 and 6 remain on the design-review list.
