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
| Implements the settled no-backup rule | A local config plugin sets `allowBackup` false and adds `dataExtractionRules` (Android 12 and later: cloud backup and device-to-device transfer) and `fullBackupContent` (Android 11 and older), each excluding all nine domains. It lands before the first database. Cross-platform transfer stays off without its own section while `allowBackup` is false and the app declares no iOS identity. These rules do not protect a debug build: the debug APK is debuggable, so `adb shell run-as` can copy its data on every Android version. On Android 12 and later, `adb backup` can copy it too: Android then ignores `allowBackup` for a debuggable app that targets Android 12 or later, as this app does. On Android 11 and older, `allowBackup` false stops `adb backup`. Never keep real data in a debug build. |
| Owner decision · 2026-12-30 | No APK is published on GitHub in any form, neither as an artifact nor as a release, because the repository is public. CI builds, verifies and prints the SHA-256; testers build locally. |
| Owner decision · 2026-12-31 | Passed on by the coordinating agent. While a `full` merge grant is in force, the lead may merge owner-review PRs without asking the owner, except a PR that changes any file in `.orpus/` or `.claude/`, which the owner merges. Each such merge still needs a reviewer SHIP, green CI, a passing `orpus check` and a fresh oracle critique of the head, and a product change is asked before the work. Granting rights, overriding a failed criterion, merging a weakened contract and releasing stay with the owner. The rule is in `.orpus/team/lead.md`; the gate does not hold the exception until each `full` grant denies those paths. |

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

## Decision log · 2026-12-30 · entry storage

| Status and source | Choice and consequence |
| --- | --- |
| Builder choice for entry storage, approved with the entry-storage proposal, not an owner decision | Writes run through an own runner on one expo-sqlite connection instead of the recommended withExclusiveTransactionAsync ([technology choices](../TECHSTACK.md)). One queue serializes every read, write and close; the runner sends `BEGIN IMMEDIATE`, the work and `COMMIT`, and sends `ROLLBACK` only for a transaction it began that is still open. withTransactionAsync would roll back another save after a failed `BEGIN`, and withExclusiveTransactionAsync opens a second connection with no busy timeout. A save ends committed, not committed or unknown, an unknown save is settled from its receipt, and a broken connection is closed and replaced before the next job. |
| Lead default, not an owner decision | The date `CHECK` was added to migration 1 in place, before any real data, and `SCHEMA_VERSION` stays 1. A version 1 file made before the date check is refused at open with `version 1 made before the date check`, never changed by the app, and removed by uninstalling the app. |
| Decided by the coordinating agent, not an owner decision | The connection sets `synchronous = EXTRA` and keeps journal mode DELETE, and reads both back at open. In DELETE mode a commit becomes durable when the journal is deleted, and SQLite syncs the directory after that deletion only at `EXTRA`. The kill tests prove durability through process death only; power loss rests on SQLite's documented behavior. |

## Decision log · 2026-12-31 · Ledger refresh and kit

The coordinating agent set these defaults for the Ledger changes of PR 11 and of ledger-refresh-and-kit. None of these defaults was an owner decision when it was set; the last row records what the owner has since agreed to. The owner can overrule each of the others.

| Status and source | Choice and consequence |
| --- | --- |
| Lead default, not an owner decision | The record-entry-form proposal is split in three changes, in this order: ledger-refresh-and-kit (the Ledger reads again in place, announces changes and advises a way out; the category picker and the input limits), record-entry-form (the form for local today), record-entry-date (another day and month navigation). |
| Lead default, not an owner decision | The Ledger stays mounted under Add and reads again in place when the app bumps its `refresh` value, keeping what it shows until the new reads settle, so a save does not blank the month. |
| Lead default, not an owner decision | A read of the shown month that has not settled after 15 s shows "Việc đọc vẫn chưa xong. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại." / "Reading has not finished. Swipe Tallybook away from recent apps, then open it again."; the month read error names the same swipe-away action. |
| Lead default, not an owner decision | Every text a change adds is listed in both languages in the proposal that brings it; the Vietnamese copy is a draft for the owner. |
| Lead default, not an owner decision | A new whole-App test may have a limit of 20 s from the start; no existing test's limit is raised. |
| Lead default of PR 11, not an owner decision | The Ledger groups the rows of the selected kind by day, with a day header that shows the day's sum. |
| Lead default of PR 11, not an owner decision | A control on the navy summary shows the prototype's on-navy focus outline #8993EB. |
| Lead default of PR 11, not an owner decision | When both month reads fail, the Ledger shows a read error first, then a stored value problem (with every ID), then an overflow. |
| Not proven on a device | The swipe-away words and the TalkBack announcements of the Ledger's live regions are checked in Jest only. Whether swiping the app away from recent apps ends its process (the `pidof` step) and what TalkBack says are checked on a device in record-entry-form; if the process survives the swipe, that change rewrites the copy to name Force stop in Settings. |
| Owner's answer of 2026-12-31, relayed by the coordinating agent | The owner was asked about eleven departures from the prototype and answered "Đồng ý tất cả". Two of them are in this change. (1) When reading the Ledger takes more than 15 s, or a read fails, the app says: "Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại." This covers the 15 s advice row above, which records the lead default this change was built on; the owner has now agreed to it. (2) A category is chosen with buttons that are always visible, in place of the prototype's select. The wording of the Vietnamese copy stays a draft; the owner reviews it with a trial build. The rows above stay as written, and every other default in them stays a lead default. |

## Decision log · 2026-12-31 · test time limit

| Status and source | Choice and consequence |
| --- | --- |
| Lead defaults for test-time-limit, not owner decisions | Jest's `testTimeout` is 30000 ms for every test and hook without a limit of its own; this replaces the earlier plan to preload the React Native components in a Jest setup file and keep 5 s. No Jest test in `npm test` runs the time limit fixture; the tester's `limit-holds` and `limit-needed` commands run `src/testing/timeLimit.fixture.ts`, and `limit-holds` stops the fixture run after 120 s. A Jest cache in CI is a later change of its own. Cause: the first test of a React Native file transforms the components inside the test when the Jest cache is cold, as on every CI run: on Node 24.24.0 with one worker, 7889 ms cold and 637 ms warm for LedgerScreen.month, 7214 ms and 610 ms for useLedgerMonth, while their other tests take tens of ms. A test that never ends now fails after 30 s instead of 5 s, and a later removal of the limit shows only as red CI when a cold first test passes 5 s again. |

## Decision log · 2026-12-31 · record entry form

The coordinating agent set these defaults for record-entry-form, the Add form for local today. None of these defaults was an owner decision when it was set; the last row records what the owner has since agreed to. The owner can overrule each of the others.

| Status and source | Choice and consequence |
| --- | --- |
| Lead default 1, not an owner decision | Three changes in this order: ledger-refresh-and-kit, record-entry-form, record-entry-date. This one records entries for local today only, taken at the press of Save; past days and months come with record-entry-date. |
| Lead default 2, not an owner decision | A draft with an unsettled save does not end when the person leaves, and Add opens it again. For this case it replaces the default "A draft lives only while its form is open" above and two rows of the storage result table. A remounted App shows an open draft on Add. |
| Lead default 3, not an owner decision | A typed draft asks "Bỏ giao dịch đang nhập?" / "Discard this entry?" before it is discarded; an unchanged form leaves without a question. |
| Lead default 4, not an owner decision | The amount field has no live grouping; the parsed amount shows below it. |
| Lead default 5, not an owner decision | The category is a radio picker (from ledger-refresh-and-kit). |
| Lead default 6, not an owner decision | A small navigation state in `src/app`, without a navigation library; decided again at the start of M2. |
| Lead default 7, not an owner decision | The Ledger stays mounted under Add. |
| Lead default 8, not an owner decision | The advice comes after 15 s and names the action: swipe the app away from recent apps. The device session proves that the process ends; if it does not, the copy names Force stop in Settings in a new revision. |
| Lead default 9, not an owner decision | "Đã lưu." / "Saved." shows after every committed save. |
| Lead default 10, not an owner decision | Every text of the form and the shell is listed in both languages in the proposal; the Vietnamese copy is a draft for the owner. |
| Lead default 11, not an owner decision | New whole-App tests have a limit of 20 s from the start; no existing test's limit is raised. |
| Lead default 12, not an owner decision | The form follows the prototype's title "Ghi nhanh" and back arrow. |
| Lead default 13, not an owner decision | The build of this change is not given to the owner before the M1 exit check. |
| Lead default 14, not an owner decision | A process that ends during a save gives no message after the restart: the entry is stored once or not at all, the draft is lost, and the person must look at the Ledger. |
| Lead answer a, not an owner decision | A resolve that finds another command's entry under the draft's operation ID (amount, kind, category, date or note differ; the note compared after NFC) ends the draft with the earlier-version notice, never with "Đã lưu.", and the Ledger shows that entry's month and kind. The notice gets a second sentence, draft copy added after the approval: "Giao dịch bạn vừa nhập chưa được lưu. Hãy xem Sổ và nhập lại nếu cần." / "The entry you just typed was not saved. Look at the Ledger and enter it again if you need it." |
| Lead answer b, not an owner decision | In the ID error (no operation ID could be made), leaving a typed draft asks, and Discard ends the draft with no write; nothing is in flight. |
| Owner's answers of 2026-12-31, relayed by the coordinating agent | The owner was asked about eleven departures from the prototype and wrote "Đồng ý tất cả". The points of this change: (2) a category is chosen with buttons in place of a select; (3) the amount field has no live grouping, and the formatted amount shows below it; (4) Save is always enabled, and a wrong amount is told on Save; (5) there are only two text tabs, Sổ and Ghi, and the tab bar hides while the keyboard is open; (6) leaving a typed form asks whether to discard it, "Đã lưu." shows after a save, and advice shows when a save takes over 15 s; (7) a note over 100 characters is told on Save and never cut; (8) "Về tháng hiện tại" shows while an earlier month is shown; (10) the Ledger shows banners with "Mở lại" while a save is slow, failed or unsure; (11) the first form records today only, with the date as text, an earlier day follows in the next step, still in M1, and the owner gets a trial build only when both are in. With these points the owner has agreed to lead defaults 1, 3, 4, 5, 8, 9 and 13, and to the banners through which lead default 2 shows an unsettled draft. The rows above stay as written, and every other default and answer in them stays the lead's. The wording of the Vietnamese copy stays a draft; the owner reviews it with a trial build. The owner agreed to the swipe-away advice, not to its effect: that the swipe ends the process is not proven on a device yet. |

## Decision log · 2026-12-31 · Ledger month navigation

The Ledger gets the buttons ‹ and › beside its month title, and two additions to the Ledger (L9 and L10). This change only reads; it writes nothing to storage. The owner decisions below were passed on by the coordinating agent; everything else in this section is a lead default, not an owner decision, and the owner can overrule it. Retired and narrowed lead defaults keep their numbers. The wording of the Vietnamese copy stays a draft; the owner reviews it with a trial build.

| Status and source | Choice and consequence |
| --- | --- |
| Owner decision · 2026-12-31, passed on by the coordinating agent | The Ledger gets the buttons ‹ and › to look at earlier months, back to every earlier month, stopping at the current month. |
| Owner's answer of 2026-12-31 on the departures from the prototype, "Đồng ý tất cả", passed on by the coordinating agent | Of the eleven departures, this change uses three. D8: while an earlier month is shown, there is also a button "Về tháng hiện tại". D10: the Ledger shows the banners "Đang lưu…", "Chưa chắc đã lưu" and "Giao dịch chưa được lưu", with "Mở lại", while a save is unsettled (their texts are those of record-entry-form). D11: the first form records today only, picking an earlier day follows in the next step (record-entry-date, still in M1), and the owner gets a trial build only when both are in; this change alone gives no trial build. |
| Owner's answer of 2026-12-31 on the ten points of the step 3 list, "Đồng ý tất cả", passed on by the coordinating agent | Of the ten points, this change uses five (points 4 to 8 belong to record-entry-date). L1: › is dimmed and inactive on the current month, a month change takes the list to the top, and TalkBack reads the button names ("Tháng trước", "Tháng sau") and the new month title. L2: after a save the Ledger goes to the month of the saved entry, also while another month is shown; "Đã lưu." stays until a month change; the order at the top is save state, "Đã lưu.", "Về tháng hiện tại". L3: a past month stays shown across midnight; after a restart the app opens on the current month with Đã chi. L9: when opening the ledger takes more than 15 s, it also shows the swipe-away advice, as for a slow read. L10: when a refresh is slow and the old amounts still show, the stall line adds "Số đang hiện có thể là số cũ." (English draft: "The amounts shown may be old."). |
| Lead default 1, not an owner decision | Two changes, navigation first: this change is 3a, and record-entry-date (3b) follows. |
| Lead default 2, not an owner decision | The two buttons sit beside the month title. Each has the look of the prototype's round button, a 42 dp circle with the soft fill, inside a 48 dp touch target. Each glyph is hidden from accessibility, and each button carries its name only in `accessibilityLabel` (that TalkBack reads the names is L1). The names are in `src/shared/i18n/monthNavigationCopy.ts`. |
| Lead default 3, narrowed on 2026-12-31, not an owner decision | "Tháng sau" disabled on the current month is now L1. What stays a lead default: "every earlier month" is carried out as 0001-01, the first month the date rules allow, so "Tháng trước" is disabled there. |
| Lead default 4, not an owner decision | One limit function, `pastOrNull(month, current)` in `src/app/navigation.ts`, holds the month limit; it compares year and then month. |
| Lead default 5, not an owner decision | The top row holds the mark, ‹, the title, › and, at the right end, the space the prototype gives to search (search is not built). The title wraps. |
| Lead default 6, narrowed on 2026-12-31, not an owner decision | That TalkBack reads the new month title is now L1. What stays a lead default: the month title is a polite live region; what TalkBack says when it changes while the Ledger is hidden under Add is not known and is not claimed. |
| Lead default 7, retired on 2026-12-31 | The scroll to the top on a month change is now L1. |
| Lead default 8, retired on 2026-12-31 | "Về tháng hiện tại" while a past month is shown is now D8. |
| Lead default 9, retired on 2026-12-31 | The order above the Ledger is now L2. |
| Lead default 10, not an owner decision | When the shell applies a committed save, it reads today with `readToday()` for the current month, not the rendered today. |
| Lead default 11, narrowed on 2026-12-31, not an owner decision | "Đã lưu." staying until a month change is now L2. What stays a lead default: the change of the shown month that the save itself makes does not count as that month change. |
| Lead default 12, retired on 2026-12-31 | A save that commits while another month is shown moves the Ledger to the entry's month; this is now L2 (and was already the rule of record-entry-form). |
| Lead default 13, not an owner decision | New whole-App tests use the project's 30 s Jest limit in `package.json` and set none of their own; no existing test's limit changes. |
| Lead default 14, not an owner decision | L9 and L10 are carried out in this change, because it changes the Ledger anyway. |
| Lead default 15, not an owner decision | The advice of L9 is the existing stall line, with no new words, shown below "Đang mở sổ…"; the 15 s count from each entry of the opener into opening, the one at start included. |
| Lead default 16, not an owner decision | When the connection is replaced while the stall line shows, the line stays as the advice of L9 for as long as that open lasts, without a new 15 s. |
| Lead default 17, not an owner decision | The sentence of L10 is a line of its own in its own polite live region, right below the stall line; the stall line's text stays as it is. It shows only while the Ledger shows the amounts of an earlier read of the same month, never during a first read, an open or a kept problem. |
| Lead default 18, not an owner decision | A held month equal to the current one stays held when today moves back into it, and today moving back before a held month shows the month of today. |

Departures from the approved prototype in this change, each with its decision: the buttons ‹ and › beside the month title (the owner decision above, L1, lead defaults 2 and 3); "Về tháng hiện tại" while an earlier month is shown (D8); the save banners with "Mở lại" (D10, their order L2); the stall line below "Đang mở sổ…" after 15 s of opening (L9, lead defaults 15 and 16); "Số đang hiện có thể là số cũ." below the stall line (L10, lead default 17). The device steps for the month buttons come with record-entry-date, whose device session checks this change too; `docs/setup.md` does not change here.

## Pending decisions

The amount bound for limit, plan and payment fields and the device matrix have provisional defaults (see above); the owner can confirm or overrule them, and the device matrix is revisited once the owner's phone is known. Before scheduling, confirm supported cycles, trial handling, edit and undo policy, alert timing and lock-screen privacy. Before release, approve translated copy, distribution channel and device coverage. App version numbers and alert defaults remain proposals.
