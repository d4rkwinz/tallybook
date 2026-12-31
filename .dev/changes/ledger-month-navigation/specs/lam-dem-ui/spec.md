# Delta for Lam Dem UI

The month step buttons of the Ledger. Their names live in a copy file of this change, `src/shared/i18n/monthNavigationCopy.ts`. Copy in quotes is draft copy listed in the proposal. The buttons ‹ and › are an owner decision of 2026-12-31 (passed on by the coordinating agent), and so are, from the answer "Đồng ý tất cả" on the step 3 list (L1), › dimmed and inactive on the current month and TalkBack reading the names "Tháng trước" and "Tháng sau". The names only in `accessibilityLabel`, the hidden glyphs and the look of a disabled button are lead defaults.

## ADDED Requirements

### Requirement: Month step buttons
The kit SHALL provide `MonthStepper`, which places a previous button and a next button around a slot for the month title. Each button SHALL show a glyph (‹ and ›) that is hidden from accessibility (`importantForAccessibility="no"` and `accessibilityElementsHidden`). Its name SHALL be only in `accessibilityLabel`, given by the caller ("Tháng trước" / "Previous month", "Tháng sau" / "Next month"), and SHALL NOT be rendered as text. Each button SHALL have the role `button`, a touch target of at least 48 dp and the focus outline when focused. Each SHALL have its own `disabled` state, which ignores presses and reports `disabled: true`. The component SHALL import nothing from `src/features`, `src/app`, `src/data` or `src/platform`.

#### Scenario: Names without text
- WHEN the stepper renders with the names "Tháng trước" and "Tháng sau"
- THEN each button has the role `button`, its name in `accessibilityLabel` and a touch target of at least 48 dp, no text node holds "Tháng trước" or "Tháng sau", and the glyphs are hidden from accessibility

#### Scenario: Disabled next
- WHEN the stepper renders with next disabled and both buttons are pressed
- THEN the previous handler ran once, the next handler did not run, and next reports `disabled: true`
