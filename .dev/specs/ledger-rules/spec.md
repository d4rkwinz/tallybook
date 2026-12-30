# Ledger Rules Specification

## Purpose

Created by archiving `money-date-rules`. Describe the purpose of this domain.

## Requirements

### Requirement: VND amount parsing
The system SHALL parse an amount typed or pasted as text, for a given language, into a positive whole number of đồng, by a pure function in `src/shared/rules` (AC-02 and the Money and time section of `DATA_MODEL.md`). It SHALL remove only outer U+0020 or U+00A0 and one trailing ₫ with any U+0020 or U+00A0 before it, and SHALL reject every other character that is not part of the grammar (lead decision 1). It SHALL check the remaining text against the grammar of the language before it removes any grouping mark: Vietnamese groups with `.` and uses `,` as the decimal mark; English groups with `,` and uses `.` as the decimal mark; plain digits without a leading zero are accepted in both. It SHALL reject zero, signs, fractions, exponent notation and any other malformed input, and SHALL never cut, round or reinterpret digits to make an input fit. It SHALL compare the digit count and then the digit string with the ceiling before any numeric conversion. The ceiling SHALL be a parameter with the default 9,999,999,999. A rejection SHALL return one reason from `empty`, `sign`, `exponent`, `fraction`, `malformed`, `zero` and `too-large`, chosen in that order, and no user-facing text.

#### Scenario: Accepted forms
- WHEN the Vietnamese parser receives `1234567`, `1.234.567`, ` 45.000 `, `45.000₫`, `45.000 ₫` or `45.000` + NBSP + `₫`, and the English parser receives `1234567`, `1,234,567`, ` 45,000 ` or `45,000 ₫`
- THEN they return 1234567 or 45000 as written

#### Scenario: The other language's marks are never grouping
- WHEN the English parser receives `1.234` or `45.000` and the Vietnamese parser receives `1,234` or `45,000`
- THEN each returns `fraction`, and `1.234,56` (en) and `1,234.56` (vi) return `malformed`

#### Scenario: Malformed input
- WHEN either parser receives bad grouping (`1.23.456`, `12.3456`, `.123`, `123.`, `1..234` with its own mark), `0.000` (vi) or `0,000` (en), a leading zero (`0123`), space or NBSP grouping, full-width digits, `abc`, `12a`, a lone `₫`, a leading or second `₫`, `đ`, `VND`, a tab or a newline
- THEN it returns `malformed`

#### Scenario: One reason in order
- WHEN either parser receives an empty or blank text, `0` or `000`, an amount starting with `+`, `-` or `−`, `1e6`, or a fraction in its language, each also with outer spaces and a trailing ₫ where it applies
- THEN it returns `empty`, `zero`, `sign`, `exponent` and `fraction` respectively

#### Scenario: First reason wins
- WHEN an input has more than one fault, such as `-0`, `-1e6`, `0e0`, `10000000000e1`, `0,5` (vi) or `0.5` (en), `10000000000,5` (vi) or `10000000000.5` (en), a lone ₫ with outer spaces, or only NBSP
- THEN the parser returns the first reason of the documented order: `sign`, `sign`, `exponent`, `exponent`, `fraction`, `fraction`, `malformed` and `empty`

#### Scenario: Ceiling
- WHEN the parsers receive the ceiling 9,999,999,999 plain and grouped, then the ceiling plus one plain and grouped, then 400 nines
- THEN they return 9999999999 for the first and `too-large` for the others

#### Scenario: Given ceiling
- WHEN the parser is called with the ceiling 500 and receives `500` and `501`, or with the ceiling 9007199254740991 and receives `9007199254740991` and `9007199254740992`
- THEN it accepts the first of each pair and returns `too-large` for the second

#### Scenario: Invalid ceiling
- WHEN the parser is called with a ceiling of 0, -1, 1.5, NaN or 2 to the power 53
- THEN it throws a RangeError

### Requirement: Numeric amount check
The system SHALL check an amount received as a number, for storage or after arithmetic, with `checkAmount(value, ceiling)`, the ceiling defaulting to 9,999,999,999. It SHALL return the value, or one reason from `not-safe-integer`, `negative`, `zero` and `too-large` in that order (`DATA_MODEL.md` Money and time).

#### Scenario: Numbers at the bounds
- WHEN `checkAmount` receives 1, 9999999999, 10000000000, 0, -1, 1.5, NaN, Infinity and 2 to the power 53
- THEN it accepts the first two and returns `too-large`, `zero`, `negative` and `not-safe-integer` for the others as listed in `design.md`

#### Scenario: Numbers with a given ceiling
- WHEN `checkAmount` receives 500 and 501 with the ceiling 500, or any value with an invalid ceiling
- THEN it accepts 500, returns `too-large` for 501, and throws a RangeError for the invalid ceiling

#### Scenario: Unsafe before negative
- WHEN `checkAmount` receives -1.5 or -Infinity
- THEN it returns `not-safe-integer`, not `negative`

### Requirement: Checked amount arithmetic
The system SHALL add, subtract and sum amounts only through checked functions that accept safe integers and return either the safe-integer result or `overflow` or `unsafe-operand` (AC-02, `DATA_MODEL.md` Money and time). Subtraction MAY return a negative safe integer. `checkedSum` SHALL fold from left to right from 0 and return the first failure; the sum of an empty list SHALL be 0.

#### Scenario: Safe results
- WHEN `checkedAdd(9999999999, 1)`, `checkedSubtract(800000, 925000)`, `checkedSum([45000, 125000])` and `checkedSum([])` run
- THEN they return 10000000000, -125000, 170000 and 0

#### Scenario: Overflow without a partial total
- WHEN `checkedAdd(Number.MAX_SAFE_INTEGER, 1)`, `checkedSubtract(Number.MIN_SAFE_INTEGER, 1)` or `checkedSum([Number.MAX_SAFE_INTEGER, 1, -1])` run
- THEN each returns `overflow` and no value

#### Scenario: Unsafe operand
- WHEN an operand of add, subtract or sum is 1.5, NaN, Infinity or 2 to the power 53
- THEN the function returns `unsafe-operand`

#### Scenario: Operand before result
- WHEN `checkedAdd(2 ** 53, -1)`, `checkedSubtract(2 ** 53, 1)` or `checkedSum([1, 2 ** 53, -1])` run, whose exact result is a safe integer
- THEN each returns `unsafe-operand`, and `checkedAdd(Number.MAX_SAFE_INTEGER, 2)` returns `overflow`

### Requirement: Amount formatting
The system SHALL format a non-negative safe-integer amount as grouped digits for each language, without `Intl`: `.` every three digits in Vietnamese and `,` in English (AC-15, `prototype/lam-dem.html:114`). It SHALL return digits only; the screen places the ₫ unit.

#### Scenario: Grouped digits in both languages
- WHEN `formatAmountDigits` formats 1234567 and 9999999999
- THEN it returns `1.234.567` and `9.999.999.999` in Vietnamese, `1,234,567` and `9,999,999,999` in English, and `0` for 0 in both

#### Scenario: Round trip in one language, rejection in the other
- WHEN a fixed or seeded value from 1 to the ceiling is formatted in one language
- THEN the parser of that language returns the same value, and for every value of 1000 or more the parser of the other language rejects it

#### Scenario: Invalid value
- WHEN `formatAmountDigits` receives -1, 1.5 or 2 to the power 53
- THEN it throws a RangeError

### Requirement: Local dates and months
The system SHALL represent a calendar date as a `LocalDate` string `YYYY-MM-DD` and a month as a `LocalMonth` string `YYYY-MM`, with a four-digit year from 0001 to 9999, valid in the Gregorian calendar, and SHALL never convert them to or from a UTC instant (AC-02, AC-03, `DATA_MODEL.md` Money and time). It SHALL parse and validate them, compare them, give the month of a date, and step to the previous and next month; a step that would leave the year range SHALL throw a RangeError. A parse failure SHALL return `malformed` or `invalid-date`.

#### Scenario: Dates by the table
- WHEN `parseLocalDate` receives each date of the date table in `design.md`
- THEN it accepts the valid ones unchanged, returns `invalid-date` for impossible dates such as `2027-02-29`, `1900-02-29` and `2027-04-31`, and `malformed` for forms such as `2027-5-21`, `2027-05-21T00:00` and `0000-01-01`

#### Scenario: Months
- WHEN `parseLocalMonth('2027-05')`, `monthOf('2027-05-21')`, `previousMonth('2027-01')` and `nextMonth('2026-12')` run, and `2026-12` is compared with `2027-01`
- THEN they return `2027-05`, `2027-05`, `2026-12` and `2027-01`, and `2026-12` is earlier

#### Scenario: Range ends
- WHEN `nextMonth('9999-12')` or `previousMonth('0001-01')` runs
- THEN it throws a RangeError

### Requirement: Future-date check on create and on date change
The system SHALL reject a date after a given local today when an entry is created or its date changes, and SHALL NOT run the check when the date of a saved entry stays the same (AC-02, AC-03, `docs/context.md` owner decisions). The caller SHALL pass the today it reads at save time.

#### Scenario: Create
- WHEN `checkEntryDate` runs with today 2027-05-21 and no saved date, for 2027-05-22 and 2027-05-21
- THEN it returns `future` for the first and accepts the second

#### Scenario: Saved date unchanged
- WHEN `checkEntryDate('2027-05-22', { today: '2027-05-21', savedDate: '2027-05-22' })` runs
- THEN it accepts

#### Scenario: Saved date changed
- WHEN the saved date 2027-05-22 changes to 2027-05-23, or 2027-05-23 changes to 2027-05-22, or 2027-05-10 changes to 2027-05-20, with today 2027-05-21
- THEN the first two return `future` and the third is accepted

### Requirement: Month names in both languages
The system SHALL format every month of a `LocalMonth` in Vietnamese as `Tháng <n>, <year>` and in English with the full month name and year, for all 12 months, and SHALL reject an invalid month (AC-15).

#### Scenario: Twelve months in each language
- WHEN months `2027-01` to `2027-12` are formatted in Vietnamese and in English
- THEN the results are `Tháng 1, 2027` to `Tháng 12, 2027`, and `January 2027`, `February 2027`, `March 2027`, `April 2027`, `May 2027`, `June 2027`, `July 2027`, `August 2027`, `September 2027`, `October 2027`, `November 2027` and `December 2027`

#### Scenario: Invalid month
- WHEN `formatMonth` receives `2027-13` or `2027-00`
- THEN it throws a RangeError

### Requirement: Entry kind, category and description rules
The system SHALL accept only the entry kinds `expense` and `income` (`DATA_MODEL.md` entry table). It SHALL define the stored category codes exactly as `['food', 'shopping', 'transport', 'household', 'entertainment', 'other', 'income']`, one per category of the approved prototype in its order, with `income` as the income category (`prototype/lam-dem.html:112`, lead decision 3). It SHALL reject a code outside that list for both kinds. An income entry SHALL use `income` and an expense entry SHALL NOT (`prototype/lam-dem.html:138`). A description SHALL have at most 100 characters, counted as Unicode code points after NFC normalization; a longer one SHALL return `too-long`, and the text SHALL NOT be cut or trimmed (coordinator default in `docs/context.md`, lead decision 6). A description that holds a UTF-16 surrogate that is not part of a high-low pair SHALL return `lone-surrogate`, checked before the length, because such a text cannot be stored as typed; the check reads UTF-16 code units and needs no regular expression feature of the engine.

#### Scenario: Kinds and codes
- WHEN the kind check receives `expense`, `income`, `transfer` and an empty string, and the code list is read
- THEN it accepts the first two and rejects the others, and the list equals the array above

#### Scenario: Unknown codes
- WHEN `checkCategoryForKind` receives `travel`, an empty string or `Food`, with either kind
- THEN it returns `unknown-category`

#### Scenario: Income pairing
- WHEN `checkCategoryForKind` receives income with `income`, income with `food`, expense with `income`, and expense with `food`
- THEN it accepts the first and last and returns `category-kind-mismatch` for the middle two

#### Scenario: Description length
- WHEN `checkDescription` receives 100 and 101 letters, 100 letters written in NFD, 100 and 101 emoji, and 99 letters between two spaces
- THEN it accepts 100 letters, 100 NFD letters and 100 emoji, returns `too-long` for the others, and returns every text unchanged

#### Scenario: Lone surrogate
- WHEN `checkDescription` receives a text ending in the high half of 🎉, a text starting with its low half, the two halves in reverse order, and a 101-character text ending in a high half
- THEN it returns `lone-surrogate` for each, and returns the text unchanged
- WHEN it receives an empty text, "Lương tháng 5 🎉", and 100 whole emoji
- THEN it accepts each

### Requirement: Pure rules boundary and shared types
The modules in `src/shared/rules` SHALL import nothing from React, React Native, Expo, a database package, `src/app`, `src/features` or `src/platform`, and SHALL use no `Date` (`ARCHITECTURE.md` shared/rules row). The types `Language`, `LocalMonth` and `Strings` SHALL be defined outside `src/app`: `Language` in `src/shared/rules/language.ts`, `LocalMonth` in `src/shared/rules/localDate.ts`, and `Strings` with its tables in `src/shared/i18n/strings.ts` (lead decision 2). No non-test file in `src/shared`, `src/platform` or `src/features` SHALL import `src/app`.

#### Scenario: Pure rules
- WHEN every non-test file under `src/shared/rules` is scanned
- THEN no import names react, react-native, expo, a database package, or a path into `app`, `features` or `platform`, and no file uses `Date`

#### Scenario: Nothing imports src/app
- WHEN every non-test file under `src/shared`, `src/platform` and `src/features` is scanned
- THEN none imports a path into `src/app`, and `npm run typecheck` exits 0
