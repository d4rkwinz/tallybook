import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

import { sourceFiles, storageImports } from './storageImports';

const root = join(tmpdir(), 'tallybook-fixture');
const src = join(root, 'src');
const dataDirectory = join(src, 'data');

function found(file: string, source: string, staticOnly = false): string[] {
  return storageImports(file, source, { dataDirectory, staticOnly }).map(
    (finding) => `${relative(root, finding.file)} imports ${finding.specifier}`,
  );
}

describe('storageImports', () => {
  it('finds every import form of src/data and of a database package outside src/data, and only static ones in static mode', () => {
    const forms: readonly [area: string, source: string, specifier: string][] = [
      ['app', "import { open } from '../data/db';", '../data/db'],
      ['features', "import '../data';", '../data'],
      ['platform', "export * from '../data/x';", '../data/x'],
      ['shared', "import type { Entry } from '../data/types';", '../data/types'],
      ['app', "const db = await import('expo-sqlite');", 'expo-sqlite'],
      ['features', "const db = require('expo-sqlite');", 'expo-sqlite'],
      ['platform', "import { openDatabaseSync } from 'expo-sqlite/next';", 'expo-sqlite/next'],
      ['shared', "import { DatabaseSync } from 'node:sqlite';", 'node:sqlite'],
      ['app', "import Realm from 'realm';", 'realm'],
      ['app', "import { Database } from '@nozbe/watermelondb';", '@nozbe/watermelondb'],
      ['app', "import { MMKV } from 'react-native-mmkv';", 'react-native-mmkv'],
      ['app', 'import { open } from "../data/db";', '../data/db'],
    ];
    for (const [area, source, specifier] of forms) {
      const file = join(src, area, 'zz.ts');
      expect(found(file, source)).toEqual([`src/${area}/zz.ts imports ${specifier}`]);
    }

    const ledger = join(src, 'features', 'ledger', 'zz.tsx');
    expect(found(ledger, "import { entries } from '../../data/x';")).toEqual([
      'src/features/ledger/zz.tsx imports ../../data/x',
    ]);
    expect(found(ledger, "import {\n  openDatabaseAsync,\n  type SQLiteDatabase,\n} from 'expo-sqlite';\n")).toEqual([
      'src/features/ledger/zz.tsx imports expo-sqlite',
    ]);

    const platform = join(src, 'platform', 'zz.ts');
    const allowed = [
      "import { view } from '../features/data-view';",
      "import { localToday } from '../platform/clock';",
      "import { AppState } from 'react-native';",
      "import { getCalendars } from 'expo-localization';",
      "import { digest } from 'expo-crypto';",
      '// expo-sqlite caches handles',
      "/* import { open } from 'expo-sqlite'; */",
      "const name = 'expo-sqlite';",
      "const note = `require('../data/x')`;",
    ].join('\n');
    expect(found(platform, allowed)).toEqual([]);

    expect(found(join(dataDirectory, 'zz.ts'), "import { openDatabaseSync } from 'expo-sqlite';\nimport { x } from './y';")).toEqual(
      [],
    );
    expect(found(join(dataDirectory, 'testing', 'zz.ts'), "import { open } from '../db';")).toEqual([]);

    const index = join(root, 'index.ts');
    const gate = [
      "import { registerRootComponent } from 'expo';",
      "import App from './src/app/App';",
      "if (__DEV__ && process.env.EXPO_PUBLIC_STORAGE_SUITE === '1') {",
      "  require('./src/data/testing/deviceSuiteEntry');",
      '}',
      "const later = () => import('expo-sqlite');",
      'registerRootComponent(App);',
    ].join('\n');
    expect(found(index, gate, true)).toEqual([]);
    expect(found(index, `${gate}\nimport './src/data/zz';\nexport { open } from 'expo-sqlite';`, true)).toEqual([
      'index.ts imports ./src/data/zz',
      'index.ts imports expo-sqlite',
    ]);

    const scratch = mkdtempSync(join(tmpdir(), 'storage-imports-'));
    try {
      mkdirSync(join(scratch, 'nested'));
      for (const name of ['a.ts', 'b.tsx', 'c.js', 'd.jsx', 'e.mjs', 'nested/f.cjs', 'g.test.ts', 'h.test.js', 'i.json', 'j.md']) {
        writeFileSync(join(scratch, name), '');
      }
      expect(sourceFiles(scratch).map((file) => relative(scratch, file)).sort()).toEqual(
        ['a.ts', 'b.tsx', 'c.js', 'd.jsx', 'e.mjs', join('nested', 'f.cjs')].sort(),
      );
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  });
});
