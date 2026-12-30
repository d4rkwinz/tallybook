import { DatabaseSync } from 'node:sqlite';

import { migrate } from './migrations';
import { openNodeDriver } from './testing/nodeDriver';
import { makeTempDir, type TempDir } from './testing/tempDir';

let tmp: TempDir;

beforeEach(() => {
  tmp = makeTempDir();
});

afterEach(() => {
  tmp.remove();
});

type Row = { kind: string; amount: string; categoryCode: string; localDate: string };

const VALID: Row = { kind: "'expense'", amount: '1000', categoryCode: "'food'", localDate: "'2027-05-19'" };

async function migratedFile(): Promise<string> {
  const file = tmp.file('date-check.db');
  const driver = await openNodeDriver(file);
  const migrated = await migrate(driver);
  await driver.close();
  expect(migrated.status).toBe('committed');
  return file;
}

function inserter(db: DatabaseSync) {
  let seq = 0;
  return (change: Partial<Row>): string | null => {
    seq += 1;
    const row = { ...VALID, ...change };
    try {
      db.exec(
        `INSERT INTO entry VALUES ('entry-${seq}', ${seq}, ${row.kind}, ${row.amount}, 'VND', ${row.categoryCode}, ${row.localDate}, '', 0, 1)`,
      );
      return null;
    } catch (error) {
      return String((error as Error).message);
    }
  };
}

const quoted = (text: string) => `'${text.replace(/'/g, "''")}'`;

it('migration 1 stores only a real calendar date in YYYY-MM-DD from year 0001', async () => {
  const db = new DatabaseSync(await migratedFile());
  try {
    const insert = inserter(db);
    const refusedDates = [
      '2027-05-32',
      '2027-02-29',
      '2027-05-00',
      '2027-13-01',
      '2027-5-19',
      '19/05/2027',
      ' 2027-05-19',
      '2027-05-19T10:00',
      '0000-05-19',
      '',
    ];
    for (const date of refusedDates) {
      expect({ date, error: insert({ localDate: quoted(date) }) }).toEqual({
        date,
        error: expect.stringMatching(/CHECK constraint failed/),
      });
    }
    for (const date of ['2027-05-19', '2028-02-29', '0001-01-01']) {
      expect({ date, error: insert({ localDate: quoted(date) }) }).toEqual({ date, error: null });
    }

    expect(insert({ kind: "'gift'" })).toMatch(/CHECK constraint failed/);
    expect(insert({ amount: '0' })).toMatch(/CHECK constraint failed/);
    expect(insert({ amount: '9007199254740992' })).toMatch(/CHECK constraint failed/);
    expect(insert({ categoryCode: "'unknown-code'" })).toBeNull();

    const stored = db.prepare('SELECT localDate FROM entry ORDER BY seq').all() as { localDate: string }[];
    expect(stored.map((r) => r.localDate)).toEqual(['2027-05-19', '2028-02-29', '0001-01-01', '2027-05-19']);
  } finally {
    db.close();
  }
});
