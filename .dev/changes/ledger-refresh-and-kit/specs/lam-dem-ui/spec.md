# Delta for Lam Dem UI

Two kit parts that the entry form will use: the category picker (item 5 of the PR 8 merge critique) and the `LabelledInput` limits (half of item 7). `LabelledInput` already omits `onFocus` and `onBlur`; a form focuses a field through its ref and needs neither. The category picker in place of the prototype's select is a departure for the design review.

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
