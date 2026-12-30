# Tasks: ledger-refresh-and-kit

## Progress: [0/7]

## 1. Ledger

- [ ] 1.1 `useLedgerMonth(port, month, refresh = 0)`: a change of `refresh` starts both reads in one tick without changing the read key; what the month shows (snapshot or problem) stays until the new reads settle, and their outcome then replaces it, a problem included (no old total, no old row); a newest-read counter drops an older result · Test: `src/features/ledger/useLedgerMonth.refresh.test.tsx`
- [ ] 1.2 A 15 s stall flag for the current read (first or refresh), cleared when it settles or is dropped; a refresh that replaces a held one starts its own 15 s; `LedgerScreen` shows the stall line below the reading message or above what a refresh keeps; `readError` and `stalled` copy in `ledgerCopy.ts` · Test: `src/features/ledger/LedgerScreen.advice.test.tsx`
- [ ] 1.3 Polite live regions on every state message and the total; the stall line has its own region below the reading message and above a kept snapshot · Test: `src/features/ledger/LedgerScreen.live.test.tsx`

## 2. Kit

- [ ] 2.1 `LabelledInput` omits `allowFontScaling`, `maxFontSizeMultiplier` and `maxLength` · Test: `src/shared/ui/LabelledInput.limits.test.tsx` (`@ts-expect-error`, checked by `npm run typecheck`)
- [ ] 2.2 `CategoryPicker` with `categoryGroup` copy in `entryCopy.ts` · Test: `src/shared/ui/CategoryPicker.test.tsx`

## 3. Today

- [ ] 3.1 A hook test with a date moved back, and a whole-App test on the real hook with a 20 s limit (replaced: expo-localization, the database opener, the safe-area mock, the fake system clock and the AppState spy; nothing else) · Test: `src/platform/useLocalToday.back.test.tsx`, `src/app/App.today.test.tsx`

## 4. Docs

- [ ] 4.1 `docs/context.md` rows (the five lead defaults of the proposal and the PR 11 rows of F6); `docs/setup.md` (Ledger state messages are draft copy); `.dev/project.md`; the swipe-away words and the TalkBack announcements recorded as not proven on a device in this change (the `pidof` step and the TalkBack check belong to record-entry-form); prototype digest · Check: criterion `docs`

---

## Notes

- Node 24.24.0; Jest with one worker (`npx jest -w 1`).
- No existing test file is edited. `refresh` defaults to 0, so PR 11's callers and tests stay as they are.
- `existing-tests-unchanged` compares each test file of 53e086e on the head with its content at 53e086e or on `origin/main`, so it holds before and after PR 11 is squashed into main; 53e086e stays an ancestor of this branch.
- The stall timer is checked by its effect, not by `jest.getTimerCount()` equal to 0: React and the test library keep timers of their own.
- The swipe-away words are proven on the device in record-entry-form (its `pidof` step).
