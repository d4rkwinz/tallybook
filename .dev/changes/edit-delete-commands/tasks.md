# Tasks: edit-delete-commands

## Progress: [0/8]

- [ ] 1 `src/data/commandDigest.ts`: `updateEntryDigestText`, `deleteEntryDigestText` · Test: new `src/data/commandDigest.edit.test.ts`
- [ ] 2 `src/data/entryRepository.ts` `updateEntry` (design.md steps 1 to 8) · Test: `SHARED_CASES` in `src/data/testing/storageSuite.ts` (`update-move-month`, `update-stale-gone`, `update-future-rule`, `update-overflow-self`, `update-validation`)
- [ ] 3 `deleteEntry` · Test: `SHARED_CASES` (`delete-once`)
- [ ] 4 `resolveCommand`, `resolveOperation(operationId, command?)`, the type `CommandResolve` with `sameCommand` required · Test: `SHARED_CASES` (`resolve-digest`)
- [ ] 5 Faults and the silent write · Test: new `src/data/entryRepository.editFaults.node.test.ts`
- [ ] 6 Kills: a command mode in `src/data/testing/killChild.fixture.ts` · Test: new `src/data/kill.edit.node.test.ts`
- [ ] 7 Money mutants 1 to 6 in a scratch copy · Check: `money-mutants`
- [ ] 8 `DATA_MODEL.md`, `docs/context.md`, `README.md`, `.dev/project.md` · Check: `docs-commands`
