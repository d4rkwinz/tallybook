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
| Builder choice for test builds, not an owner decision | CI and local builds also produce a release-variant test APK with the JavaScript bundle embedded, signed with the debug key that ships in the public Expo template (certificate SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`). It is a test build, not a release. A permanent signing key is pending the owner and must be chosen before the first build that holds real data, because Android refuses an update signed with another key and there is no backup. |
| Builder choice for CI, not an owner decision | The job `android-debug-build` builds the PR head rather than the merge commit, so its printed APK digests belong to the reviewed commit. `typecheck-and-test` still runs on the merge commit. |
| Implements the settled no-backup rule | A local config plugin sets `allowBackup` false and adds `dataExtractionRules` (Android 12 and later: cloud backup and device-to-device transfer) and `fullBackupContent` (Android 11 and older), each excluding all nine domains. It lands before the first database. Cross-platform transfer stays off without its own section while `allowBackup` is false and the app declares no iOS identity. |
| Pending owner decision | Publishing test APKs as public CI artifacts. The repository is public, so an artifact would be a public download. Until the owner decides, CI uploads no APK and prints only the digests. |

## Pending decisions

Before storage design, confirm the supported Android device matrix and the amount bound for limit, plan and payment fields. Before scheduling, confirm supported cycles, trial handling, edit and undo policy, alert timing and lock-screen privacy. Before release, approve translated copy, distribution channel and device coverage. App version numbers and alert defaults remain proposals.
