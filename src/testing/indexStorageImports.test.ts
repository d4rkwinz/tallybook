import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { storageImports } from './storageImports';

// index.ts may reach storage in one way only: the dev-only gate that requires
// the device storage suite. Every form is read here, not only static imports,
// so an unconditional require or import() of the ledger database fails.
const repositoryRoot = join(__dirname, '..', '..');
const indexFile = join(repositoryRoot, 'index.ts');
const dataDirectory = join(repositoryRoot, 'src', 'data');
const ALLOWED = ['./src/data/testing/deviceSuiteEntry'];

function indexStorageImports(source: string): string[] {
  return storageImports(indexFile, source, { dataDirectory }).map(({ specifier }) => specifier);
}

const indexSource = readFileSync(indexFile, 'utf8');

it('index.ts reaches storage only through the device suite gate', () => {
  expect(indexStorageImports(indexSource)).toEqual(ALLOWED);
});

it.each([
  ['an unconditional require', "require('./src/data/ledgerDatabase').ledgerDatabase();"],
  ['an import-equals require', "import D = require('./src/data/ledgerDatabase');"],
  ['a dynamic import', "void import('./src/data/ledgerDatabase');"],
  ['a static import', "import { ledgerDatabase } from './src/data/ledgerDatabase';"],
  ['a database package', "const sqlite = require('expo-sqlite');"],
  ['a second require of the suite', "require('./src/data/testing/deviceSuiteEntry');"],
])('index.ts fails the rule with %s added', (_form, line) => {
  expect(indexStorageImports(`${indexSource}\n${line}\n`)).not.toEqual(ALLOWED);
});
