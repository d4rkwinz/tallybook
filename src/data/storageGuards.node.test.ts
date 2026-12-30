import { createHash, randomUUID } from 'node:crypto';

import { openNodeDriver } from './testing/nodeDriver';
import { GUARD_CASES } from './testing/storageGuardCases';
import { runStorageCase, type SuiteEnvironment } from './testing/storageSuite';
import { makeTempDir, type TempDir } from './testing/tempDir';

let tmp: TempDir;

beforeEach(() => {
  tmp = makeTempDir();
});

afterEach(() => {
  tmp.remove();
});

function nodeEnvironment(): SuiteEnvironment {
  return {
    openDriver: (name) => openNodeDriver(tmp.file(name)),
    hash: async (text) => createHash('sha256').update(text, 'utf8').digest('hex'),
    newId: () => randomUUID(),
  };
}

GUARD_CASES.forEach((guardCase, index) => {
  it(guardCase.name, () => runStorageCase(guardCase, nodeEnvironment(), `guard-${index}`), 60_000);
});
