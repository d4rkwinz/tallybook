# Delta for Lam Dem UI

Three kit parts that the entry form will use: the category picker (item 5 of the PR 8 merge critique), the `LabelledInput` limits (half of item 7) and a disabled state of the kind toggle, which the form locks while a save runs. `LabelledInput` already omits `onFocus` and `onBlur`; a form focuses a field through its ref and needs neither. The category picker in place of the prototype's select is a departure for the design review.

## ADDED Requirements

### Requirement: Labelled input refuses limits
`LabelledInput` SHALL refuse `allowFontScaling`, `maxFontSizeMultiplier` and `maxLength` in its props type, so that no field caps the text size or cuts a pasted text silently (AC-02), an amount field included.

#### Scenario: Refused input props
- WHEN a caller passes `allowFontScaling`, `maxFontSizeMultiplier` or `maxLength` to `LabelledInput`
- THEN the type check fails on each, and each `@ts-expect-error` line of the test is needed

### Requirement: Category picker
The kit SHALL provide a category picker for the six expense codes in the order food, shopping, transport, household, entertainment, other, as a view with the role `radiogroup`, named "Danh mục" / "Category", whose options have the role `radio`, their names from `entryCopy[language]`, their badge fill hidden from accessibility, the chosen one reported as `checked`, a touch target of at least 48 dp and the focus outline when focused. It SHALL take a `disabled` state that ignores presses and reports `disabled: true` on each option.

#### Scenario: Six options in order
- WHEN the picker renders in English with `household` chosen
- THEN the group is named "Category", the options read Food, Shopping, Transport, Household, Entertainment and Other in that order and only Household reports `checked: true`

#### Scenario: Choice
- WHEN Shopping is pressed
- THEN the change handler is called once with `shopping`

#### Scenario: Disabled
- WHEN the picker is disabled and Food is pressed
- THEN the handler is not called and every option reports `disabled: true`

## MODIFIED Requirements

### Requirement: Kind toggle
The kit SHALL provide a two-option toggle with the role `radio` on each option inside a view with the role `radiogroup`, the selected option reported as `checked: true` and the other as `checked: false`, a touch target of at least 48 dp, the pressed scale when pressed, and a focus outline from `focusOutlineOnNavy` when its `surface` is `navy` and from `focusOutline` when it is `light`. Its labels come from the caller. It SHALL take an optional `disabled` state, so that a form can lock it while a save runs: when true, a press on an option calls nothing and each option reports `disabled: true` together with its `checked` state, with the disabled opacity of the kit; when it is not given, each option reports `checked` alone and behaves as before.

#### Scenario: Selection and change (record-entry-ledger)
- WHEN the toggle renders "Đã chi" selected and "Đã thu" is pressed
- THEN the change handler is called once with the second value, and after the rerender "Đã thu" reports `checked: true` and "Đã chi" `checked: false`

#### Scenario: Outline by surface (record-entry-ledger)
- WHEN an option is focused on the navy surface and on the light surface
- THEN the rendered outline colour is #8993EB and #244EDB, each width 2 and offset 2

#### Scenario: Disabled while a save runs
- WHEN the toggle renders "Đã chi" selected with `disabled`, and each option is pressed
- THEN the change handler is not called, "Đã chi" reports `checked: true, disabled: true` and "Đã thu" `checked: false, disabled: true`, and both show the disabled opacity; without `disabled` both options call the handler and report `checked` alone
