# Lam Dem UI Specification

## Purpose

The shared Lam Đêm UI kit: the design tokens taken from the approved prototype, and the presentational button, labelled input and transaction row built from them, with their contrast, touch-target, accessibility and font-scale rules in both languages. It also covers the test check that a screen renders no control, and the boundary that keeps the kit free of screens, device APIs and stray colours.

## Requirements

### Requirement: Design tokens from the approved prototype
The system SHALL hold the colours, spacing, corner radii, text sizes and touch-target size of the approved Lam Đêm light surface in one module, `src/shared/ui/tokens.ts`, with the values of `prototype/lam-dem.html` and `DESIGN.md`. The colours SHALL be the canvas #FFFFFF, inset #F1F5FB, divider #E5EBF2, main text #162235, secondary text #526176, summary #10213D, summary glow #24467C, summary label #D2DEEF, action #244EDB, white on action, remaining #99F2DF and over limit #FFC2B7 on navy, error #B42332, income #12684F, warning #894900, the on-navy colours #C0CDE3, #79E6D3, #84A8ED and #7994B8, and the seven category fill and glyph pairs: food #FFF0DF/#A44916, shopping #EEE9FF/#6643C2, transport #E5EDFF/#2957C3, household #E0F5ED/#197058, entertainment #FFE7EF/#B53C68, other #F0F1F5/#51566A, income #E1F4EB/#17734C. The focus outline on white and on the inset SHALL be the action colour #244EDB, 2 dp wide with a 2 dp gap (outline offset), instead of the prototype's #8993EB, which reaches only 2.82:1 on white (lead decision 1). The focus outline of a control on the navy summary SHALL be `focusOutlineOnNavy`, the prototype's #8993EB, 2 dp wide with a 2 dp gap (record-entry-ledger, lead default). Illustration art, the earlier dark theme declarations and the narrow-width (≤354 px) variants are not tokens (change C). No non-test source file under `src` outside `src/shared/ui/tokens.ts` SHALL hold a hex colour literal.

#### Scenario: Token values
- WHEN the tokens module is read
- THEN each token group equals exactly the values named in the test, with no extra key, the focus outline is #244EDB and the on-navy focus outline #8993EB, each with width 2 and offset 2, the touch target is 48, the pressed scale 0.966 and the disabled opacity 0.38

#### Scenario: Narrow-width or unlisted token
- WHEN a token such as a 14 dp narrow side padding is added to a token group
- THEN the token test fails

#### Scenario: Stray colour literal
- WHEN a non-test source file under `src` outside `src/shared/ui/tokens.ts` holds a literal such as `#FFFFFF`
- THEN the UI boundary test fails and names the file

### Requirement: Contrast of token pairs
Every text colour and background pair that the components render SHALL reach a contrast ratio of at least 4.5:1, and the focus outline SHALL reach at least 3:1 against white and against the inset, computed with the WCAG 2.x relative-luminance formula. The on-navy focus outline SHALL reach at least 3:1 against the summary #10213D and the glow #24467C (record-entry-ledger). The input fill #F1F5FB stays as approved (1.09:1 on white), because the visible label and the focus border identify the field (lead decision 5).

#### Scenario: Text pairs pass
- WHEN the ratio is computed for main text, secondary text, action, error and income on white and on the inset, white on action, and each category glyph colour on its fill (kept for later glyphs)
- THEN every ratio is at least 4.5

#### Scenario: Navy and warning pairs pass
- WHEN the ratio is computed for #D2DEEF, #99F2DF, #FFC2B7, #C0CDE3, #79E6D3, #84A8ED and #7994B8 on #10213D, and for the warning #894900 on #FFFFFF and on #F1F5FB
- THEN every ratio is at least 4.5

#### Scenario: Focus outline passes
- WHEN the ratio of the focus outline colour is computed against white and against the inset
- THEN both ratios are at least 3

#### Scenario: On-navy outline passes (record-entry-ledger)
- WHEN the ratio of the on-navy focus outline is computed against #10213D and #24467C
- THEN both ratios are at least 3, and the test also shows that #244EDB on #10213D is below 3, so it fails if the on-navy token is set to the white-surface outline

#### Scenario: Ratio function
- WHEN the ratio of #FFFFFF to #000000 and of #FFFFFF to #FFFFFF is computed
- THEN the results are 21 and 1

### Requirement: Button
The system SHALL provide a button with the variants primary (white text on action), secondary (main text on the inset) and destructive (error text on a clear background). It SHALL have the accessibility role `button` and its visible text as its accessible name. When disabled it SHALL report the disabled state, use the disabled opacity and ignore presses. When busy it SHALL report the busy state, show a spinner before the label, keep the label and its accessible name, stay at full opacity and ignore presses (lead decision 7). Pressed SHALL scale it to the pressed scale, and keyboard focus SHALL draw the focus outline with its gap.

#### Scenario: Press
- WHEN an enabled button is pressed once
- THEN its handler runs once

#### Scenario: Disabled
- WHEN a disabled button is pressed
- THEN its handler does not run, `accessibilityState` holds `disabled: true`, the name is unchanged and the opacity is 0.38

#### Scenario: Busy
- WHEN a busy button is pressed
- THEN its handler does not run, `accessibilityState` holds `busy: true`, an `ActivityIndicator` comes before the label, the label and the name are unchanged and the opacity is 1

#### Scenario: Pressed and focused looks on the rendered node
- WHEN the test fires, for each variant, `fireEvent(node, 'responderGrant', touchEvent)` and later `fireEvent(node, 'responderRelease', touchEvent)`, then `fireEvent(node, 'focus')` and later `fireEvent(node, 'blur')` on the rendered host node with the role `button`, and reads its flattened style, never an exported style function
- THEN while held the style has the pressed scale, while focused an outline of width 2, colour #244EDB and offset 2, and at rest, after the release and after blur no scale transform and no outline. A probe on Node 24.24.0 with RNTL 14.2 showed that these events change the rendered style of a Pressable, and that `fireEvent(node, 'pressIn')` does not, because Pressable passes no `onPressIn` to its host view

#### Scenario: Variant colours
- WHEN each variant renders at rest
- THEN primary has backgroundColor #244EDB with a #FFFFFF label, secondary #F1F5FB with #162235, and destructive a transparent background with #B42332

### Requirement: Labelled input
The system SHALL provide a text input with a visible label, whose accessible name is the label text. It SHALL use the inset fill, 15 dp corners, 14 dp padding and 16 sp text. Focus SHALL draw a 2 dp border in the action colour. Under the field a polite live region SHALL stay mounted at all times and hold only the current error message, empty when there is none, so that Android can announce a new message (change H). The error message SHALL show in the error colour and SHALL be the field's accessibility hint. When disabled the field SHALL not be editable, SHALL report the disabled state and SHALL take the disabled opacity 0.38; the `amount` emphasis SHALL use 32 sp text. The field SHALL show its `value` and pass each change of the text to `onChangeText`. A ref given to the input SHALL reach the field, so that a form can focus the first field with an error. The props type SHALL not accept `readOnly`, `aria-label`, `aria-disabled`, `accessibilityState` or `placeholderTextColor`, and the field SHALL keep its own name and disabled state if they are passed anyway.

#### Scenario: Label and error
- WHEN the input renders with the label "Số tiền (₫)" and the error "Chỉ nhập số tiền bằng đồng."
- THEN the field is found by the label, the label is also visible text, the rendered field has backgroundColor #F1F5FB, borderRadius 15, padding 14 and fontSize 16, the message is shown in #B42332 and the field's hint is the message

#### Scenario: Live region stays mounted
- WHEN the input renders without an error and then with the error "Chỉ nhập số tiền bằng đồng."
- THEN before the error the live region exists, is polite and holds no text, and after it the same region (same test ID, still polite) holds the message

#### Scenario: No error
- WHEN the input renders without an error
- THEN no message text is shown and the field's `accessibilityHint` is undefined

#### Scenario: Focus and disabled
- WHEN the test fires `fireEvent(field, 'focus')`, then `fireEvent(field, 'blur')`, on the rendered field, and then renders it disabled
- THEN the border read from the rendered field is the action colour after focus and gone after blur, and disabled makes it not editable with `disabled: true` and opacity 0.38, and the `amount` emphasis renders fontSize 32

#### Scenario: Value and typing
- WHEN the input renders with the value "45000" and the test fires `changeText` with "46000"
- THEN the field shows "45000" and `onChangeText` is called once with "46000"

#### Scenario: Ref and refused props
- WHEN the input renders with a ref, and separately renders disabled with `readOnly={false}`, `aria-label`, `aria-disabled={false}` and `accessibilityState` forced past the type
- THEN the ref reaches the field and focuses it, the type check refuses each of those props and `placeholderTextColor`, and the field keeps its label as its name, is not editable and reports `disabled: true`

### Requirement: Touch targets
Every control in `src/shared/ui` SHALL have a touch target of at least 48 dp in height, and every button SHALL also be at least 48 dp wide (change F).

#### Scenario: Minimum size
- WHEN each button variant, the input and a transaction row with an action render
- THEN on the node that receives the press (the host node with the press handler, or the TextInput) the flattened style has a minimum height of at least 48 and no height or maxHeight below 48, each button also a minimum width of at least 48, and the row a minimum height of 59

### Requirement: Transaction row display
The transaction row SHALL show the category badge, the title, the category name as a caption and the signed amount. It SHALL read its copy from `entryCopy[language]` and SHALL take no copy prop (record-entry-ledger). The title SHALL be the description, or the category name when the description is blank, that is empty or only white space (`description.trim() === ''`, record-entry-ledger), and the row SHALL leave the entry it was given unchanged. When the title is the category name, the caption SHALL be hidden (lead decision 4). The amount SHALL be formatted with `formatAmountDigits` for the display language, with `−` (U+2212) before an expense in the main text colour, `+` before income in the income colour, and a smaller ` ₫` unit. The badge shows the category fill without a glyph (lead decision 2).

#### Scenario: Empty description
- WHEN a Food expense with an empty description renders in Vietnamese and in English
- THEN "Ăn uống" or "Food" appears exactly once, as the title, and the entry's description is still the empty string

#### Scenario: Description of spaces (record-entry-ledger)
- WHEN a Food expense whose description is three spaces renders in Vietnamese
- THEN the title is "Ăn uống", no caption is shown, and the entry's description is still three spaces

#### Scenario: Copy follows the language (record-entry-ledger)
- WHEN a Food expense "Phở" of 45000 renders with `language="en"`
- THEN its caption is "Food" and its name is "Phở, Food, Expense 45,000 ₫", and passing a `copy` prop fails the type check

#### Scenario: Description with caption
- WHEN a Food expense "Phở" renders in Vietnamese
- THEN the title is "Phở" and the caption is "Ăn uống"

#### Scenario: Signed amounts
- WHEN an expense of 45000 renders in Vietnamese and an income of 900000 in English
- THEN the row shows "−45.000 ₫" and "+900,000 ₫", the income amount in #12684F and the expense amount in #162235, not #12684F, and the ₫ unit is its own Text with a smaller fontSize than the digits

#### Scenario: Largest amount
- WHEN an expense of 9999999999 renders in Vietnamese and in English
- THEN the row shows "−9.999.999.999 ₫" and "−9,999,999,999 ₫" in full

### Requirement: Transaction row keeps the amount visible
The amount SHALL never be cut: its text SHALL have no line limit and SHALL not shrink, and the title SHALL wrap instead; beside the amount, the block that holds the title SHALL take the free width and shrink. The font scale SHALL be rounded to two decimals before the comparison, because Android reports 1.3 as the single-precision value 1.2999999523162842. At a font scale of 1.3 or more the amount SHALL sit on its own line under the title; below 1.3 it SHALL sit beside the title (lead decision 3). No text in `src/shared/ui` SHALL turn off or cap font scaling: neither `allowFontScaling={false}` nor `maxFontSizeMultiplier` (change E).

#### Scenario: Long description
- WHEN a description of 100 characters renders with the amount 9999999999 at font scale 1
- THEN the title has no line limit and may shrink, the block that holds the title has flex 1 and flexShrink 1, and the amount has no line limit and does not shrink

#### Scenario: Font scale below the threshold
- WHEN the same row renders at font scale 1, 1.15 and 1.29, set through the API the component reads (a mock of `useWindowDimensions` or `PixelRatio.getFontScale`), not through a prop
- THEN the amount sits beside the title, and the rendered row node has flexDirection row

#### Scenario: Font scale at and above the threshold
- WHEN the same row renders at font scale 1.3, at the single-precision 1.3 that Android reports (`Math.fround(1.3)`) and at 2, set the same way
- THEN the amount sits on its own line under the title and shows its full text, and the rendered row node has flexDirection column

#### Scenario: No truncation props
- WHEN any row renders
- THEN no Text in it sets numberOfLines, adjustsFontSizeToFit or ellipsizeMode

#### Scenario: Font scaling turned off or capped
- WHEN a file in `src/shared/ui` sets `allowFontScaling` to false or sets `maxFontSizeMultiplier`
- THEN the UI boundary test fails and names the file

### Requirement: Transaction row accessibility
The row SHALL be read as one item whose accessible name, in the display language, is the description when it is not blank and not the kind word, then the category name unless it equals the description or the kind word, then the kind word and the formatted amount, with no part said twice (lead decision 8). A blank description is empty or only white space (record-entry-ledger). A row with an action SHALL have the role `button`, the pressed scale when pressed and the focus outline when focused. A row without an action SHALL be one accessible item with the same name and no role, and SHALL be no control (change G). The badge SHALL be hidden from accessibility.

#### Scenario: Names without repeats
- WHEN these rows render: a Vietnamese Food expense "Phở" of 45000, a Vietnamese Food expense with an empty description of 45000, an English income "Salary" of 900000, and an English income with an empty description of 900000
- THEN their names are "Phở, Ăn uống, Chi 45.000 ₫", "Ăn uống, Chi 45.000 ₫", "Salary, Income 900,000 ₫" and "Income 900,000 ₫"

#### Scenario: More names without repeats
- WHEN these rows render: an English Food expense "Lunch" of 45000, a Vietnamese income "Lương" of 900000, a Vietnamese income with an empty description of 900000, an English income whose description is "Income" of 900000, an English Food expense whose description is "Expense" of 45000, a Vietnamese income whose description is "Thu" of 900000, and an English Food expense whose typed description is "Food", of 45000
- THEN their names are "Lunch, Food, Expense 45,000 ₫", "Lương, Thu nhập, Thu 900.000 ₫", "Thu nhập, Thu 900.000 ₫", "Income 900,000 ₫", "Food, Expense 45,000 ₫", "Thu nhập, Thu 900.000 ₫" and "Food, Expense 45,000 ₫", and the last row shows no caption

#### Scenario: Blank description in the name (record-entry-ledger)
- WHEN a Vietnamese Food expense of 45000 whose description is three spaces renders
- THEN its name is "Ăn uống, Chi 45.000 ₫"

#### Scenario: Row with an action
- WHEN the "Phở" row renders with an action, and the test fires `fireEvent(node, 'responderGrant', touchEvent)`, `fireEvent(node, 'responderRelease', touchEvent)`, `fireEvent(node, 'focus')` and `fireEvent(node, 'blur')` on the rendered row node
- THEN it has the role `button`, pressing it runs the action once, and its rendered style holds the pressed scale while held and the focus outline (width 2, #244EDB, offset 2) while focused, and neither after the release or blur

#### Scenario: Row without an action
- WHEN the same row renders without an action
- THEN it is one accessible element with the same name and no role, and the shared no-control check passes on it

### Requirement: Entry copy in both languages
The system SHALL hold the seven category names and the two kind words in Vietnamese and English in `src/shared/i18n`, with the same keys in both languages and no empty value: Ăn uống, Mua sắm, Di chuyển, Sinh hoạt, Giải trí, Khác, Thu nhập, Chi and Thu; Food, Shopping, Transport, Household, Entertainment, Other, Income, Expense and Income.

#### Scenario: Copy parity
- WHEN the Vietnamese and English entry copy are compared
- THEN each has one name per category code and both kind words, and every value equals the text above

### Requirement: No-control check catches role-less controls
The shared test helper `src/testing/controls.ts` SHALL count as a control every `TextInput`, every `Switch`, every host node with an interactive role (`button`, `link`, `checkbox`, `switch`, `radio`, `tab`, `menuitem`, `togglebutton`, `adjustable`, `combobox`, `spinbutton`, `searchbox`, `imagebutton`, `slider`, `option`), every host node that carries a press handler, whatever its role, and every host node with touch or responder handlers of its own (change D). A ScrollView or a FlatList of plain rows SHALL still pass, as rendered by the Jest preset. A test that claims a tree has no control SHALL use it. From record-entry-ledger the Ledger and the App have controls, so their "no control" tests retire.

#### Scenario: Wrong trees
- WHEN the check runs on a tree with a Pressable without a role, a TouchableOpacity without a role, a TouchableHighlight, a TouchableWithoutFeedback around a View, a Text with an `onPress`, a `Switch`, or a View with the role `checkbox`, `switch`, `radio`, `tab` or `menuitem`
- THEN it fails for each tree and names the kind of control found

#### Scenario: More wrong trees
- WHEN the check runs on a View or a Pressable with the `role` prop (`button`, `link`, `checkbox`), a Pressable with only `onLongPress`, only `onPressIn` or only `onPressOut`, a View with `accessibilityActions` and `onAccessibilityAction`, a View with the `role` prop `slider` or `option`, a View with a touch handler, PanResponder handlers or only `onStartShouldSetResponder`, or a role-less Pressable inside a subtree hidden by `accessibilityElementsHidden` or `importantForAccessibility="no-hide-descendants"`
- THEN it fails for each tree

#### Scenario: Plain tree
- WHEN the check runs on a tree of View, Text, Image and ScrollView without handlers, a FlatList of plain Text rows, a View with `accessible` and an accessibility label but no role, and a hidden View without a handler
- THEN it passes

#### Scenario: A row without an action stays no control (record-entry-ledger)
- WHEN a transaction row without an action renders on the Ledger
- THEN the check passes on that row's subtree

### Requirement: UI kit boundary
Files in `src/shared/ui` SHALL import only `react`, `react-native`, `src/shared/rules`, `src/shared/i18n` and each other, by any import form: static `import`, `require(...)`, dynamic `import(...)` and `export ... from`. Colour literals that only the tokens module may hold are 3, 4, 6 and 8 digit hex values, `rgb(`, `rgba(`, `hsl(`, `hsla(`, and the quoted colour values `'white'` and `'black'`; `transparent` is allowed, and white or black as words in names or comments are not literals. Screens may import and use the components (record-entry-ledger connects them).

#### Scenario: Forbidden import
- WHEN a file in `src/shared/ui` imports `expo-localization`, `src/platform`, `src/features` or `src/app` by a static import, `require(...)`, `import(...)` or `export ... from`
- THEN the UI boundary test fails and names the file and the specifier

#### Scenario: Colour literal forms
- WHEN a non-test source file outside the tokens module holds `#FFF`, `#FFFA`, `#FFFFFF`, `#FFFFFFAA`, `rgb(0,0,0)`, `rgba(0,0,0,1)`, `hsl(0,0%,0%)`, `hsla(0,0%,0%,1)`, `'white'` or `"black"`
- THEN the UI boundary test fails and names the file; `'transparent'`, a name such as `whiteSpace` and a comment that says black are not flagged

#### Scenario: Allowed import
- WHEN a file in `src/shared/ui` imports `react-native`, `../rules/formatAmount` or `../i18n/entryCopy`
- THEN the UI boundary test does not flag it

### Requirement: No font-scale limits anywhere in src
No non-test file under `src`, not only in `src/shared/ui`, and not `index.ts` at the root, SHALL turn off font scaling (`allowFontScaling={false}`, `allowFontScaling: false`, also through `Text.defaultProps`) or cap it (`maxFontSizeMultiplier`).

#### Scenario: Font scaling turned off in a screen (record-entry-ledger)
- WHEN a non-test file in `src/features/ledger` sets `allowFontScaling={false}`, one in `src/app` sets `maxFontSizeMultiplier={1.5}`, or `index.ts` sets `Text.defaultProps = { allowFontScaling: false }`
- THEN the font-scale test fails and names the file

#### Scenario: Plain files pass (record-entry-ledger)
- WHEN the font-scale test reads every non-test file under `src` of the head and `index.ts`
- THEN it finds no file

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

---

## Removed Requirements

### Requirement: Ledger looks the same after the move
Removed: 2026-12-31
Reason: it proved that PR 8 moved colours into tokens without changing the rendered Ledger of the base commit 84ec183. The Ledger now gains the kind toggle, state messages, day groups and rows, so the recorded tree is no longer the Ledger's tree and the title "of the base commit" would become false. `LedgerScreen.baseline.test.tsx`, `ledgerBaseline.json` and `LedgerScreen.tokens.test.tsx` are deleted with it and are not re-recorded under the same name (PR 8 merge critique, item 4). The token colours on the Ledger stay covered by the stray-colour rule and by the new Ledger tests, which read colours from the rendered tree.
Original Change: record-entry-ledger
