# Tallybook roadmap and builder handoff

Android is first in the v1 sequence. The first usable build is M1 + M2. M3 and M4 follow. No dates are committed. Use the [stack guide](../TECHSTACK.md) and [architecture](../ARCHITECTURE.md). Each milestone requires every mapped check applicable to that phase to pass in both locales on the agreed profiles. Repeat earlier checks at each exit. Keep deferred scope in the [PRD](prd.md) outside these gates.

| Phase and outcome | Dependency | Exit and checks from the [spec](spec.md) |
| --- | --- | --- |
| M1 · Record money reliably | The provisional device matrix and the amount bound for limit, plan and payment fields are recorded as [defaults](context.md); the owner can overrule them | AC-01 through AC-04. Restart, invalid paste, edit across months and retry leave zero duplicate or lost entries. No schedules yet. |
| M2 · Understand the month | M1 and approved limit rules | AC-05 and AC-06. Reconcile each category to rows and each limit state to Ledger with zero discrepancy. Exclude forecasts. |
| M3 · Resolve recurring costs | M2 and confirmed cycle and undo rules | AC-07 through AC-12. Verify each transition against the checklist below, including cross-month settlement and no duplicate expense. Inspect alert eligibility here and test OS delivery in M4. |
| M4 · Use reminders and retain control | M3, approved permission, recovery and device matrix | AC-13 through AC-16 plus full regression. Demonstrate real alert delivery, denial recovery, offline upgrade recovery and accessible entry in each locale. No unresolved data loss or duplicate postings. |

After v1, review observed friction before prioritizing extra cycles, plan search or export. Each needs a new scope decision and checks.

## First Android slice · M1

Start with Ledger → Add → Save → Ledger using the view hook, repository and a migrated local database. Run each check offline in Vietnamese and English. Use a controlled date and only the entry records from F1 below.

- AC-01 · On a clean install verify empty Ledger. Enter expenses and income, restart, check 170,000 VND spent and 900,000 VND income, search and clear.
- AC-02 · Unit-test the parser and checked arithmetic, then run the [precision round trip](../DATA_MODEL.md) on Android. Reject future dates. Repeat for limit fields at M2 and plan and payment fields at M3.
- AC-03 · Move the 45,000 VND expense to April and another category. Verify May has 125,000 VND spent. Change zone, cancel deletion, then confirm and verify April removal.
- AC-04 · In a database integration test interrupt before commit, retry after an uncertain commit and double-submit. Check one durable entry, no partial changes and a recoverable draft on failure.

M1 covers the entry portions of these cases. Rerun shared checks as later forms ship. After Android v1, gate iOS delivery on its own supported device matrix, native adapter setup and all 16 cases passing in both locales, including VoiceOver, permission denial and migration. No iOS date is committed.

## Reproducible preflight

1. Product confirms [pending decisions](context.md). Design reviews localized screens against the frozen HTML. Engineering builds com.kobiqx.tallybook on the current default of Expo SDK 57 with minimum Android API 24, which the owner has not objected to, and pins the remaining toolchain, version, build number and storage schema before the first candidate. The debug build commands and the pinned toolchain are in [setup, build and checks](setup.md).
2. QA uses an isolated test profile. Start empty, set Asia/Ho_Chi_Minh and a controlled local date of 2027-05-21 for calendar tests. Use a real device clock and a near-future due time for delivery checks. Record the clock mode separately.
3. For fixture F1 enter a May limit of 800,000 VND, May 18 income of 900,000, May 19 Food of 45,000 and May 20 Household of 125,000. Add a monthly fictional bill “Paper Kite” due May 24 estimated at 130,000 with alerts off. Keep this fixture outside normal first launch.
4. Follow Recurring → bill → Link → Household → confirm (AC-09, M3). Check unchanged Ledger count, unchanged budget balance, one paid link and no open estimate for this slot. Undo and verify the Household row remains. Repeat via Record on a fresh fixture, then undo and check removal. Repeat with two rapid submissions and a stale detail screen. Create separate prior periods for comparison checks.
5. Reset only the disposable profile by clearing its app data and pending alerts. Verify empty Ledger and permission state before reseeding. Never reset personal records.

## Candidate review

Engineering supplies commit ID, artifact SHA-256, version, install and upgrade steps, fixture revision and known limitations. QA checks that the display name switches between Tallybook in English and Sổ Kỳ in Vietnamese. QA verifies the digest and records device model, OS, locale, font scale, permissions, starting state and timestamp with zone. Distinguish logical screen, state (such as empty or overdue) and device layout. Run TalkBack and keyboard checks on physical Android hardware including narrow width and 200% text. Simulators alone cannot qualify notifications or accessibility.

Schedule one result per AC revision, build, profile and starting context. Attach retries to the same case. Reconcile the schedule to met, not met, cannot check yet, unrun and unfinished. Report missing prerequisites explicitly. Return failures to engineering with minimal fictional reproduction, expected and observed behavior, affected state and safe next action. QA reruns the affected flow and dependencies. Product reviews unresolved risks before release.

## Prototype limits

The browser resets to May 2027 examples, uses Vietnamese VND formatting, a ten-digit input guard and sample comparison history. Test paste, cursor edits, oversized aggregates and long formatted values independently. The owner has approved the same ceiling of 9,999,999,999 VND per entry. Verify it natively. Synchronized redraws cannot prove atomic linking or forecast replacement. Reminder controls cannot prove permission handling, reboot recovery or delivery. No durable storage, upgrade, English layout or native accessibility result follows from visual approval.
