# Proposal: Ledger refresh in place, announcements, read advice and kit parts

**Status**: approved

## Summary

The Ledger reads its month again when the app asks for it and keeps the old snapshot on screen until the new one arrives, so a later save shows without a blank "Reading this month…" screen. TalkBack hears a state change and a new total. A read error, and a read that has not settled in 15 s, tell the person how to get out. The kit gains the input limits and the category picker that the form will use, and two tests pin how today moves back. This change writes no money. It is the first of three changes cut from the record-entry-form proposal (lead default): this one, then record-entry-form (the form for local today), then record-entry-date (another day and month navigation).

## Motivation

The PR 11 merge critique found that the Ledger never reads again while it is on screen (N1), that TalkBack hears nothing when the state changes (F1), that "Try again" after a read error can repeat for ever (F2), and that a read that never ends has no way out (F3). The record-entry-form critique asked to show the advice for a held refresh too (should-fix 2), to name how to end the app (M4), and to split the work in three (lead decision 1). `useLocalToday` follows a date that moves back on return to the foreground (replayed), but no test pins it and every App test mocks the hook; an old build on the emulator once showed January 2027 on 31 December 2026.

## Requirements

### Problem Statement
The Ledger cannot show a new entry without a remount, gives a person who uses TalkBack no news, and leaves a failing or stalled read without a way out.

### Target Users
A person who records personal spending in VND on an Android phone, in Vietnamese or English, with or without TalkBack.

### User Stories
1. As a person, I want the Ledger to show a new total without blanking the month, so that I trust what I see.
2. As a person who uses TalkBack, I want to hear when the Ledger's state or total changes, so that I know what happened.
3. As a person, I want to be told what to do when the month cannot be read or takes too long, so that I am never stuck.

### Success Criteria
- [ ] A change of `refresh` reads both again and keeps the old snapshot of the same month until the new one, never the reading message; an older read that settles last is dropped (One month snapshot).
- [ ] A read error, and any read held for 15 s, including a held refresh, show the advice to swipe the app away from recent apps (One month snapshot).
- [ ] The state messages and the total sit in polite live regions (Ledger announces changes).
- [ ] The category picker offers the six expense categories in a radio group (Category picker).
- [ ] `LabelledInput` refuses `maxLength` and the font-scale props (Labelled input refuses limits).
- [ ] The hook and the whole App on the real hook follow a date that moves back over a month end (Today moves back on return to the foreground).

### Constraints
- Settled by the owner: VND only, device-only storage without backup (`docs/context.md:19`).
- Lead defaults, not owner decisions:
  1. The record-entry-form proposal is split in three changes, in this order: ledger-refresh-and-kit, record-entry-form, record-entry-date.
  2. The Ledger stays mounted under Add (used by record-entry-form; this change gives it `refresh`).
  3. The advice comes after 15 s and names the action of the record-entry-form critique, M4.
  4. Every text is listed in both languages in the proposal that brings it; the Vietnamese copy is a draft for the owner.
  5. A new whole-App test may have a 20 s limit from the start; no existing test's limit is raised.
- The PR 11 merge critique's lead defaults of that change get rows in `docs/context.md` here (F6): day headers with day sums, the on-navy focus outline #8993EB, and the order of read problems.
- Base: `53e086e` (PR 11, waiting for the owner). Main receives PR 11 as one squash commit; this branch merges main then.
- No existing test file is changed.

### Open Questions
1. **The advice's words are proven on Android in record-entry-form.** The critique (M4) asks for a device step: record `pidof`, swipe the app away, open it, record `pidof` again. That step needs a build and a session, which record-entry-form has anyway. Recommendation: ship the words here, prove them there, and if the process survives the swipe, record-entry-form changes this copy to name "Force stop" in Settings. This change then has no device criterion: everything it adds is decided in Jest, except that one claim.
2. The Vietnamese copy is a draft for the owner (`docs/context.md:46`).

## Copy

Every text this change adds or changes, both languages. The launcher name is Sổ Kỳ in Vietnamese and Tallybook in English (android-app "Launcher name follows device language").

| Key | Vietnamese | English |
|---|---|---|
| `readError` (changed) | Không đọc được tháng này. Nếu vẫn lỗi, hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại. | This month could not be read. If this continues, swipe Tallybook away from recent apps, then open it again. |
| `stalled` (new, below the reading message or above a kept snapshot) | Việc đọc vẫn chưa xong. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại. | Reading has not finished. Swipe Tallybook away from recent apps, then open it again. |

The category picker uses the existing names of `entryCopy` (Ăn uống, Mua sắm, Di chuyển, Sinh hoạt, Giải trí, Khác / Food, Shopping, Transport, Household, Entertainment, Other) and adds:

| Key | Vietnamese | English |
|---|---|---|
| `categoryGroup` (the radio group's name) | Danh mục | Category |

## Scope

### In Scope
- `src/features/ledger/useLedgerMonth.ts`: a `refresh` argument; a newest-read counter; a 15 s stall flag for the first read and for a held refresh.
- `src/features/ledger/LedgerScreen.tsx`: a `refresh` prop (default 0, so PR 11's callers and tests are unchanged); live regions; the stall line.
- `src/shared/i18n/ledgerCopy.ts`: `readError` and `stalled`; `entryCopy.ts`: `categoryGroup`.
- `src/shared/ui/LabelledInput.tsx`: omit `allowFontScaling`, `maxFontSizeMultiplier` and `maxLength`.
- `src/shared/ui/CategoryPicker.tsx`.
- New tests: `useLedgerMonth.refresh.test.tsx`, `LedgerScreen.live.test.tsx`, `LedgerScreen.advice.test.tsx`, `CategoryPicker.test.tsx`, `LabelledInput.limits.test.tsx`, `useLocalToday.back.test.tsx`, `src/app/App.today.test.tsx` (20 s limit).
- `docs/context.md` rows (the five lead defaults above and the PR 11 rows of F6); `docs/setup.md` (the Ledger state messages are draft copy too, F6); `.dev/specs/ledger-screen/spec.md` through this delta (the category mapping sentence, F6); `.dev/project.md`.

### Out of Scope
- The form, the draft store, the tab bar, the shell and every save: record-entry-form.
- The date dialog, the field button, past months and month navigation: record-entry-date.
- F4 (raising the 5 s limit of `LedgerScreen.month.test.tsx:46`): no existing limit is raised (lead default 5).
- F5 (overflow wording, stored-value IDs): before edit and delete.

## Departures from the approved prototype

| Departure | Why |
|---|---|
| A category picker of radio options in place of a select (`prototype/lam-dem.html:172`) | Accessible names and 48 dp targets without a native picker; lead default of record-entry-form |
| A stall line under the reading message | No prototype state for a read that does not end |

## Affected Areas

| Area | Impact |
|------|--------|
| `src/features/ledger/useLedgerMonth.ts`, `LedgerScreen.tsx` | Refresh, live regions, stall line |
| `src/shared/i18n/ledgerCopy.ts`, `entryCopy.ts` | Copy above |
| `src/shared/ui/LabelledInput.tsx`, new `CategoryPicker.tsx` | Kit |
| New test files listed in Scope | Tests |
| `docs/context.md`, `docs/setup.md`, `.dev/project.md` | Decisions and state |

### Tests this change replaces or extends

| Existing item | Change | Why |
|---|---|---|
| Every test file of PR 11 | Unchanged | `refresh` defaults to 0. `useLedgerMonth.test.tsx` and `ledgerCopy.test.ts` find `readError` through `ledgerCopy`, not by its words (read at `53e086e`), and the critique of record-entry-form ran the Ledger and copy tests with a new `readError` text: they pass |

## Dependencies
- record-entry-ledger (PR 11) at `53e086e`. No new package.

### Owner-review paths and orpus risks
- Owner-review path: `docs/context.md`.
- No criterion pins a file that exists on main.

## Risks

| Risk | Mitigation |
|------|------------|
| A refresh blanks the month | The refresh does not enter the read key; a test holds the reads and checks that the reading message never shows |
| An older refresh overwrites a newer one | A newest-read counter drops it |
| The swipe-away advice does not end the process | Proven on the device in record-entry-form (M4); the copy changes there if it fails |
| A held refresh shows an old total with no hint | The stall line after 15 s also shows above a kept snapshot |
| A whole-App test times out under load | New whole-App tests have a 20 s limit |

## Decision Rationale (WHY)

### Why split in three?
**Context:** the record-entry-form proposal held about 37 criteria, a native dependency and two device sessions' worth of steps; its critique found the hardest money problem in past-month entries (M2).
**Decision:** lead default 1: this change first, because it writes no money and the form needs it.
**Alternatives:** one change; or moving out only the announcements, which removes half a criterion.
**Trade-offs:** three reviews and three merges.

### Why keep the old snapshot during a refresh?
**Context:** all jobs share one queue; a save may hold it. Blanking the month on each save would show "Reading this month…" after every entry.
**Decision:** `refresh` starts the reads without changing the read key; the old snapshot of the same month stays; after 15 s the stall line shows above it.
**Alternatives:** put `refresh` in the key (blank month each time), or unmount and remount the Ledger (loses the scroll position).
**Trade-offs:** for up to 15 s the person may see the old total; the record-entry-form shell shows "Đã lưu." / "Saved." meanwhile.
