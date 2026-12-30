import { openDatabaseAsync } from 'expo-sqlite';

import { openExpoDriver } from './expoDriver';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

const openMock = openDatabaseAsync as jest.MockedFunction<typeof openDatabaseAsync>;

function fakeDatabase() {
  return {
    execAsync: jest.fn(async () => undefined),
    runAsync: jest.fn(async () => ({ changes: 1, lastInsertRowId: 7 })),
    getFirstAsync: jest.fn(async (): Promise<unknown> => ({ n: 1 })),
    getAllAsync: jest.fn(async () => [{ n: 1 }, { n: 2 }]),
    isInTransactionAsync: jest.fn(async () => false),
    closeAsync: jest.fn(async () => undefined),
  };
}

it('maps the driver to the expo-sqlite async calls of one connection and closes it once', async () => {
  const db = fakeDatabase();
  openMock.mockResolvedValueOnce(db as never);

  const driver = await openExpoDriver('storage-suite-a.db');
  expect(openMock).toHaveBeenCalledTimes(1);
  expect(openMock.mock.calls[0]).toEqual(['storage-suite-a.db']);

  await driver.exec('PRAGMA foreign_keys = ON');
  expect(db.execAsync).toHaveBeenCalledWith('PRAGMA foreign_keys = ON');

  const params = ['e-1', 45000] as const;
  expect(await driver.run('INSERT INTO t VALUES (?, ?)', params)).toEqual({ changes: 1, lastInsertRowId: 7 });
  expect(db.runAsync).toHaveBeenCalledWith('INSERT INTO t VALUES (?, ?)', ['e-1', 45000]);
  expect(db.runAsync.mock.calls[0]).not.toContain(params);

  expect(await driver.get('SELECT 1 AS n')).toEqual({ n: 1 });
  expect(db.getFirstAsync).toHaveBeenCalledWith('SELECT 1 AS n', []);
  db.getFirstAsync.mockResolvedValueOnce(null);
  expect(await driver.get('SELECT n FROM t WHERE 0')).toBeNull();

  expect(await driver.all('SELECT n FROM t', [1])).toEqual([{ n: 1 }, { n: 2 }]);
  expect(db.getAllAsync).toHaveBeenCalledWith('SELECT n FROM t', [1]);

  expect(await driver.inTransaction()).toBe(false);
  expect(db.isInTransactionAsync).toHaveBeenCalledTimes(1);

  // An error from the engine reaches the caller as it is.
  const engineError = new Error('database is locked');
  db.execAsync.mockRejectedValueOnce(engineError);
  await expect(driver.exec('BEGIN IMMEDIATE')).rejects.toBe(engineError);

  // Close reaches the native handle once; later calls never reach it.
  await driver.close();
  await driver.close();
  expect(db.closeAsync).toHaveBeenCalledTimes(1);
  await expect(driver.get('SELECT 1')).rejects.toThrow(/closed/);
  await expect(driver.inTransaction()).rejects.toThrow(/closed/);
  expect(db.getFirstAsync).toHaveBeenCalledTimes(2);
  expect(db.isInTransactionAsync).toHaveBeenCalledTimes(1);
});
