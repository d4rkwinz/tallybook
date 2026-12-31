# Design: ledger-month-navigation

## Overview

`MonthStepper` in the kit renders two glyph buttons around the month title. `LedgerScreen` renders it only when the app passes `navigation`. The shell computes everything from one function, `pastOrNull`, through reducers of the `Navigation` object that record-entry-form put in `src/app/navigation.ts`. `useLedgerMonth` also counts 15 s while the opener opens (L9), and `LedgerScreen` adds the old-amount line under the stall line of a held refresh (L10). Nothing that record-entry-form writes changes, and this change writes nothing to storage.

## Components

| Module | Responsibility |
|---|---|
| `src/shared/i18n/monthNavigationCopy.ts` | `{ vi: { previous, next }, en: { previous, next } }` |
| `src/shared/ui/MonthStepper.tsx` | Two `Pressable`s with role `button`, `accessibilityLabel`, `accessibilityState.disabled`, 48 dp; glyph `Text` hidden from accessibility; title slot |
| `src/features/ledger/LedgerScreen.tsx` | Optional `navigation: { onPrevious, onNext, previousDisabled, nextDisabled }`; title with `accessibilityLiveRegion="polite"` and no `numberOfLines`; on a month change `getScrollResponder()?.scrollTo({ y: 0, animated: false })` |
| `src/app/navigation.ts` | `pastOrNull`, `shownMonth`, `showPreviousMonth`, `showNextMonth`, `followCurrentMonth`; `showOutcome` uses `pastOrNull` |
| `src/app/AppShell.tsx` | Shown month, reducers through `setNav(updater)`, the follow effect, the return link on `pastOrNull`, optional prop `readToday` for the outcome |
| `src/app/App.tsx` | Passes `readToday` of `src/platform/today` to the shell |
| `src/features/ledger/useLedgerMonth.ts` | `openings` in the tracked state; the opening timer and the carry-over; `stalled` also true for them |
| `src/shared/i18n/ledgerCopy.ts` | New export `ledgerOldAmountsCopy` |

## The shell

record-entry-form holds one state, `nav: Navigation = { tab, ledgerMonth, kind, notice, refresh }`, changed only by reducers through `setNav`. This change adds four reducers and keeps that style.

```
current = monthOf(today)                                   // today from useLocalToday
shown = shownMonth(nav, current)                           // pastOrNull(nav.ledgerMonth, current) ?? current
onPrevious: setNav((n) => showPreviousMonth(n, current))   // n unchanged when shownMonth(n) === '0001-01', else previousMonth(shownMonth(n)), notice null
previousDisabled = shown === '0001-01'                     // the guard above keeps previousMonth from throwing on a second press in one act
onNext:     setNav((n) => showNextMonth(n, current))       // pastOrNull(nextMonth(shownMonth(n)), current), notice null
nextDisabled = pastOrNull(shown, current) === null
effect [nav.ledgerMonth, current]: setNav((n) => followCurrentMonth(n, current))   // null and notice null when pastOrNull(current, ledgerMonth) !== null, i.e. ledgerMonth AFTER current; else n
slot (testID shell-slot, minHeight 48, hidden from TalkBack when empty): notice line, then return link line, each minHeight 48
return link when pastOrNull(nav.ledgerMonth, current) !== null
outcome: setNav((n) => showOutcome(n, outcome, later(readToday?.() ?? today, today)))   // ledgerMonth = pastOrNull(outcome.month, monthOf(the later day))
```

`pastOrNull` compares the whole `YYYY-MM` key, year first (the keys are zero-padded, so `month < current` on the strings orders year and then month); a limit on the month number alone lets December 2026 count as after January 2027 (`past-or-null`, `shell-year-boundary`). The first month 0001-01 is guarded twice: ‹ is disabled there, and `showPreviousMonth` returns the state unchanged there, so `previousMonth`, which throws before 0001-01, is never called on it (`shell-first-month`).

The outcome line is the rule of record-entry-form: null for the current month, and otherwise the entry's month, which is always earlier, because no entry is in the future. The only difference is that the current month is the later of the month of `readToday()` at the moment of the outcome (should-fix 5) and the rendered current month (early review, minor 3). `readToday()` can be ahead of the rendered today after midnight, and behind it for up to a minute after the clock or the zone moves back; with `readToday()` alone, a save into May while the rendered today is in June showed June with "Đã lưu." and without the row (`outcome-stale-today` and fault 12 still hold: with the rendered today alone the Ledger follows today to June). `readToday` is an optional prop: `App` passes the platform one; `src/app/AppShell.test.tsx` renders the shell without it and gets the rendered today, as before.

**Why the follow effect resets only a month after the current one.** The stand-in on the real shell showed that an effect which resets every month that is not past (the first design) makes the `readToday()` read pointless. A save dated 2027-05-31 that commits after midnight, while the rendered today is still 2027-05-31, gets `ledgerMonth = 2027-05` from `readToday()`. The rendered current month is still May, so May is "not past", and the first effect set it to null in the same frame. When `useLocalToday` then moved to June, the Ledger followed today to June and left the entry's month. Fault 12 was not observable. With the reset limited to a month after the current one, the held May stays, shows as the current month without the return link, and becomes a past month with the return link when today moves. Today moving back before a held month still resets it (`clock-moves-back`). One corner changes: today moving back exactly into the held month keeps it held, and moving forward again then shows that month instead of today's.

"Đã lưu." is set together with the month by the outcome. The shell clears it only on a change of the shown month that a later event causes: a button (the two reducers clear it), the return link (`backToCurrentMonth` clears it), or midnight while `ledgerMonth` is null (the effect of record-entry-form). It does not clear it in an effect on `shown`, because that effect would clear the notice of the save that changed the month (should-fix 6).

## The slot above the Ledger (early review, must-fix 1)

Without it, the first ‹ from the current month inserted the 48 dp link above the Ledger, the top row moved down by 48 dp, and a second tap at the same place hit the link: three quick taps ended one month back. The shell now keeps one `View` (`shell-slot`, `minHeight` 48 dp, `size.touchTarget`) above the Ledger in every state. It holds "Về tháng hiện tại" on an earlier month, "Đã lưu." on the current month after a save, both on two lines with the notice first (L2) after a save that ends in an earlier month, and is empty otherwise. Each line (`shell-slot-line`) has the same `minHeight` and centres its content; it is a minimum, not a height, so a line grows with the font scale and is never cut. An empty slot has `accessibilityElementsHidden` and `importantForAccessibility="no-hide-descendants"`. The banner stays above the slot.

From the current month, with or without "Đã lưu.", the first ‹ swaps one 48 dp line for another, so the top row stays where it was (at a font scale where neither line wraps; at 360 dp "Về tháng hiện tại" wraps first, and then its line is the higher one). The empty slot on the current month is a visible space the prototype does not have; the owner is asked about it, and the merge waits for the answer.

The two-line case, read from the styles at font scale 1 and 360 dp, in pane coordinates (not measured: Jest measures no layout). Before the press the slot is 96 dp (notice 0-48, link 48-96), the list starts below it with its 12 dp top padding, and ‹ is the touch target at x 50-98, y 108-156. The press shows the month before and clears "Đã lưu."; the link stays, so the slot becomes 48 dp and the row moves up by 48 dp: ‹ is now at y 60-108 and the link at y 0-48. A second tap at the same place (y 108-156) never reaches the link. What is under it: y 108-124 is the 16 dp margin above the navy card, y 124-140 the card's top padding, and y 140-156 the top of the first option of the kind toggle, "Đã chi" (x 36 to the end of its label, at least 48 dp wide), once the new month's read has settled; while it reads, "Đang đọc tháng…" sits at y 136 and nothing there is pressable. A tap at the centre of the old ‹ (y 132) lands on the card's padding and does nothing; only a tap in the lowest 16 dp of the old target reaches "Đã chi", which changes the kind only when "Đã thu" was selected. Two other presses clear "Đã lưu." there. › goes to the current month, the slot empties to 48 dp and the row moves up by 48 dp; under the old › (x 262-310, y 108-156) are the margin, the card's padding and the card beside the toggle, nothing pressable. The link itself goes to the current month and empties the slot too; the link line spanned the width at y 48-96, which is now the top row (y 60-108): a second tap there lands on the mark, ‹ (x 50-98, one month back), the title or ›, which is disabled on the current month. Jest measures no layout: the tests check the structure (the slot, its minimum height in all three states and the two lines in order), and the device session of record-entry-date checks three quick taps on ‹.

## Advice while the ledger opens and old amounts (L9, L10; read at 944147b)

Today `useLedgerMonth` has a stall timer only for a read: the read key is null while the opener is not `ready`, so nothing counts while it opens. `LedgerScreen` puts the stall line below the reading message (`stallBelow = stalled && view.status === 'reading'`) or above anything else (`stallAbove`).

```
tracked = { opener, entries, openings, carried }  // openings: +1 on each entry into 'opening', the one at mount included
                                                  // carried: this entry came from 'ready' while the last render showed the stall line (lead default 16)
openKey = opener.status === 'opening' ? openings : null
carried = openKey !== null && tracked.carried
effect [openKey, carried]:
  if openKey === null or carried: return
  timer = setTimeout(() => current && setOpenStalled(openKey), STALL_MS)
  cleanup: current = false; clearTimeout(timer)
stalled = (read !== null && stalledRead === read) || (openKey !== null && (carried || openStalled === openKey))
effect (every render): stalledShown.current = stalled

LedgerScreen:
  stallBelow = stalled && (view.status === 'reading' || view.status === 'opening')   // below "Đang mở sổ…"
  stallAbove = stalled && !stallBelow
  oldAmounts = stallAbove && view.status === 'month'                                  // a kept month view
  render: {stallAbove && <StalledLine/>} {oldAmounts && <Text testID="ledger-stalled-old" accessibilityLiveRegion="polite">…</Text>} … {stallBelow && <StalledLine/>}
```

The "shown when the opener left `ready`" test is a value taken in the `follow` reducer of the subscription, from the stall state of the last render (a ref updated in an effect), because the read's own effect has already been cleaned up when the opener changes. The carried line counts in `stalled` in the same render as the change, so it is not removed for one render and put back by an effect (which a live region could announce twice). A change from `ready` to `failed`, `closed` or `too-new` takes no carry-over, so `LedgerScreen.advice.test.tsx` "removes a stall line that shows when the opener leaves ready" stays true.

Existing tests that hold the exact stall line and why they stay unchanged:

| Test | What it holds | Why it still passes |
|---|---|---|
| `src/features/ledger/LedgerScreen.advice.test.tsx` | `queryByText(STALLED[language])`; the place of `JSON.stringify(STALLED)` in the rendered tree before the kept total or after the reading message; 10 s of opening then ready in "counts 15 s from the start of the reads" | The stall line's `Text` keeps the exact text; the old-amount line is a sibling, not a child; the opening lasts 10 s there, under the 15 s |
| `src/features/ledger/LedgerScreen.live.test.tsx` | `expectOwnRegion(STALLED)` and `expect(textOf(stallAbove)).toBe(STALLED)` during a held refresh over 0 ₫ | The old-amount line has its own polite region, so the stall line's region still holds exactly the stall line; the old-amount sentence is not in its `STATE_MESSAGES` list, and its region holds no row or toggle |
| `src/app/AppShell.banners.test.tsx` | `queryByText(ledgerStalledCopy.vi)` null at 14.9 s and `getByText` at 15 s during a held refresh | Exact text of a separate `Text`; one stall line only |
| `src/app/App.reopen.test.tsx` "A reopen held for 15 s" | No stall line; the opener is `opening` for 15 s behind the hidden Ledger | The Ledger now shows the stall line there; the test asserts only `stillSaving`, `stallAdvice`, `bannerSaving` and `bannerAdvice`, whose texts differ from the stall line |

Not changed: `ledgerCopy` and its key list in `src/shared/i18n/ledgerCopy.test.ts` (the sentence is the separate export `ledgerOldAmountsCopy`), `ledgerStalledCopy`, `STALL_MS`, every file of `src/data`.

## Decisions of the lead on the first draft

1. Calendar source: the kit calendar (3b).
2. Two changes, navigation first: this change.
3. Keep "Đã lưu." (no change to it here).
4. API 24 is checked at the M1 exit check.
5. The advice names the month when it is not the current one (3b, critique M7).

Owner decisions of 2026-12-31, passed on by the coordinating agent: the buttons ‹ and › back to every earlier month and stopping at the current month; from the answer "Đồng ý tất cả" on eleven departures from the prototype, D8 ("Về tháng hiện tại" while an earlier month is shown), D10 (the save banners with "Mở lại") and D11 (the earlier day follows in 3b; the owner's trial build waits for both); and from the answer "Đồng ý tất cả" on the ten points of the step 3 list, L1 (› dimmed and inactive on the current month, the list to the top on a month change, TalkBack reading the button names and the new month title), L2 (the Ledger goes to the month of a saved entry also while another month is shown, "Đã lưu." stays until a month change, the order save state, "Đã lưu.", "Về tháng hiện tại"), L3 (a past month stays across midnight; a restart opens on the current month with Đã chi), L9 (the swipe-away advice after 15 s of opening) and L10 ("Số đang hiện có thể là số cũ." under the stall line of a slow refresh with old amounts shown). Points L4 to L8 belong to record-entry-date. The wording stays a draft; the owner reviews it with a trial build. Everything else in this design stays a lead default (proposal, lead defaults 1 to 18).

## Critique items placed here

| Item | Where |
|---|---|
| M1 glyph buttons | lam-dem-ui spec "Month step buttons"; criteria `stepper-names-without-text`, `existing-tests-unchanged` |
| M3 one limit, criteria by owner | ledger-screen spec "One month limit"; criteria `past-or-null`, `shell-walk`, `shell-year-boundary`, `shell-first-month`, `clock-*`, `navigation-mutants` |
| L3 nothing stored | spec "Kind not stored", "Month not stored"; criterion `app-not-stored` |
| M10 test-integrity in zsh | criterion `test-integrity` |
| Should-fix 1 updater | `shell-two-presses-one-act` (both buttons) |
| Should-fix 4 top row | spec "Month buttons on the Ledger"; `screen-title-live-wrapping`; 360 dp in 3b's device session |
| Should-fix 5 stale today | `outcome-stale-today` |
| Should-fix 6 notice | `notice-cleared-by-move` |
| Should-fix 8 late save | `outcome-late-save-jumps` |
| Should-fix 10 scroll | `screen-scroll-top` |
| Should-fix 11 banner order | `banner-order`; font scale 2 in 3b's device session |
| L9 advice while opening | ledger-screen spec "Advice while the ledger opens"; criteria `opening-advice-at-15s`, `opening-advice-replaced`, `opening-advice-ends`, `ledger-advice-mutants` |
| L10 old amounts | ledger-screen spec "Old amounts under a stalled refresh"; criteria `old-amounts-copy`, `old-amounts-kept-month`, `old-amounts-not-first-read`, `ledger-advice-mutants` |

## What of record-entry-form this touches (read on its code at 944147b; places named by function, because the form's lines keep moving)

- **`showOutcome`** in `src/app/navigation.ts` sets `ledgerMonth: outcome.month === monthOf(today) ? null : outcome.month`. It becomes `pastOrNull(outcome.month, monthOf(today))`: the same value for every month that is not after today. In `AppShell`, the outcome effect (the one that calls `store.takeOutcome`) passes `readTodayRef.current?.() ?? todayRef.current` in place of `todayRef.current`.
- **The return link**, the `Button` with `copy.backToCurrentMonth` in the Ledger pane of `AppShell`, is rendered on `nav.ledgerMonth !== null`. It becomes `pastOrNull(nav.ledgerMonth, currentMonth) !== null`, because a held month equal to the current one is shown as the current month.
- **The shown month**, the `month` prop of `LedgerScreen` in `AppShell`, is `nav.ledgerMonth ?? currentMonth` and becomes `shownMonth(nav, currentMonth)`.
- **The banner order** in the Ledger pane (`testID="shell-ledger"`) is already the one of this change: banner (`shell-banner`), notice (`shell-notice`), return link, Ledger. The notice and the link move into one slot (`shell-slot`, see "The slot above the Ledger"); the order stays. The notice loses its vertical padding, because its line now has the minimum height.
- **The keyboard offset** that 944147b added (`keyboardOffset={insets.top}` on `EntryForm`) is in the form pane, not the Ledger pane; this change does not touch it.
- **`AppShellProps`** gains the optional `readToday`; no test of the form passes it, and none needs to.
- **Every other rule is untouched:** writes, phases, the outcome slot, the copy, `backToCurrentMonth`, `clearNotice`, the midnight effect.

## Proofs (scratch copy of f6f36a6, the merge of record-entry-form d23d643; Node 24.24.0; one Jest worker)

- The 3a stand-in (the modules above, written from this design) on the real shell: `npx tsc --noEmit` clean; all 58 existing suites of `src/app`, `src/features` and `src/shared` (165 tests) passed unchanged. No test of record-entry-form broke.
- Tests written from the criteria in scratch files: `navigation.scratch.test.ts` (past-or-null), `App.nav3a.scratch.test.tsx` (12 whole-App tests on the real opener over node:sqlite: shell-walk, shell-back-to-null, shell-two-presses-one-act, shell-last-press in both release orders, clock-keeps-past-month, clock-moves-back, the four outcome tests and banner-order), `LedgerScreen.nav.scratch.test.tsx` (the five screen criteria). All passed.
- Mutants, each alone, against those tests:

  | Fault | Failed tests |
  |---|---|
  | (6) `<= 0` in `pastOrNull` | past-or-null, shell-walk, clock-keeps-past-month, clock-moves-back, outcome-stale-today, banner-order |
  | (8) `pastOrNull` returns any month, next never disabled | 12 of 13, among them past-or-null, shell-walk and both clock tests |
  | (9) `pastOrNull` returns any month | the same 12 |
  | (10) `onPrevious` uses `nav` of the last render | shell-two-presses-one-act |
  | (11) `useLedgerMonth` keeps a late read and the view ignores the key | shell-last-press (April released before March) |
  | (12) outcome from the rendered today | outcome-stale-today, banner-order |

  Restored: all passed.
- Found by the stand-in and corrected here: the follow effect (above); `scrollToLocation` fails on an empty month, so the screen uses the scroll responder; `screen-scroll-top` spies on `SectionList.prototype.getScrollResponder`; the prop names `onPrevious`/`onNext`; `outcome-stale-today` had a case in which the right shell and fault 12 show the same month (a save dated 2027-06-01 shows May under both until today ticks), so its case is now a save dated 2027-05-31 that commits after midnight.
- Found by the first stand-in: `import { type LocalMonth }` in `src/app/navigation.ts` fails `src/shared/rules/boundary.test.ts:65`. `import type { LocalMonth }` passes; the real file already uses it.
- Command criteria at the head f6f36a6 with `/bin/sh`: `test-integrity` printed `test-integrity-ok` (exit 0). `existing-tests-unchanged` fails by design until record-entry-form is merged into main: `git cat-file -e` exits 128 with "path 'src/app/App.today.test.tsx' exists on disk, but not in '9dec92f…'" (the merge base is still origin/main at 9dec92f). The stub-git matrix of the first draft (sh, bash, zsh; root and `src/app`; seven states) stands.
- L9 and L10, proved on a scratch copy of 5b22502 outside the repository (Node 24.24.0, one Jest worker, `--testTimeout=30000` as the 30 s limit of main's `package.json`; no test sets its own): a stand-in of `ledgerOldAmountsCopy`, `useLedgerMonth.ts` (the code above) and `LedgerScreen.tsx`, with `LedgerScreen.opening.test.tsx`, `LedgerScreen.oldAmounts.test.tsx` and `ledgerOldAmountsCopy.test.ts` written from the criteria. `npx tsc --noEmit` clean; the 75 suites of `src/features`, `src/app`, `src/shared` and `src/platform` (198 tests, the 3 new suites included) passed, so `LedgerScreen.advice.test.tsx`, `LedgerScreen.live.test.tsx`, `AppShell.banners.test.tsx`, `App.reopen.test.tsx` and every other existing test pass unchanged. Faults, each alone, against the two screen files:

  | Fault | Failed tests |
  |---|---|
  | (13) no carry-over | opening-advice-replaced |
  | (14) a plain flag, its timer neither cleared nor checked | opening-advice-replaced, opening-advice-ends |
  | (15) the entry count not raised on a later entry | opening-advice-replaced |
  | (15) the timer started only at mount | opening-advice-replaced |
  | (16) the old-amount line with every stall line | old-amounts-not-first-read |
  | (17) the sentence inside the stall line's `Text` | old-amounts-kept-month, opening-advice-replaced |

  Restored: all passed. Found and corrected: (b) of `opening-advice-replaced` as first worded (settled reads, then opening at once) passed with the first form of fault 15, because the count is then raised only once; (b) now opens first, stalls, goes to ready and opens again. The three `not wrapped in act` warnings of `VirtualizedList` in `App.test.tsx`, `App.persist.test.tsx` and `App.results.test.tsx` show at 5b22502 without the stand-in too.
- Rev 2 (the tester's ack of rev 1 found two faults that no criterion saw), on the same scratch copy of 5b22502: a stand-in of the shell (`pastOrNull` on `compareLocalMonths`, the four reducers with the 0001-01 guard in `showPreviousMonth`, the follow effect, the return link, `readToday`, a minimal `MonthStepper` and the `navigation` prop) with `navigation.test.ts` (the final `past-or-null`) and `App.navigation.test.tsx` (`shell-year-boundary`, `shell-first-month`, `shell-two-presses-one-act` with both buttons, `app-not-stored`), and the stored value problem and overflow cases added to `old-amounts-not-first-read`. `npx tsc --noEmit` clean; all 102 suites under `src` (306 tests) passed. Faults, each alone:

  | Fault | Failed tests |
  |---|---|
  | `pastOrNull` compares only the month number (`month.slice(5) < current.slice(5)`) | shell-year-boundary, past-or-null |
  | ‹ never disabled at 0001-01 (the reducer guard kept) | shell-first-month |
  | ‹ never disabled and no guard in `showPreviousMonth` (`previousMonth` throws) | shell-first-month |
  | (10) Tháng sau reads the shown month of the last render | shell-two-presses-one-act |
  | the old-amount line above a kept stored value problem or overflow | old-amounts-not-first-read |

  Restored: all passed. Not held by a criterion: a second press on ‹ inside one `act` from 0001-02 with ‹ still enabled; the guard in `showPreviousMonth` covers it (spec, "One month limit").
- Not run: the criteria on a device; the copy and stepper unit criteria (`copy-parity`, `stepper-*`) were not written as tests, only exercised through the screen and shell tests.
