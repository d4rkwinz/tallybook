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

// The specifier alone does not show that the suite is gated: the require must
// stand inside the block of this exact condition, so a release bundle built
// with the variable set still holds no suite.
const GATE = "if (__DEV__ && process.env.EXPO_PUBLIC_STORAGE_SUITE === '1') {";
const SUITE_REQUIRE = "require('./src/data/testing/deviceSuiteEntry')";

function requireInsideGate(source: string): boolean {
  const start = source.indexOf(GATE);
  const required = source.indexOf(SUITE_REQUIRE);
  if (start === -1 || source.indexOf(GATE, start + 1) !== -1) return false;
  if (required === -1 || source.indexOf(SUITE_REQUIRE, required + 1) !== -1) return false;
  const end = source.indexOf('\n}', start);
  return required > start && end !== -1 && required < end;
}

it('the require of the suite stands inside the development gate', () => {
  expect(requireInsideGate(indexSource)).toBe(true);
  expect(requireInsideGate(indexSource.replace('__DEV__ && ', ''))).toBe(false);
  expect(requireInsideGate(indexSource.replace(" && process.env.EXPO_PUBLIC_STORAGE_SUITE === '1'", ''))).toBe(false);
  const outside = indexSource.replace(`  const { DeviceStorageSuite } = ${SUITE_REQUIRE};\n`, '');
  expect(requireInsideGate(`${outside}\nconst { DeviceStorageSuite } = ${SUITE_REQUIRE};\n`)).toBe(false);
});
