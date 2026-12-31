import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { sourceFiles, storageImports } from '../testing/storageImports';

// Outside src/data, storage is reached in one place only: the composition
// root's ledgerStorage.ts imports ../data/ledgerDatabase. The development gate
// of index.ts is guarded by src/testing/indexStorageImports.test.ts. Every
// import form is read from the syntax tree by the scanner of src/testing.
const repositoryRoot = join(__dirname, '..', '..');
const src = join(repositoryRoot, 'src');
const dataDirectory = join(src, 'data');
const indexFile = join(repositoryRoot, 'index.ts');
const ALLOWED = ['src/app/ledgerStorage.ts imports ../data/ledgerDatabase'];
const INDEX_ALLOWED = ['index.ts imports ./src/data/testing/deviceSuiteEntry'];

type Sources = Map<string, string>;

function repositorySources(): Sources {
  const files = [...sourceFiles(src), indexFile];
  return new Map(files.map((file) => [file, readFileSync(file, 'utf8')]));
}

function findings(sources: Sources): string[] {
  return [...sources].flatMap(([file, source]) =>
    storageImports(file, source, { dataDirectory }).map(
      (finding) => `${relative(repositoryRoot, finding.file)} imports ${finding.specifier}`,
    ),
  );
}

function boundaryHolds(sources: Sources): boolean {
  const all = findings(sources);
  const outsideIndex = all.filter((line) => !line.startsWith('index.ts '));
  const index = all.filter((line) => line.startsWith('index.ts '));
  return (
    JSON.stringify(outsideIndex) === JSON.stringify(ALLOWED) &&
    JSON.stringify(index) === JSON.stringify(INDEX_ALLOWED)
  );
}

function planted(sources: Sources, path: string, line: string): Sources {
  const file = join(repositoryRoot, path);
  const copy = new Map(sources);
  copy.set(file, `${copy.get(file) ?? ''}\n${line}\n`);
  return copy;
}

const sources = repositorySources();

it('only src/app/ledgerStorage.ts imports storage outside src/data', () => {
  expect(sources.has(join(src, 'app', 'App.tsx'))).toBe(true);
  expect(sources.has(join(src, 'app', 'ledgerStorage.ts'))).toBe(true);
  expect(sources.has(join(src, 'features', 'ledger', 'LedgerScreen.tsx'))).toBe(true);
  expect(findings(sources)).toEqual([...ALLOWED, ...INDEX_ALLOWED]);
  expect(boundaryHolds(sources)).toBe(true);

  const failing: readonly [path: string, line: string][] = [
    ['src/features/ledger/planted.ts', "import type { X } from '../../data/openDatabase';"],
    ['src/app/App.tsx', "export * from 'expo-sqlite';"],
    ['src/app/App.tsx', "const sqlite = require('expo-sqlite');"],
    ['src/app/ledgerStorage.ts', "const repository = await import('../data/entryRepository');"],
    ['src/app/ledgerStorage.ts', "import '../data/openDatabase';"],
    ['src/app/planted.ts', "import { ledgerDatabase } from '../data/ledgerDatabase';"],
    ['src/app/App.tsx', "import { openDatabaseAsync } from 'expo-sqlite';"],
    ['src/app/ledgerStorage.ts', "import { createEntryRepository } from '../data/entryRepository';"],
    ['src/features/ledger/LedgerScreen.tsx', "import { ledgerDatabase } from '../../data/ledgerDatabase';"],
  ];
  for (const [path, line] of failing) {
    expect({ path, line, holds: boundaryHolds(planted(sources, path, line)) }).toEqual({ path, line, holds: false });
  }

  const passing: readonly [path: string, line: string][] = [
    ['src/app/App.tsx', '// expo-sqlite is opened in src/data only'],
    ['src/app/App.tsx', "/* import { openDatabaseAsync } from 'expo-sqlite'; */"],
    ['src/app/App.tsx', "export const storageName = 'expo-sqlite';"],
    ['src/features/ledger/LedgerScreen.tsx', "export const note = `require('../../data/ledgerDatabase')`;"],
  ];
  for (const [path, line] of passing) {
    expect({ path, line, holds: boundaryHolds(planted(sources, path, line)) }).toEqual({ path, line, holds: true });
  }
});
