import { join } from 'node:path';

import { storageImports } from './storageImports';

const root = join(__dirname, '..', '..');
const dataDirectory = join(root, 'src', 'data');

function scan(source: string, extension = 'ts', staticOnly = false): string[] {
  const file = join(root, 'src', 'platform', `probe.${extension}`);
  return storageImports(file, source, { dataDirectory, staticOnly }).map(({ specifier }) => specifier);
}

const ROWS: [label: string, source: string, extension: string, specifier: string][] = [
  ["import{open} from 'expo-sqlite'", "import{open} from 'expo-sqlite';", 'ts', 'expo-sqlite'],
  ["import* as S from 'expo-sqlite'", "import* as S from 'expo-sqlite';", 'ts', 'expo-sqlite'],
  ["export* from 'expo-sqlite'", "export* from 'expo-sqlite';", 'ts', 'expo-sqlite'],
  ["import { 'a' as b } from 'expo-sqlite'", "import { 'a' as b } from 'expo-sqlite';", 'ts', 'expo-sqlite'],
  ['an import after a regular expression that holds /*', "const r = /[/*]/;\nimport { open } from 'expo-sqlite';", 'ts', 'expo-sqlite'],
  ['an import after a regular expression that holds a backtick', "const r = /`/;\nimport { open } from 'expo-sqlite';", 'ts', 'expo-sqlite'],
  ['an import after a regular expression that holds a quote', "const r = /'/;\nimport { open } from 'expo-sqlite';", 'ts', 'expo-sqlite'],
  ["import{open}from'expo-sqlite'", "import{open}from'expo-sqlite';", 'ts', 'expo-sqlite'],
  ["require<any>('expo-sqlite')", "require<any>('expo-sqlite');", 'ts', 'expo-sqlite'],
  ["require('expo-sqlite' as string)", "require('expo-sqlite' as string);", 'ts', 'expo-sqlite'],
  ["import('expo-sqlite', {})", "void import('expo-sqlite', {});", 'ts', 'expo-sqlite'],
  ["require('expo-sqlite',)", "require('expo-sqlite',);", 'ts', 'expo-sqlite'],
  ['a require inside a template substitution', "const t = `${require('expo-sqlite')}`;", 'ts', 'expo-sqlite'],
  ['a require after a backtick in JSX text', "const v = <Text>`</Text>; require('expo-sqlite');", 'tsx', 'expo-sqlite'],
  ['a require after // in JSX text', "const v = <Text>//</Text>; require('expo-sqlite');", 'tsx', 'expo-sqlite'],
  ['require((`expo-sqlite`))', 'require((`expo-sqlite`));', 'ts', 'expo-sqlite'],
  ["typeof import('expo-sqlite')", "type T = typeof import('expo-sqlite');", 'ts', 'expo-sqlite'],
  ["import D = require('../data/x')", "import D = require('../data/x');", 'ts', '../data/x'],
  ["export import D = require('../data/x')", "export import D = require('../data/x');", 'ts', '../data/x'],
  ["(require as any)('expo-sqlite')", "(require as any)('expo-sqlite');", 'ts', 'expo-sqlite'],
  ["(require)('expo-sqlite')", "(require)('expo-sqlite');", 'ts', 'expo-sqlite'],
  ["require!('expo-sqlite')", "require!('expo-sqlite');", 'ts', 'expo-sqlite'],
  ["require.context('../data')", "require.context('../data');", 'ts', '../data'],
  ["require.unstable_importMaybeSync('expo-sqlite')", "require.unstable_importMaybeSync('expo-sqlite');", 'ts', 'expo-sqlite'],
  ["require.resolveWeak('expo-sqlite')", "require.resolveWeak('expo-sqlite');", 'ts', 'expo-sqlite'],
];

describe('finds each literal import form, and in static-only mode only the static ones', () => {
  it('holds the 25 forms of the scenario', () => {
    expect(ROWS).toHaveLength(25);
  });

  it.each(ROWS)('%s', (_label, source, extension, specifier) => {
    expect(scan(source, extension)).toEqual([specifier]);
  });

  it('static-only mode finds import D = require and no call', () => {
    expect(scan("import D = require('../data/x');", 'ts', true)).toEqual(['../data/x']);
    expect(
      scan("require('expo-sqlite');\nrequire.context('../data');\nvoid import('../data/x');", 'ts', true),
    ).toEqual([]);
  });
});

it('finds nothing for the forms Metro does not bundle either', () => {
  expect(scan("const r = require;\nr('expo-sqlite');")).toEqual([]);
  expect(scan("module.require('expo-sqlite');")).toEqual([]);
  expect(scan("// import 'expo-sqlite'\nconst s = \"require('expo-sqlite')\";\nconst r = /require('expo-sqlite')/;")).toEqual([]);
});

it('known limit: misses a constant specifier that is not a plain literal, which Metro bundles', () => {
  expect(scan("require('expo-' + 'sqlite');")).toEqual([]);
  expect(scan("const name = 'expo-sqlite';\nrequire(name);")).toEqual([]);
});
