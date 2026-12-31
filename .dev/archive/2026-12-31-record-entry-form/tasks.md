# Tasks: record-entry-form

## Progress: [12/13]

## 1. Store and phases

- [x] 1.1 `src/features/entry/ports.ts` (`EntryPort`); `src/app/ledgerStorage.ts` typed as `LedgerPort & EntryPort` · Test: `src/app/storageBoundary.test.ts` (unchanged, must pass)
- [x] 1.2 `src/features/entry/draftPhases.ts`: the table of `design.md` with the M1, M5 and M6 rows, the `notSaved` rows after leaving, the resolve that finds another command's entry (answer a), leave and Discard in `idError` (answer b) and the exhaustive message map · Test: `src/features/entry/draftPhases.test.ts` (`phase-table`, `phase-table-complete`)
- [x] 1.3 `src/features/entry/draftStore.ts`: ID at open and on renewal, guard, `getState()` and `readToday()` at the press, stored command, outcome slot, counts, 2 s and 15 s timers for a save, a resolve and a `retry()` of `reopening`; `src/app/entryDraft.ts` with the `globalThis` instance only and an entry for results · Test: `src/features/entry/draftStore.test.ts` (`store-effects`), `src/app/App.idSource.test.tsx` (`id-at-open`)

## 2. Shell

- [x] 2.1 `src/app/navigation.ts`, `AppShell.tsx`: tablist, Add tab name, safe area, hidden with the keyboard, the Ledger mounted and hidden, `BackHandler`, discard dialog, banners with "Mở lại", "Đã lưu." and when it is cleared (Add, another save's banner, a month change; no timer), "Về tháng hiện tại", outcome taken on mount and change, `refresh` · Test: `src/app/AppShell.test.tsx`, `src/app/AppShell.banners.test.tsx`

## 3. Form

- [x] 3.1 `EntryForm`: header, fields, date as text, parsed amount, inline errors, focus by ref, opener state with one "Try again", keyboard-avoiding scroll view; copy in `src/shared/i18n/entryFormCopy.ts`, with the second sentence of the earlier-version notice from `design.md` · Test: `src/features/entry/EntryForm.validation.test.tsx`, `src/shared/i18n/entryFormCopy.test.ts`
- [x] 3.2 Guard and opener state at the press · Test: `src/features/entry/EntryForm.save.test.tsx`
- [x] 3.3 Results on a fake port: refusals, retryable and its repeat, never settles, the resolve compare field by field, a resolve that never settles and timers cleared on settle · Test: `src/features/entry/EntryForm.results.test.tsx`

## 4. Whole App on a real opener (20 s limit each)

- [x] 4.1 After unknown with its M5 cases · Test: `src/app/App.unknown.test.tsx`
- [x] 4.2 Committed rows, reused, the four unknown cases, a repeated ID that resolves to another command's entry · Test: `src/app/App.results.test.tsx`
- [x] 4.3 Retry with a failed opener: held, held past 2 s and 15 s, failing again, failing again after leaving (M1, review change 2) · Test: `src/app/App.reopen.test.tsx`
- [x] 4.4 Leaving, late results (a late `unknown` reopens a locked form whose Try again only resolves), discard; remount with the result released after and between mounts (M3); the date of an open form and a retry past midnight; save and restart · Test: `src/app/App.leave.test.tsx`, `src/app/App.remount.test.tsx`, `src/app/App.today.form.test.tsx`, `src/app/App.save.test.tsx`

## 5. Docs and device

- [x] 5.1 `docs/context.md` rows (the fourteen lead defaults and the lead answers a and b), `docs/setup.md` (device steps of the three device criteria, with the measurement notes of `design.md`, draft copy), `README.md`, `.dev/project.md`, prototype digest · Check: criterion `docs-digest`
- [ ] 5.2 Device session by the tester: `device-save-release`, `device-kill-recreate-swipe`, `device-clock-last` (clock steps last)

---

## Notes

- Needs `KindToggle` `disabled` from ledger-refresh-and-kit for the locked form (`design.md`, Rev 2).
- New whole-App tests: `App.idSource.test.tsx`; `App.leave.test.tsx` also holds `discard-in-flight`. Device steps follow `design.md`, Measurement; the AVD's `config.ini` is backed up before a change and restored at the end.

- Needs ledger-refresh-and-kit merged; PR 11 lands on main as one squash commit first.
- Node 24.24.0; Jest with one worker. No existing test's limit is raised.
- No existing test file changes: a stand-in shell ran every existing suite unchanged (`design.md`, "Existing tests with the shell"); criterion `existing-tests-unchanged`. If the real shell makes one fail, stop and propose a new rev that names the test and the reason; do not edit the test.
- If the swipe step finds that the process survives, change the advice in this change and in ledger-refresh-and-kit's copy to name "Force stop".

Verified: on 0402415 (after the merge of main with PR 13 squashed) with Node 24.24.0: `npm ci`; `npm run typecheck` exit 0; `npm test -- --maxWorkers=1` 103 suites, 328 tests passed, the three zone runs passed; `dev-spec validate record-entry-form` 1 spec passed; the command criteria `existing-tests-unchanged` and `test-integrity` (with /bin/sh) and the 28 test criteria by name pass; the prototype digest equals README.md. Task 5.2 stays open: the tester's device session runs on the PR head. The emulator rehearsals ran on earlier heads and are no test of this PR.
