import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import { createDatabaseOpener } from './openDatabase';
import { MIGRATION_1_BEFORE_DATE_CHECK } from './testing/migration1BeforeDateCheck';
import { openNodeDriver } from './testing/nodeDriver';
import { makeTempDir, type TempDir } from './testing/tempDir';

let tmp: TempDir;

beforeEach(() => {
  tmp = makeTempDir();
});

afterEach(() => {
  tmp.remove();
});

function oldFile(name: string): string {
  const file = tmp.file(name);
  const db = new DatabaseSync(file);
  try {
    for (const statement of MIGRATION_1_BEFORE_DATE_CHECK) db.exec(statement);
    db.exec(
      "INSERT INTO entry VALUES ('entry-old', 1, 'expense', 45000, 'VND', 'food', '19/05/2027', 'Cà phê', 0, 1)",
    );
  } finally {
    db.close();
  }
  return file;
}

it('a version 1 file made before the date check is refused at open and left unchanged', async () => {
  const file = oldFile('old-schema.db');
  const before = readFileSync(file);
  const opener = createDatabaseOpener(() => openNodeDriver(file));

  const state = await opener.settled();

  expect(state.status).toBe('failed');
  expect(state.status === 'failed' && String((state.error as Error).message)).toBe('version 1 made before the date check');
  await expect(opener.read((d) => d.all('SELECT id FROM entry'))).rejects.toThrow();
  const write = await opener.write((d) => d.run("UPDATE entry SET localDate = '2027-05-19'"));
  expect(write.status).toBe('not-committed');
  await opener.close();
  expect(readFileSync(file).equals(before)).toBe(true);

  const fresh = tmp.file('new-schema.db');
  const newOpener = createDatabaseOpener(() => openNodeDriver(fresh));
  expect(await newOpener.settled()).toEqual({ status: 'ready' });
  await newOpener.close();
});
