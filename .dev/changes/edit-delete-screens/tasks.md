# Tasks: edit-delete-screens

## Progress: [0/11]

- [ ] 1 `src/features/entry/ports.ts`, `draftPhases.ts`: design.md section 3 · Test: new `src/features/entry/draftPhases.edit.test.ts`
- [ ] 2 `draftStore.ts`: `openEntry`, `remove`, `editRepository`, resolve with the command · Test: new `src/features/entry/draftStore.edit.test.ts`
- [ ] 3 `src/shared/i18n/entryEditCopy.ts` · Test: new `src/shared/i18n/entryEditCopy.test.ts`
- [ ] 4 `EntryForm.tsx` edit mode, `fieldDate`/`advice`, new `DeleteConfirm.tsx` · Test: new `src/features/entry/EntryForm.edit.test.tsx`
- [ ] 5 `LedgerScreen.tsx` `onRowPress`, `revision` on `LedgerEntry`, `fakePort.tsx` · Test: new `src/features/ledger/LedgerScreen.rowPress.test.tsx`
- [ ] 6 `src/app`: `entryEditDraft.ts`, `AppShell.tsx` (edit pane, two drafts, banners, notices, focus, reads on unknown, stale and gone), `navigation.ts`, `ledgerStorage.ts` · Test: new `src/app/App.edit.test.tsx`, `App.editResults.test.tsx`, `App.twoDrafts.test.tsx`, `App.editDate.test.tsx`
- [ ] 7 Zones · Test: new `src/app/App.editZone.test.tsx`, run in three TZ processes by `zone-keeps-date`
- [ ] 8 Ways out · Test: new `src/app/App.waysOut.test.tsx`
- [ ] 9 Money mutants 7 to 10 in a scratch copy · Check: `money-mutants`
- [ ] 10 `docs/context.md` (the owner's answers when given; the coordinating agent's decisions of 2026-12-31 on questions 2, 4, 6, 7, 8, 10 and its condition on ways out, each as its decision; lead defaults D1 to D5), `docs/setup.md` (device steps), `README.md`, `.dev/project.md` · Check: `docs-screens`
- [ ] 11 One build and one emulator session · Check: `device-edit-delete`
