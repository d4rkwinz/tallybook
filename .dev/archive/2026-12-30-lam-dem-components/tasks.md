# Tasks: lam-dem-components

## Progress: [15/15]

## 1. Tokens and the Ledger move

- [x] 1.1 Merge `origin/main` after `clock-zone-and-storage-boundary` lands; run `npm run typecheck` and `npm test -- --maxWorkers=1` on the merge before any code
- [x] 1.2 Record `src/features/ledger/ledgerBaseline.json` (full host tree in vi and en) from the unchanged Ledger, write `LedgerScreen.baseline.test.tsx` (imports only LedgerScreen, strings and the JSON), and see `checks/ledger-baseline.sh` pass on the base commit copy · Test: `src/features/ledger/LedgerScreen.baseline.test.tsx`
- [x] 1.3 Add `src/shared/ui/tokens.ts` with the light-surface colours, the category pairs, the focus outline (#244EDB, width 2, offset 2; decision 1), spacing, radii, text sizes, rounded font weights, touch target, pressed scale and disabled opacity, and no narrow-width token (change C); the test compares whole groups · Test: `src/shared/ui/tokens.test.ts`
- [x] 1.4 Add `src/shared/ui/contrast.ts` (`contrastRatio`); check every text pair at 4.5:1 and the focus outline at 3:1 on white and inset · Test: `src/shared/ui/contrast.test.ts`
- [x] 1.5 Replace the colour table in `src/features/ledger/LedgerScreen.tsx` and the white in `src/app/App.tsx` with tokens; sizes unchanged (decision 6); add `LedgerScreen.tokens.test.tsx`, which mocks the summary token and expects a different tree · Test: `src/features/ledger/LedgerScreen.baseline.test.tsx`, `src/features/ledger/LedgerScreen.tokens.test.tsx`
- [x] 1.6 Add the UI boundary test: allowed imports, no hex literal outside tokens, no `allowFontScaling={false}` and no `maxFontSizeMultiplier` (change E); no rule against importing components (change B) · Test: `src/shared/ui/boundary.test.ts`

## 2. Copy, text styles, button and input

- [x] 2.1 Add `src/shared/i18n/entryCopy.ts` with the seven category names and the kind words in both languages · Test: `src/shared/i18n/entryCopy.test.ts`
- [x] 2.2 Add `src/shared/ui/textStyles.ts` and `src/shared/ui/Button.tsx` (variants; pressed scale; focus outline with gap; disabled at 0.38; busy with a spinner before the label, label kept, opacity 1 (decision 7); role, name and state) · Test: `src/shared/ui/Button.test.tsx`
- [x] 2.3 Add `src/shared/ui/LabelledInput.tsx` (label as name, focus border, error message as hint, an always-mounted polite live region that holds only the message (change H), disabled, amount emphasis) · Test: `src/shared/ui/LabelledInput.test.tsx`

## 3. Transaction row and touch targets

- [x] 3.1 Add `src/shared/ui/TransactionRow.tsx` (fill-only badge hidden from accessibility (decision 2); title rule and hidden caption when the title is the category name (decision 4); signed amount with `formatAmountDigits`; wrap and stacking from font scale 1.3 (decision 3); one accessible item with a name that says no part twice (decision 8); button with pressed and focused looks only with an action, no role without one (change G)) · Test: `src/shared/ui/TransactionRow.test.tsx`
- [x] 3.2 Check that every control is at least 48 dp high and every button at least 48 dp wide (change F) · Test: `src/shared/ui/touchTarget.test.tsx`

## 4. No-control check and docs

- [x] 4.1 Add `src/testing/controls.ts` (`findControls`, `expectNoControls`) counting TextInput, Switch, interactive roles and press handlers (change D), and prove it with wrong and plain trees · Test: `src/testing/controls.test.tsx`
- [x] 4.2 Use `expectNoControls` in `src/features/ledger/LedgerScreen.test.tsx` (test renamed "renders no control") and in `src/app/App.test.tsx` ("opens no database and renders no control", name kept); check with the command of criterion `no-control-tests-use-detector` (change A) · Test: `src/features/ledger/LedgerScreen.test.tsx`, `src/app/App.test.tsx`
- [x] 4.3 Add the `shared/ui` row to `ARCHITECTURE.md` and name `src/shared/ui` and `src/testing` in `.dev/project.md`; checked by reading the diff and the relative links
- [x] 4.4 Commit, then run `npm run typecheck`, `npm test -- --maxWorkers=1`, every command of `criteria.draft.json` (the three `checks/*.sh` scripts and the no-control command; `planted-control.sh` reads the committed HEAD), and `shasum -a 256 prototype/lam-dem.html` against README.md

---

## Notes
- The components are connected to no screen in this change; the no-control tests prove it. Record-entry imports them later.
- No new dependency. Category badges have no glyph (decision 2).
- Device checks at the M1 exit, not provable in Jest: TalkBack reading order and the live-region announcement, 200 % text on a narrow phone, keyboard focus with the 2 dp gap.
- Design review list: focus outline #244EDB (decision 1), input fill (decision 5), Ledger sizes (decision 6).
- Apply base: b0e65bd
- Mode: tdd
- Test command: npm test -- --maxWorkers=1
- Review: external (the Orpus tester and reviewer evaluate the PR against contract rev 3)
- Companion skills: loaded none; not installed react-native-skills
- Task 1.2 records a characterization baseline: it passes on the unchanged Ledger by design. Its RED evidence is checks/ledger-baseline.sh on the base commit copy (exit 0) and the token mock test of task 1.5.
- Probe 1.3: `src/shared/ui/tokens.ts:61`: centralAction 18 -> 17 -> `holds every Lam Dem colour, size and radius from the approved prototype` fails
- Task 1.4 RED test kept after one change: the pair count literal was 25, a counting error; the list holds 27 pairs (11 component text pairs, 7 glyphs, 7 on-navy, 2 warning).
- Probe 1.4: `src/shared/ui/contrast.ts:14`: green weight 0.7152 -> 0.0722 -> `computes WCAG ratios` fails
- Probe 1.5: `src/features/ledger/LedgerScreen.tsx:96`: summary background colors.summary -> colors.summaryGlow -> `renders the recorded tree of the base commit in Vietnamese and English` fails
- Task 1.6 is a guard test and passes on compliant code; fault run: "#FFFFFF" in src/app/App.tsx makes it fail naming app/App.tsx (restored with git checkout).

### Reconciliation: Phase 1 (2026-12-30)
**Planned tasks**: 6
**Completed**: 6
**Discovered tasks**: None
**Risks identified**: None
**Plan adjustments**: None
- Probe 2.1: `src/shared/i18n/entryCopy.ts:17`: Sinh hoạt -> Sinh hoat -> `holds the category and kind names in Vietnamese and English` fails
- Probe 2.2: `src/shared/ui/Button.tsx:34`: disabled={disabled || busy} -> disabled={disabled} -> `reports role, label and state, ignores presses while disabled or busy, and styles each state from the tokens` fails
- Probe 2.3: `src/shared/ui/LabelledInput.tsx:52`: accessibilityLiveRegion polite -> none -> `keeps the live region mounted and changes only its message` fails

### Reconciliation: Phase 2 (2026-12-30)
**Planned tasks**: 3
**Completed**: 3
**Discovered tasks**: None
**Risks identified**: None
**Plan adjustments**: None
- Task 3.1 RED tests changed in two places, both test bugs, not spec changes: the long-text fixture was 99 code points and is padded to exactly 100; the RangeError check was not awaited and now is.
- Probe 3.1: `src/shared/ui/TransactionRow.tsx:11`: STACKING_FONT_SCALE 1.3 -> 1.25 -> `keeps the full amount visible with a long description and stacks it from font scale 1.3` fails
- Task 3.1: the row-accessibility check with the shared no-control helper is added in task 4.1, because the helper is written there.
- Task 3.2 fault run: Button minWidth 44 makes `gives every control a touch target of at least 48 dp` fail (restored with git checkout).

### Reconciliation: Phase 3 (2026-12-30)
**Planned tasks**: 2
**Completed**: 2
**Discovered tasks**: None
**Risks identified**: None
**Plan adjustments**: None
- Task 4.1 RED tests changed in one way, a test bug, not a spec change: the `view.unmount()` calls between renders are removed, because after an unmount the next render result in RNTL 14 exposed an empty tree, so the wrong trees did not throw. Each new render replaces the previous tree.
- Task 4.1: `expectNoControls(screen)` is added to `is read as one item without repeats and is a button with pressed and focused looks only when it has an action` for the row without an action (added line only).
- Probe 4.1: `src/testing/controls.ts:28`: onClick removed from the press handlers -> `fails for a role-less Pressable or Touchable, a Switch or an interactive role and passes for plain views` fails
- Task 4.2: test-only task, so no probe; the planted-control script is the fault run (see 4.4).
- Task 4.4 gates on 60257d4: typecheck passed; `npm test -- --maxWorkers=1` 35 suites and 96 tests passed, then the zone runs passed (Asia/Ho_Chi_Minh, America/Los_Angeles, Pacific/Kiritimati); the four command criteria exit 0 (ledger baseline, no-control tests use the detector, planted control caught, components not connected); all 15 test criteria passed by name; the three script digests match the criterion texts; the prototype digest matches README.md. The ci-check criterion is left to CI.
- Comment scan: new-comments.js left the TSX files unscanned; a grep of the added lines found no code comment (one hit is a fixture string in boundary.test.ts).

### Reconciliation: Phase 4 (2026-12-30)
**Planned tasks**: 4
**Completed**: 4
**Discovered tasks**: None
**Risks identified**: feat/entry-storage may also edit ARCHITECTURE.md and .dev/project.md; the edits here are one table row and one sentence.
**Plan adjustments**: None
Verified: Complete 60257d4 `npm test -- --maxWorkers=1`
