# Codebase Analysis: lam-dem-components

Generated: 2026-12-30
Scope: Shared Lam Đêm building blocks (design tokens, text styles, button, labelled input with an error message, transaction row) for record-entry and later screens, groundwork for AC-15. The two "no control" tests also catch a Pressable or Touchable without a role. Nothing visible changes in the running app.

## Code Facts
- [Direct] The Ledger screen holds its own colour table (`canvas` #FFFFFF, `mainText` #162235, `secondaryText` #526176, `summary` #10213D, `summaryGlow` #24467C, `summaryAmount` #FFFFFF, `summaryLabel` #D2DEEF, `action` #244EDB) — `src/features/ledger/LedgerScreen.tsx:5-14`
- [Direct] `App.tsx` sets the safe-area background to the literal `#FFFFFF` — `src/app/App.tsx:28-31`
- [Direct] The Ledger's sizes differ from the prototype CSS: month 17 px (prototype `.top .cycle` 21 px), top padding 12 (prototype 17), summary padding 20 (prototype 16/18/14), summary label 14 px (prototype 13 px) — `src/features/ledger/LedgerScreen.tsx:60-135`, `prototype/lam-dem.html:58-64`
- [Direct] The final light surface of the prototype is `.phone.B`: ink #162235, soft #F1F5FB, background white, faint #526176, accent #244EDB, line #E5EBF2, danger #B42332, side padding 18 px — `prototype/lam-dem.html:57`
- [Direct] DESIGN.md names the same roles and adds the navy summary (#10213D, glow #24467C, white amounts, #D2DEEF labels), remaining #99F2DF and over-limit #FFC2B7 on navy, the error #B42332 on white, 18 px side padding, 24 px summary radius, a 26–34 px headline and a 52 px central action with 18 px corners — `DESIGN.md:7-15`
- [Direct] The prototype also uses income and paid #12684F, a warning #894900, disabled opacity .38, on-navy colours #C0CDE3, #79E6D3, #84A8ED, #7994B8, and a focus outline of 2 px #8993EB on buttons and inputs — `prototype/lam-dem.html:11,65,70,72,74,81`
- [Direct] Category badges use per-category fills `#fff0df #eee9ff #e5edff #e0f5ed #ffe7ef #f0f1f5 #e1f4eb` and glyph colours `#a44916 #6643c2 #2957c3 #197058 #b53c68 #51566a #17734c` in the order Ăn uống, Mua sắm, Di chuyển, Sinh hoạt, Giải trí, Khác, Thu nhập — `prototype/lam-dem.html:112`
- [Direct] A prototype transaction row is a button: a badge, then the description with the category name in small text under it, then the amount with `−` for an expense and `+` for income in the income colour — `prototype/lam-dem.html:144`
- [Direct] The row CSS: min height 59 px, gap 13 px, padding 8 px 0, description 15 px weight 590, category 12 px weight 440, amount 15 px weight 610 with `white-space:nowrap`, badge 42 × 42 px with 15 px corners; at widths of 354 px or less the amount is 14 px, the gap 9 px and the badge 39 px — `prototype/lam-dem.html:73-77`
- [Direct] Inputs, selects and action buttons share a min height of 48 px, 15 px corners, 14 px padding and 16 px text on the inset fill; labels are 13 px secondary text; the amount input is 22–32 px; a pressed button scales to .966 — `prototype/lam-dem.html:32,74,131-139`
- [Direct] The prototype stores the category name as the description when the note is empty (`n:data.n.trim()||cats[c]`) — `prototype/lam-dem.html:174`
- [Direct] The settled default is different: an empty note is stored empty and the Ledger shows the category name in its place — `docs/context.md:77`
- [Direct] The draft English category names are Food, Shopping, Transport, Household, Entertainment, Other and Income, with the codes `food` … `income` — `docs/context.md:72`, `src/shared/rules/entry.ts:5`
- [Direct] The Vietnamese kind words are Chi and Thu, and DESIGN.md pairs them with Expense and Income — `prototype/lam-dem.html:140`, `DESIGN.md:23`
- [Direct] DESIGN.md asks for 48 dp touch areas, 4.5:1 contrast for normal text and 3:1 for large text, long names that wrap and amounts that move to their own line; it says the HTML cannot certify these — `DESIGN.md:31`
- [Direct] AC-15 asks for localized accessible names and no clipped values on narrow and larger phones — `docs/spec.md:35`
- [Direct] Delivery puts TalkBack, narrow width and 200 % text checks on physical Android hardware — `docs/delivery.md:117`
- [Direct] `formatAmountDigits(value, language)` groups digits with `.` in Vietnamese and `,` in English and throws a RangeError for a negative or unsafe value — `src/shared/rules/formatAmount.ts:5-15`
- [Direct] The entry ceiling is 9,999,999,999 — `src/shared/rules/amount.ts:3`
- [Direct] `Strings` is a flat record of strings, and its test requires every value to be a non-empty string — `src/shared/i18n/strings.ts:3-7`, `src/shared/i18n/strings.test.ts:10-14`
- [Direct] Both "no control" tests query only the `button` and `link` roles and `TextInput` host nodes — `src/features/ledger/LedgerScreen.test.tsx:41-47`, `src/app/App.test.tsx:104-122`
- [Direct] Pressable and TouchableOpacity spread the Pressability handlers, including `onClick`, onto their host view and set no role by default — `node_modules/react-native/Libraries/Pressability/Pressability.js:531`, `Libraries/Components/Pressable/Pressable.js:337`, `Libraries/Components/Touchable/TouchableOpacity.js:343` (RN 0.86.3)
- [Direct] A Text with `onPress` and no role already gets the `link` role, so the current tests catch it — `node_modules/react-native/Libraries/Text/Text.js:158-162` (RN 0.86.3)
- [Direct] ARCHITECTURE.md lists the boundaries `app`, `features/*`, `shared/rules`, `data` and `platform`; `shared/i18n` already exists outside that list — `ARCHITECTURE.md:5-11`, `.dev/project.md` Architecture
- [Direct] The boundary test keeps `shared/rules` pure and lets nothing outside `src/app` import `src/app` — `src/shared/rules/boundary.test.ts:36-70`
- [Direct] No SVG, icon or font package is a direct dependency; `expo-font` is present only as a transitive dependency of `expo` — `package.json:23-30`, searched: grep `react-native-svg|@expo/vector-icons|expo-font|expo-symbols` in package.json, package-lock.json
- [Direct] The change `clock-zone-and-storage-boundary` rewrites the storage half of `App.test.tsx` "opens no database and renders no control", adds `src/testing/storageImports.ts`, keeps that test's name and leaves its three control assertions as they are — ran: `git diff origin/main...HEAD -- src/app/App.test.tsx` in that worktree
- [Direct] That change also MODIFIES the android-app requirement "Empty Ledger on launch" — ran: `git diff origin/main...HEAD -- .dev/specs/android-app/spec.md` in that worktree
- [Direct] The change `entry-storage` adds `src/data`, `src/platform/operationId.ts` and `sha256.ts`, and edits `index.ts` and `scripts/verify-apk.sh`; it touches no file this change touches — ran: `git diff --stat origin/main...HEAD` in that worktree
- [Direct] Owner-review paths are `prototype/`, `.dev/config.yaml`, `docs/spec.md`, `docs/prd.md`, `docs/context.md` and `docs/delivery.md` — `.orpus/config.toml:24`
- [Direct] The CI job that runs typecheck and Jest is named `typecheck-and-test` — `.github/workflows/ci.yml:16-17`
- [Direct] A `test` criterion whose file already exists pins its hash and makes the PR owner-review; a new test in an existing file uses kind `command` — `.orpus/protocol/criteria-standard.md:204-206`
- [Direct] No `.orpus/templates/criteria/` directory exists, so no template criteria apply — searched: `ls .orpus/templates/criteria`
- [Inferred] React Native accepts only the font weights `100`–`900` in steps of 100, so the prototype weights 440, 590, 610 and 690 round to 400, 600, 600 and 700 (given the RN `fontWeight` type and the prototype values at `prototype/lam-dem.html:73-74`)
- [Unknown] What `useWindowDimensions().fontScale` returns under jest-expo without a mock? — searched: grep `fontScale` in node_modules/react-native/jest and node_modules/jest-expo/src (no hit)

## Execution Flow
1. **Entry**: `index.ts` registers `src/app/App.tsx:App`, which resolves the language and the local month.
2. **Step**: `src/app/App.tsx:App` renders `LedgerScreen` inside a safe area whose background is a literal white.
3. **Step**: `src/features/ledger/LedgerScreen.tsx:LedgerScreen` renders the month, the summary and the empty-history text with its own colour table.
4. **New, not connected**: `src/shared/ui/*` components are rendered only by their own tests in this change. Record-entry will render them later.

## Affected Files
| File | Why |
|------|-----|
| `src/features/ledger/LedgerScreen.tsx` | Its colours move to the tokens module; sizes stay |
| `src/app/App.tsx` | The safe-area white comes from the tokens |
| `src/features/ledger/LedgerScreen.test.tsx` | Its no-control test uses the shared detector |
| `src/app/App.test.tsx` | Its no-control assertions use the shared detector |
| `ARCHITECTURE.md`, `.dev/project.md` | Name the `shared/ui` boundary |

## Conventions to Follow
- Tests sit next to their code as `*.test.ts(x)` and are written first — `.dev/project.md` Testing
- Components take their copy as props (`strings`), not by reading the device language — `src/features/ledger/LedgerScreen.tsx:16-19`
- Decorative graphics are hidden from accessibility with `accessibilityElementsHidden` and `importantForAccessibility="no-hide-descendants"` — `src/features/ledger/LedgerScreen.tsx:21-33`
- Amounts render as digits with a smaller nested ` ₫` unit — `src/features/ledger/LedgerScreen.tsx:46-48`
- Jest runs with at most one worker on this shared machine (`--maxWorkers=1`)

## Tests Covering the Flow
- `src/features/ledger/LedgerScreen.test.tsx`: Ledger text in both languages, no foreign text, no control, hidden mark
- `src/app/App.test.tsx`: language resolution, month, storage boundary and no control
- `src/shared/rules/formatAmount.test.ts`: digit grouping per language
- `src/shared/i18n/strings.test.ts`: key parity and copy
- `src/shared/rules/boundary.test.ts`: rule purity and the `src/app` import rule
