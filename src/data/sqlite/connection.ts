import type { OpenDriver, SqlDriver } from './driver';

// Opens a driver and applies the connection settings (design.md, "Connection
// settings"): foreign keys on and synchronous EXTRA, set outside any
// transaction and read back together with journal_mode, which must stay
// DELETE. None of these writes the file. Any failure closes the driver.

export class ConnectionSettingsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConnectionSettingsError';
  }
}

async function readPragma(driver: SqlDriver, name: string): Promise<unknown> {
  const row = await driver.get(`PRAGMA ${name}`);
  return row?.[name];
}

async function expectPragma(driver: SqlDriver, name: string, expected: unknown): Promise<void> {
  const actual = await readPragma(driver, name);
  if (actual !== expected) {
    throw new ConnectionSettingsError(`${name} reads ${String(actual)}, expected ${String(expected)}`);
  }
}

export async function openConnection(openDriver: OpenDriver): Promise<SqlDriver> {
  const driver = await openDriver();
  try {
    if (await driver.inTransaction()) {
      throw new ConnectionSettingsError('the connection opened inside a transaction');
    }
    await driver.exec('PRAGMA foreign_keys = ON');
    await driver.exec('PRAGMA synchronous = EXTRA');
    await expectPragma(driver, 'foreign_keys', 1);
    await expectPragma(driver, 'synchronous', 3);
    await expectPragma(driver, 'journal_mode', 'delete');
    return driver;
  } catch (error) {
    try {
      await driver.close();
    } catch {
      // The settings error is the one to report; the connection is gone either way.
    }
    throw error;
  }
}
