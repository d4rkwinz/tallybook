# Delta for Ledger Rules

## MODIFIED Requirements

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
