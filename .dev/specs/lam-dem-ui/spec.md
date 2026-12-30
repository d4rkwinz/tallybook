# Lam Dem UI Specification

## Purpose

The shared Lam Đêm UI kit: the design tokens taken from the approved prototype, and the presentational button, labelled input and transaction row built from them, with their contrast, touch-target, accessibility and font-scale rules in both languages. It also covers the test check that a screen renders no control, and the boundary that keeps the kit free of screens, device APIs and stray colours.

## Requirements

### Requirement: Design tokens from the approved prototype
The system SHALL hold the colours, spacing, corner radii, text sizes and touch-target size of the approved Lam Đêm light surface in one module, `src/shared/ui/tokens.ts`, with the values of `prototype/lam-dem.html` and `DESIGN.md`. The colours SHALL be the canvas #FFFFFF, inset #F1F5FB, divider #E5EBF2, main text #162235, secondary text #526176, summary #10213D, summary glow #24467C, summary label #D2DEEF, action #244EDB, white on action, remaining #99F2DF and over limit #FFC2B7 on navy, error #B42332, income #12684F, warning #894900, the on-navy colours #C0CDE3, #79E6D3, #84A8ED and #7994B8, and the seven category fill and glyph pairs: food #FFF0DF/#A44916, shopping #EEE9FF/#6643C2, transport #E5EDFF/#2957C3, household #E0F5ED/#197058, entertainment #FFE7EF/#B53C68, other #F0F1F5/#51566A, income #E1F4EB/#17734C. The focus outline SHALL be the action colour #244EDB, 2 dp wide with a 2 dp gap (outline offset), instead of the prototype's #8993EB, which reaches only 2.82:1 on white (lead decision 1). Illustration art, the earlier dark theme declarations and the narrow-width (≤354 px) variants are not tokens (change C). No non-test source file under `src` outside `src/shared/ui/tokens.ts` SHALL hold a hex colour literal.

#### Scenario: Token values
- WHEN the tokens module is read
- THEN each token group equals exactly the values named in the test, with no extra key, the focus outline is #244EDB with width 2 and offset 2, the touch target is 48, the pressed scale 0.966 and the disabled opacity 0.38

#### Scenario: Narrow-width or unlisted token
- WHEN a token such as a 14 dp narrow side padding is added to a token group
- THEN the token test fails

#### Scenario: Stray colour literal
- WHEN a non-test source file under `src` outside `src/shared/ui/tokens.ts` holds a literal such as `#FFFFFF`
- THEN the UI boundary test fails and names the file

### Requirement: Ledger looks the same after the move
The Ledger screen and the app's safe area SHALL take their colours from the tokens module, and every rendered style of the Ledger SHALL stay as it is on the base commit, including its sizes that differ from the prototype. Aligning those sizes is a separate change after a design review (lead decision 6).

#### Scenario: Same rendered tree
- WHEN the Ledger renders in Vietnamese and in English
- THEN its full host tree (type, props, flattened style and text from `screen.toJSON()`) equals `src/features/ledger/ledgerBaseline.json`, compared by a test that imports only LedgerScreen, the strings and the JSON, never the tokens

#### Scenario: Baseline belongs to the base commit
- WHEN the baseline test and its JSON are copied into a copy of the base commit 84ec18320848 outside the repository, with node_modules linked, and run there
- THEN the test passes, so the recorded tree is the base code's tree

#### Scenario: Wrong token value
- WHEN the tokens module is mocked so that the summary colour is another value
- THEN the rendered Ledger tree no longer equals the baseline and the summary node carries the mocked colour

### Requirement: Contrast of token pairs
Every text colour and background pair that the components render SHALL reach a contrast ratio of at least 4.5:1, and the focus outline SHALL reach at least 3:1 against white and against the inset, computed with the WCAG 2.x relative-luminance formula. The input fill #F1F5FB stays as approved (1.09:1 on white), because the visible label and the focus border identify the field (lead decision 5).

#### Scenario: Text pairs pass
- WHEN the ratio is computed for main text, secondary text, action, error and income on white and on the inset, white on action, and each category glyph colour on its fill (kept for later glyphs)
- THEN every ratio is at least 4.5

#### Scenario: Navy and warning pairs pass
- WHEN the ratio is computed for #D2DEEF, #99F2DF, #FFC2B7, #C0CDE3, #79E6D3, #84A8ED and #7994B8 on #10213D, and for the warning #894900 on #FFFFFF and on #F1F5FB
- THEN every ratio is at least 4.5

#### Scenario: Focus outline passes
- WHEN the ratio of the focus outline colour is computed against white and against the inset
- THEN both ratios are at least 3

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
The transaction row SHALL show the category badge, the title, the category name as a caption and the signed amount. The title SHALL be the description, or the category name when the description is empty, and the row SHALL leave the entry it was given unchanged. When the title is the category name, the caption SHALL be hidden (lead decision 4). The amount SHALL be formatted with `formatAmountDigits` for the display language, with `−` (U+2212) before an expense in the main text colour, `+` before income in the income colour, and a smaller ` ₫` unit. The badge shows the category fill without a glyph in this change (lead decision 2).

#### Scenario: Empty description
- WHEN a Food expense with an empty description renders in Vietnamese and in English
- THEN "Ăn uống" or "Food" appears exactly once, as the title, and the entry's description is still the empty string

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
The row SHALL be read as one item whose accessible name, in the display language, is the description when it is not empty and not the kind word, then the category name unless it equals the description or the kind word, then the kind word and the formatted amount, with no part said twice (lead decision 8). A row with an action SHALL have the role `button`, the pressed scale when pressed and the focus outline when focused. A row without an action SHALL be one accessible item with the same name and no role, and SHALL be no control (change G). The badge SHALL be hidden from accessibility.

#### Scenario: Names without repeats
- WHEN these rows render: a Vietnamese Food expense "Phở" of 45000, a Vietnamese Food expense with an empty description of 45000, an English income "Salary" of 900000, and an English income with an empty description of 900000
- THEN their names are "Phở, Ăn uống, Chi 45.000 ₫", "Ăn uống, Chi 45.000 ₫", "Salary, Income 900,000 ₫" and "Income 900,000 ₫"

#### Scenario: More names without repeats
- WHEN these rows render: an English Food expense "Lunch" of 45000, a Vietnamese income "Lương" of 900000, a Vietnamese income with an empty description of 900000, an English income whose description is "Income" of 900000, an English Food expense whose description is "Expense" of 45000, a Vietnamese income whose description is "Thu" of 900000, and an English Food expense whose typed description is "Food", of 45000
- THEN their names are "Lunch, Food, Expense 45,000 ₫", "Lương, Thu nhập, Thu 900.000 ₫", "Thu nhập, Thu 900.000 ₫", "Income 900,000 ₫", "Food, Expense 45,000 ₫", "Thu nhập, Thu 900.000 ₫" and "Food, Expense 45,000 ₫", and the last row shows no caption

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
The shared test helper `src/testing/controls.ts` SHALL count as a control every `TextInput`, every `Switch`, every host node with an interactive role (`button`, `link`, `checkbox`, `switch`, `radio`, `tab`, `menuitem`, `togglebutton`, `adjustable`, `combobox`, `spinbutton`, `searchbox`, `imagebutton`, `slider`, `option`), every host node that carries a press handler, whatever its role, and every host node with touch or responder handlers of its own (change D). A ScrollView or a FlatList of plain rows SHALL still pass, as rendered by the Jest preset. The Ledger and App "no control" tests SHALL both use it, and the Ledger SHALL still render no control.

#### Scenario: Wrong trees
- WHEN the check runs on a tree with a Pressable without a role, a TouchableOpacity without a role, a TouchableHighlight, a TouchableWithoutFeedback around a View, a Text with an `onPress`, a `Switch`, or a View with the role `checkbox`, `switch`, `radio`, `tab` or `menuitem`
- THEN it fails for each tree and names the kind of control found

#### Scenario: More wrong trees
- WHEN the check runs on a View or a Pressable with the `role` prop (`button`, `link`, `checkbox`), a Pressable with only `onLongPress`, only `onPressIn` or only `onPressOut`, a View with `accessibilityActions` and `onAccessibilityAction`, a View with the `role` prop `slider` or `option`, a View with a touch handler, PanResponder handlers or only `onStartShouldSetResponder`, or a role-less Pressable inside a subtree hidden by `accessibilityElementsHidden` or `importantForAccessibility="no-hide-descendants"`
- THEN it fails for each tree

#### Scenario: Plain tree
- WHEN the check runs on a tree of View, Text, Image and ScrollView without handlers, a FlatList of plain Text rows, a View with `accessible` and an accessibility label but no role, and a hidden View without a handler
- THEN it passes

#### Scenario: Planted control in a copy of the head
- WHEN a Pressable without a role is planted at the top of `LedgerScreen.tsx` in a copy of the committed head outside the repository, and the two no-control tests run there
- THEN both tests fail

#### Scenario: Ledger and App
- WHEN the Ledger and App test files run
- THEN "LedgerScreen renders no control" and "App opens no database and renders no control" both call the shared check and both pass, and the run fails if either is missing, skipped or failing

### Requirement: UI kit boundary
Files in `src/shared/ui` SHALL import only `react`, `react-native`, `src/shared/rules`, `src/shared/i18n` and each other, by any import form: static `import`, `require(...)`, dynamic `import(...)` and `export ... from`. Colour literals that only the tokens module may hold are 3, 4, 6 and 8 digit hex values, `rgb(`, `rgba(`, `hsl(`, `hsla(`, and the quoted colour values `'white'` and `'black'`; `transparent` is allowed, and white or black as words in names or comments are not literals. Screens may import the components; the no-control tests prove that no component is connected to the Ledger in this change (change B), and for this rev a check outside the suite shows that nothing outside `src/shared/ui` uses more than its tokens module.

#### Scenario: Forbidden import
- WHEN a file in `src/shared/ui` imports `expo-localization`, `src/platform`, `src/features` or `src/app` by a static import, `require(...)`, `import(...)` or `export ... from`
- THEN the UI boundary test fails and names the file and the specifier

#### Scenario: Colour literal forms
- WHEN a non-test source file outside the tokens module holds `#FFF`, `#FFFA`, `#FFFFFF`, `#FFFFFFAA`, `rgb(0,0,0)`, `rgba(0,0,0,1)`, `hsl(0,0%,0%)`, `hsla(0,0%,0%,1)`, `'white'` or `"black"`
- THEN the UI boundary test fails and names the file; `'transparent'`, a name such as `whiteSpace` and a comment that says black are not flagged

#### Scenario: Components not connected in this rev
- WHEN the evidence script greps `src` and `index.ts` for `shared/ui` or `/ui/`
- THEN every hit is inside `src/shared/ui`, in a test file, or an import of the tokens module

#### Scenario: Allowed import
- WHEN a file in `src/shared/ui` imports `react-native`, `../rules/formatAmount` or `../i18n/entryCopy`
- THEN the UI boundary test does not flag it
