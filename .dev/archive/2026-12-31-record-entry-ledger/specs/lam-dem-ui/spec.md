# Delta for Lam Dem UI

These changes take items 2, 7 (the scan of all of `src`), 8 and 9 of the PR 8 merge critique, and retire the Ledger baseline with its requirement (item 4). Item 10 (map `categoryCode` to `category`) is in the ledger-screen delta. The `LabelledInput` limits of item 7 and the category picker of item 5 go to record-entry-form, the first change that uses them. Item 6 (`onFocus` and `onBlur` on `LabelledInput`) is not taken: validation on Save and focus by `ref` need neither, and accepting them later only adds to the interface. The on-navy outline colour is a lead default for the design review, not an owner decision. New or changed scenarios are marked "(record-entry-ledger)".

## ADDED Requirements

### Requirement: No font-scale limits anywhere in src
No non-test file under `src`, not only in `src/shared/ui`, and not `index.ts` at the root, SHALL turn off font scaling (`allowFontScaling={false}`, `allowFontScaling: false`, also through `Text.defaultProps`) or cap it (`maxFontSizeMultiplier`).

#### Scenario: Font scaling turned off in a screen (record-entry-ledger)
- WHEN a non-test file in `src/features/ledger` sets `allowFontScaling={false}`, one in `src/app` sets `maxFontSizeMultiplier={1.5}`, or `index.ts` sets `Text.defaultProps = { allowFontScaling: false }`
- THEN the font-scale test fails and names the file

#### Scenario: Plain files pass (record-entry-ledger)
- WHEN the font-scale test reads every non-test file under `src` of the head and `index.ts`
- THEN it finds no file

### Requirement: Kind toggle
The kit SHALL provide a two-option toggle with the role `radio` on each option inside a view with the role `radiogroup`, the selected option reported as `checked: true` and the other as `checked: false`, a touch target of at least 48 dp, the pressed scale when pressed, and a focus outline from `focusOutlineOnNavy` when its `surface` is `navy` and from `focusOutline` when it is `light`. Its labels come from the caller.

#### Scenario: Selection and change (record-entry-ledger)
- WHEN the toggle renders "Đã chi" selected and "Đã thu" is pressed
- THEN the change handler is called once with the second value, and after the rerender "Đã thu" reports `checked: true` and "Đã chi" `checked: false`

#### Scenario: Outline by surface (record-entry-ledger)
- WHEN an option is focused on the navy surface and on the light surface
- THEN the rendered outline colour is #8993EB and #244EDB, each width 2 and offset 2

## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Ledger looks the same after the move
Reason: it proved that PR 8 moved colours into tokens without changing the rendered Ledger of the base commit 84ec183. The Ledger now gains the kind toggle, state messages, day groups and rows, so the recorded tree is no longer the Ledger's tree and the title "of the base commit" would become false. `LedgerScreen.baseline.test.tsx`, `ledgerBaseline.json` and `LedgerScreen.tokens.test.tsx` are deleted with it and are not re-recorded under the same name (PR 8 merge critique, item 4). The token colours on the Ledger stay covered by the stray-colour rule and by the new Ledger tests, which read colours from the rendered tree.
