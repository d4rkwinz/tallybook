import { DatabaseSync } from 'node:sqlite';

import { createDatabaseOpener } from './openDatabase';
import { createCachedFactory } from './testing/cachedFactory';
import { createFaultFactory } from './testing/faultDriver';
import { makeTempDir, type TempDir } from './testing/tempDir';

let tmp: TempDir;

beforeEach(() => {
  tmp = makeTempDir();
});

afterEach(() => {
  tmp.remove();
});

const SILENT_STATEMENTS = [
  'BEGIN IMMEDIATE',
  'CREATE TABLE mutation',
  'CREATE INDEX entry_month_order',
  'PRAGMA user_version = 1',
] as const;

function schemaOnDisk(file: string): { version: number; tables: string[]; indexes: string[] } {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const version = Number((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version);
    const names = (type: string) =>
      (
        db
          .prepare("SELECT name FROM sqlite_master WHERE type = ? AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' ORDER BY name")
          .all(type) as { name: string }[]
      ).map((r) => r.name);
    return { version, tables: names('table'), indexes: names('index') };
  } finally {
    db.close();
  }
}

it('a statement of migration 1 that silently does nothing leaves version 0 and the retry migrates', async () => {
  for (const statement of SILENT_STATEMENTS) {
    const file = tmp.file(`${statement.replace(/\W+/g, '-')}.db`);
    const cached = createCachedFactory();
    const factory = createFaultFactory(() => cached.open(file));
    factory.onOpen((driver, index) => {
      if (index === 0) driver.failOn(statement, 'noop', 1);
    });
    const opener = createDatabaseOpener(factory.open);

    const first = await opener.settled();

    expect({ statement, state: first.status }).toEqual({ statement, state: 'failed' });
    expect({ statement, fired: factory.drivers[0]?.fired.length }).toEqual({ statement, fired: 1 });
    expect({ statement, closed: factory.drivers[0]?.closed }).toEqual({ statement, closed: true });
    expect({ statement, schema: schemaOnDisk(file) }).toEqual({
      statement,
      schema: { version: 0, tables: [], indexes: [] },
    });

    await opener.retry();

    expect({ statement, state: opener.getState().status }).toEqual({ statement, state: 'ready' });
    await opener.close();
    expect({ statement, schema: schemaOnDisk(file) }).toEqual({
      statement,
      schema: { version: 1, tables: ['entry', 'mutation'], indexes: ['entry_month_order'] },
    });
  }
});
