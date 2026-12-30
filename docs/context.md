# Research and decisions

## Evidence and limits

The 2026-12-29 product direction and earlier PRD, design, acceptance and release briefs describe manual recording and renewal decisions. The recurring-costs extension supplies candidate accounting rules. Their examples are design inputs. They establish neither demand for subscriptions nor an implementation contract.

The same-day UI research surveyed Mobbin bill screens, Dribbble concepts and ReUI web components. Grouping dates near fees and making category breakdowns reachable are useful hypotheses. Screenshots and concepts cannot establish completion time or native usability. The independent design critique favored a dated ledger but warned that hiding remaining budget behind a tab makes purchase decisions harder. Test whether the inline balance resolves that concern and whether people distinguish trials from renewals.

## Decision log · 2026-12-29

| Status and source | Choice and consequence |
| --- | --- |
| Directed by owner | Personal spending leads. Ledger opens with budget context. Recurring fees include subscriptions and remain separate from category analysis. This supersedes the subscription-centric three-destination brief and budget-first opening. |
| Approved visual reference | [Lam Đêm](../prototype/lam-dem.html) resolves the earlier layout and palette comparisons. Retain its navy summary on light surfaces and one navigation model. The paired panes illustrate shared data. Earlier alternative themes and critique suggestions carry no separate approval. |
| Current naming and release direction | The owner chose Tallybook over Tallytide to emphasize the personal expense ledger. Sổ Kỳ remains the Vietnamese name. Both locales belong in v1 even though the sample is Vietnamese. |
| Proposed from recurring-costs brief | One confirmed expense can explain one due item. This makes recurring spend a subset of actuals and avoids subtracting it twice. Validate cross-month cases before relying on forecasts. |
| Owner engineering decision | React Native with Android v1 first and iOS later supersedes the Android-only Kotlin, Compose and Room proposal. One offline-first app grouped by feature uses MVVM so the ledger rules can be shared across platforms. Expo SDK 57 with minimum Android API 24 is the current default, and the owner has not objected. Other [tooling details](../TECHSTACK.md) remain recommendations. |
| Settled by owner | The first usable build is M1 + M2. M3 and M4 follow. |
| Settled by owner | VND only, at most 9,999,999,999 VND per entry and no future-dated entries. Data stays on the device with no backup, so losing the device loses the data. |
| Settled by owner | The Android application ID is com.kobiqx.tallybook. |
| Owner process decision | Orpus is the merge gate. dev-workflow specifies and builds each change. The coordinating agent approves proposals and merges, each time after an independent critique. |
| Owner decision · 2026-12-30 | A device whose language is neither Vietnamese nor English uses English: the launcher shows Tallybook and the app text is English. The English copy itself remains a draft until the translated copy is approved. |
| Builder choice for the first Android slice, not an owner decision | The first build is a plain debug build without expo-dev-client, instead of the recommended [development build](../TECHSTACK.md). A development build opens its own launcher when no server is known, so it would not open on the Ledger. Revisit when M1 needs a development client. |

## Decision log · 2026-12-30 · provisional defaults

The coordinating agent set these defaults so that M1 can proceed. None is an owner decision; the owner can overrule each one, and a change follows the usual revision of the affected requirements.

| Status and source | Choice and consequence |
| --- | --- |
| Default set by the coordinating agent, not an owner decision | Limit, plan and payment fields use the same ceiling as an entry: at most 9,999,999,999 VND. The rules take the ceiling as a parameter, so a different bound per field needs no new parser. |
| Default set by the coordinating agent, not an owner decision | v1 has fixed categories from the [prototype](../prototype/lam-dem.html), with the draft English names Food, Shopping, Transport, Household, Entertainment, Other and Income and the stored codes `food`, `shopping`, `transport`, `household`, `entertainment`, `other` and `income`. Income entries use `income` only, and expenses use the other six. |
| Default set by the coordinating agent, not an owner decision | Real data starts with the M1 + M2 build. Test data from M1 is wiped only by hand; the app never wipes data. |
| Default set by the coordinating agent, not an owner decision | Search covers the note and the category name in all months and ignores accents. It takes effect only when the search change revises AC-01. |
| Default set by the coordinating agent, not an owner decision | M1 shows only the Ledger and Add tabs. |
| Default set by the coordinating agent, not an owner decision | The provisional device matrix is Pixel_API_36 for every PR and API 24 at each milestone, until the owner's phone is known. |
| Default set by the coordinating agent, not an owner decision | The kind of a saved entry cannot change. An empty note is stored empty and the Ledger shows the category name in its place. A draft lives only while its form is open. |
| Default set by the coordinating agent, not an owner decision | A description holds at most 100 characters, counted as code points after NFC normalization. The text is stored as typed, without trimming. |

## Pending decisions

The amount bound for limit, plan and payment fields and the device matrix have provisional defaults (see above); the owner can confirm or overrule them, and the device matrix is revisited once the owner's phone is known. Before scheduling, confirm supported cycles, trial handling, edit and undo policy, alert timing and lock-screen privacy. Before release, approve translated copy, distribution channel and device coverage. App version numbers and alert defaults remain proposals.
