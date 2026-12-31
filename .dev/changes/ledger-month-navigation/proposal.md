# Proposal: Move between months on the Ledger

**Status**: approved

## Summary

The Ledger gets two glyph buttons beside the month title, "Tháng trước" and "Tháng sau", so a person can look at any earlier month and come back. It also adds two things to the Ledger that the owner agreed to (L9 and L10): the swipe-away advice when opening the ledger takes more than 15 s, and the sentence "Số đang hiện có thể là số cũ." under the stall line while old amounts are shown. This is change 3a of the third part (lead default). It only reads and still writes nothing to storage: no new write, no new statement, no change to the repository, the opener or the migration. It merges before record-entry-date (3b), which adds another day and saves into past months.

## Motivation

After record-entry-form, a save at 23:59 on a month end that is killed and restarted after midnight lands in a month that the Ledger cannot show (record-entry-form, Open Question 1, accepted for team builds until the third part closes it). Past months in 3b need the same thing: after a kill, the person must be able to look at the month of the entry before typing it again (record-entry-form critique, M2). This change gives the Ledger that ability on its own, small and with no write path.

## Requirements

### Problem Statement
A person cannot look at another month on the Ledger.

### Target Users
A person who records personal spending and income in VND on an Android phone, in Vietnamese or English.

### User Stories
1. As a person, I want to move to an earlier month and back, so that I can check what is stored there.
2. As a person whose ledger does not open or whose refresh hangs, I want to be told what to do and that the amounts may be old, so that I do not trust stale numbers or wait for ever.

### Success Criteria
- [ ] "Tháng trước" and "Tháng sau" move by one month, carry their names only in `accessibilityLabel`, and "Tháng sau" stops at the current month (Month step buttons; One month limit).
- [ ] The last press wins, also for two presses in one frame (One month limit).
- [ ] A past month stays across midnight; when today moves back, a month after today is never shown, and the Ledger follows today again (Month and kind held by the app).
- [ ] After a save, the Ledger shows the entry's month by the rule of record-entry-form, with the current month read from `readToday()`, and "Đã lưu." stays until a later month change (Month and kind held by the app).
- [ ] After 15,000 ms of opening, and not at 14,999 ms, the Ledger shows the stall line below "Đang mở sổ…"; a stall line shown when the connection is replaced stays while that open hangs; the advice and its timer go when opening ends or the screen unmounts (Advice while the ledger opens).
- [ ] During a stalled refresh with a kept month, "Số đang hiện có thể là số cũ." shows below the stall line, and never during a first read (Old amounts under a stalled refresh).
- [ ] No existing test changes (Month buttons on the Ledger: no prop, no control; glyphs, no text; the stall line's own text is unchanged).

### Constraints
- Stacked on record-entry-form, whose rev 3 contract is accepted and fixed. This change uses its shell (`ledgerMonth`, "Về tháng hiện tại", "Đã lưu.", the banners) and changes none of its writes.
- Navigation state is not stored (`.dev/specs/ledger-screen/spec.md:109`).
- Owner decisions of 2026-12-31, passed on by the coordinating agent (recorded in `docs/context.md`). Nothing else in this change is an owner decision. Below, D8 is point 8 of the answer on the departures and L1 is point 1 of the answer on the step 3 list.
  - The Ledger gets the buttons ‹ and › to look at earlier months, back to every earlier month, stopping at the current month.
  - Asked about eleven departures from the prototype, the owner wrote "Đồng ý tất cả". Of these, this change uses:
    - D8: while an earlier month is shown, there is also a button "Về tháng hiện tại".
    - D10: the Ledger banners "Đang lưu…", "Chưa chắc đã lưu" and "Giao dịch chưa được lưu", with "Mở lại", while a save is unsettled. Their exact texts are the accepted copy of record-entry-form; this change keeps them as they are.
    - D11: the first form records today only, picking an earlier day follows in the next step (record-entry-date, still in M1), and the owner gets a trial build only when both are in. This change alone therefore gives the owner no trial build.
  - Asked about ten points of the step 3 list, the owner wrote "Đồng ý tất cả". Of these, this change uses (points 4 to 8 are in record-entry-date):
    - L1: › is dimmed and inactive on the current month. A month change takes the list to the top. TalkBack reads the button names ("Tháng trước", "Tháng sau") and the new month title.
    - L2: after a save the Ledger goes to the month of the saved entry, also while another month is shown. "Đã lưu." stays until a month change. Order at the top: save state, "Đã lưu.", "Về tháng hiện tại".
    - L3: a past month stays shown across midnight. After a restart the app opens on the current month with Đã chi.
    - L9: when opening the ledger takes more than 15 s, it also shows the swipe-away advice, as for a slow read.
    - L10: when a refresh is slow and the old amounts are still shown, the stall line adds "Số đang hiện có thể là số cũ." (English draft: "The amounts shown may be old.").
  - The wording stays a draft; the owner reviews it with a trial build.
- Lead defaults, not owner decisions (recorded in `docs/context.md`). Retired and narrowed numbers are kept so that the other defaults keep theirs:
  1. Two changes, navigation first. This change is 3a; record-entry-date (3b) follows (lead decision on Open Question 2 of the first draft).
  2. The two buttons sit beside the month title. Each glyph is hidden from accessibility, and each button carries its name in `accessibilityLabel` only (that TalkBack reads the names is L1). The names are in `src/shared/i18n/monthNavigationCopy.ts`, a copy file of this change, so 3b does not edit its test.
  3. Narrowed on 2026-12-31 ("Tháng sau" disabled on the month of local today is now L1). What stays a lead default: "every earlier month" is carried out as 0001-01, the first month the date rules allow, so "Tháng trước" is disabled there.
  4. `pastOrNull(month, current)` in `src/app/navigation.ts` is the one place of that limit.
  5. The top row holds the mark, ‹, the title, › and, at the right end, the space the prototype gives to search (not built). The title wraps.
  6. Narrowed on 2026-12-31 (that TalkBack reads the new month title is now L1). What stays a lead default: the month title is a polite live region, and what TalkBack says when it changes while the Ledger is hidden under Add is not known and is not claimed.
  7. Retired on 2026-12-31: the scroll to the top on a month change is now L1.
  8. Retired on 2026-12-31: "Về tháng hiện tại" while a past month is shown is now D8.
  9. Retired on 2026-12-31: the order above the Ledger (save banner, "Đã lưu.", "Về tháng hiện tại") is now L2.
  10. When the shell applies a committed outcome, it reads `readToday()` for the current month.
  11. Narrowed on 2026-12-31 ("Đã lưu." stays until a month change is now L2). What stays a lead default: the change of the shown month that the outcome itself makes does not count as that month change.
  12. Retired on 2026-12-31: a save that commits while another month is shown moves the Ledger to the entry's month; this is now L2 (and was already the accepted rule of record-entry-form).
  13. New whole-App tests use the project's 30 s Jest limit (`package.json`, PR 14) and set none of their own; no existing test's limit is changed.
  14. L9 and L10 are carried out in this change, because it changes the Ledger anyway and the accepted contract of record-entry-form stays as it is.
  15. The advice of L9 is the existing stall line (`ledgerStalledCopy`) with the same `testID`, shown below "Đang mở sổ…"; it adds no new words. The 15 s count from each entry of the opener into opening, the one at mount included.
  16. When the connection is replaced while the stall line is shown, the stall line stays shown as the advice of L9 for as long as that open lasts; it does not go away and wait another 15 s.
  17. The sentence of L10 is a line of its own, `testID="ledger-stalled-old"`, in its own polite live region, right below the stall line; the stall line's own text stays exactly as it is. It shows only while the Ledger shows the amounts of an earlier read of the same month (a kept month view), never during a first read, an open or a kept problem.
  18. A held month equal to the current one stays held when today moves back into it (design.md, the follow effect), and today moving back before a held month shows the month of today.

### Open Questions
- None. The lead decided the questions of the first draft (see design.md, Decisions).

## Copy

| Key | Vietnamese | English |
|---|---|---|
| Previous month (accessible name only) | Tháng trước | Previous month |
| Next month (accessible name only) | Tháng sau | Next month |
| Old amounts, below the stall line (`ledgerOldAmountsCopy` in `src/shared/i18n/ledgerCopy.ts`, L10) | Số đang hiện có thể là số cũ. | The amounts shown may be old. |
| Advice while the ledger opens (L9) | The existing stall line `ledgerStalledCopy`, unchanged: Việc đọc vẫn chưa xong. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại. | Reading has not finished. Swipe Tallybook away from recent apps, then open it again. |

`ledgerOldAmountsCopy` is a separate export, like `ledgerStalledCopy`, so the key list that `src/shared/i18n/ledgerCopy.test.ts` pins for `ledgerCopy` does not change.

## Scope

### In Scope
- `src/shared/ui/MonthStepper.tsx` and `src/shared/i18n/monthNavigationCopy.ts`.
- `LedgerScreen`: the optional `navigation` prop, the live and wrapping title, the scroll to the top, the advice while the ledger opens (L9) and the old-amount line (L10).
- `src/features/ledger/useLedgerMonth.ts`: the 15 s count while the opener is opening, and the carry-over of a shown stall line when the connection is replaced (L9).
- `ledgerOldAmountsCopy` in `src/shared/i18n/ledgerCopy.ts` (L10).
- `src/app/navigation.ts` with `pastOrNull`; in the shell, the shown month, the handlers, the effect, "Về tháng hiện tại", the banner order, the outcome month from `readToday()` and the notice rule.
- `docs/context.md` rows, `README.md`, `.dev/project.md`.

### Out of Scope
- Another day, the calendar, past-month saves, the advice that names a month, and the device session: record-entry-date (3b), which also checks this change on the emulator.
- Search (its space is kept), swipe gestures, and a stored last month.
- `docs/setup.md`: the device steps for the month buttons come with 3b, whose device session checks this change too.

## Departures from the approved prototype

| Departure | Why |
|---|---|
| Glyph buttons ‹ and › beside the Ledger's month title; the prototype shows the month as fixed text (`prototype/lam-dem.html:136`) | Owner decision of 2026-12-31 (passed on by the coordinating agent): look at every earlier month, stopping at the current month. The prototype has no way to change month. › dimmed and inactive on the current month, the scroll to the top and the names that TalkBack reads are L1 ("Đồng ý tất cả", passed on by the coordinating agent). Their place beside the title, ‹ disabled at 0001-01 and the names only in `accessibilityLabel` are lead defaults 2 and 3 |
| "Về tháng hiện tại" above the Ledger while an earlier month is shown | D8 of 2026-12-31 ("Đồng ý tất cả", passed on by the coordinating agent) |
| The banners "Đang lưu…", "Chưa chắc đã lưu" and "Giao dịch chưa được lưu" with "Mở lại" above the Ledger while a save is unsettled (texts of record-entry-form) | D10 of 2026-12-31 ("Đồng ý tất cả", passed on by the coordinating agent). Their order above the Ledger (save state, "Đã lưu.", "Về tháng hiện tại") is L2 |
| The stall line below "Đang mở sổ…" after 15 s of opening; the prototype shows no opening or stall state | L9 of 2026-12-31 ("Đồng ý tất cả", passed on by the coordinating agent). Reusing the stall line, its place and the carry-over across a replaced connection are lead defaults 15 and 16 |
| "Số đang hiện có thể là số cũ." below the stall line during a stalled refresh with old amounts shown | L10 of 2026-12-31 ("Đồng ý tất cả", passed on by the coordinating agent). A line of its own in its own live region is lead default 17 |

## Affected Areas

| Area | Impact |
|------|--------|
| `src/shared/ui/MonthStepper.tsx`, `src/shared/i18n/monthNavigationCopy.ts` | New |
| `src/features/ledger/LedgerScreen.tsx` | Optional prop, live title, scroll to top, stall line below the opening message, old-amount line |
| `src/features/ledger/useLedgerMonth.ts` | `stalled` also true after 15 s of opening and across a replaced connection |
| `src/shared/i18n/ledgerCopy.ts` | New export `ledgerOldAmountsCopy`; `ledgerCopy` and `ledgerStalledCopy` unchanged |
| `src/app/navigation.ts`, `src/app/AppShell.tsx` (from record-entry-form) | `pastOrNull`, handlers, effect, return link, banner order, outcome month |
| `docs/context.md`, `README.md`, `.dev/project.md` | Decisions and state |

## Dependencies

- record-entry-form merged (stacked on `feat/record-entry-form`). This change needs its `AppShell`, `navigation.ts` with `ledgerMonth`, the outcome slot, "Về tháng hiện tại", "Đã lưu." and the banners.
- Needed by record-entry-date (3b): `MonthStepper` (the calendar uses it), `pastOrNull`, the shown month, and `src/app/App.navigation.test.tsx` at 3b's merge base.
- No new package. Contract without `--risk money`: this change still writes nothing to storage (no file of `src/data` changes); owner-review path: `docs/context.md`.

## Risks

| Risk | Mitigation |
|------|------------|
| Three guards for one limit hide each other's faults (critique M3) | One function, `pastOrNull`; faults 6, 8 and 9 each failed two whole-App tests in a scratch stand-in (design.md, Proofs) |
| Text buttons break `App.persist.test.tsx:121-122` | Glyphs; names only in `accessibilityLabel`; the stand-in passed that file unchanged |
| A form test lists the Ledger's controls through the whole App | Answered by the second reading: no test of `src/app` or `src/features/entry` lists controls (no `findControls`, `expectNoControls` or unnamed `getAllByRole('button')`); the only list is `LedgerScreen.month.test.tsx:173-198`, which renders the screen without `navigation`. All 58 suites of the form passed with the stand-in at f6f36a6 (design.md, Proofs). At 944147b the form changed `AppShell.test.tsx` and the `EntryForm` tests for the keyboard offset; they hold no control list, and they were not run again with a stand-in |
| The title row is too narrow at 360 dp or font scale 2 | The title wraps; checked in 3b's device session at 360 dp |
| `type LocalMonth` in a file of `src/app` fails `src/shared/rules/boundary.test.ts:65` | `import type { LocalMonth }` (seen in the stand-in) |
| The new lines change the exact stall line that existing tests hold: `src/features/ledger/LedgerScreen.advice.test.tsx` (`queryByText` and the place of the quoted line in the tree), `src/features/ledger/LedgerScreen.live.test.tsx` (`expect(textOf(stallAbove)).toBe(STALLED)` and `expectOwnRegion(STALLED)`) and `src/app/AppShell.banners.test.tsx` (`getByText(ledgerStalledCopy.vi)` at 15 s) | The stall line's `Text` keeps exactly `ledgerStalledCopy[language]`; the L10 sentence is a sibling `Text` in its own live region, never inside the stall line's; the L9 advice is the same line in the same place below the state message as during a first read. None of these files changes (`existing-tests-unchanged`) |
| An existing test holds the opener in opening for 15 s or more and would now see the advice | Read at 944147b: `LedgerScreen.advice.test.tsx` "counts 15 s from the start of the reads" opens for 10 s only; `LedgerScreen.live.test.tsx`, `LedgerScreen.states.test.tsx`, `useLedgerMonth.test.tsx` and `LedgerScreen.month.test.tsx` advance no time while opening. `src/app/App.reopen.test.tsx` ("A reopen held for 15 s") holds a reopen for 15 s behind the hidden Ledger, which now shows the advice; that test asserts only the form's lines, `bannerSaving` and `bannerAdvice`, whose texts differ from the stall line, so it stays unchanged. Not run with a stand-in |
| A held reopen of a left save shows two advices on the Ledger: the banner's `bannerAdvice` and the stall line of L9 | Accepted as a lead default for the trial build (both say to swipe the app away); left open for the owner's review of the wording |

## Decision Rationale (WHY)

### Why one limit function?
**Context:** the first draft limited months in the handler, in a clamp and in an effect, and each one hid the loss of another (critique M3).
**Decision:** `pastOrNull` is used by the shown month, both reducers, the disabled state of next, the return link, the outcome and the follow effect (as `pastOrNull(current, ledgerMonth)`, a held month after today). A held month equal to today's stays held, so that an outcome read from `readToday()` before the rendered today moved keeps its month (found on the real shell, design.md).
**Alternatives:** separate guards; their faults could not be seen.
**Trade-offs:** none found.

### Why a change of its own?
**Context:** navigation only reads, and 3b's money criteria depend on it.
**Decision:** merge it first (lead decision).
**Trade-offs:** a second review and CI build, and a stacked merge.
