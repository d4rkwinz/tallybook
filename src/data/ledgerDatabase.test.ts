import { randomUUID } from 'node:crypto';

import { deviceTimeZone } from '../platform/locale';
import { ledgerDatabase } from './ledgerDatabase';
import { makeTempDir, type TempDir } from './testing/tempDir';

// ledgerDatabase() is built with the device's sources: expo-sqlite, expo-crypto
// and the device time zone. Here the database name opens a node:sqlite file
// and the hash and ID come from node:crypto.
let mockDir = '';
jest.mock('./sqlite/expoDriver', () => ({
  openExpoDriver: async (name: string) => {
    const { openNodeDriver } = jest.requireActual('./testing/nodeDriver');
    return openNodeDriver(jest.requireActual('node:path').join(mockDir, name));
  },
}));
jest.mock('../platform/operationId', () => ({ newOperationId: () => jest.requireActual('node:crypto').randomUUID() }));
jest.mock('../platform/sha256', () => ({
  sha256Hex: async (text: string) => jest.requireActual('node:crypto').createHash('sha256').update(text, 'utf8').digest('hex'),
}));
jest.mock('../platform/locale', () => ({ deviceTimeZone: jest.fn() }));

const zoneMock = deviceTimeZone as jest.MockedFunction<typeof deviceTimeZone>;

let tmp: TempDir;

beforeEach(() => {
  tmp = makeTempDir();
  mockDir = tmp.path;
  delete globalThis.__tallybookLedgerDatabase;
});

afterEach(async () => {
  await globalThis.__tallybookLedgerDatabase?.close();
  delete globalThis.__tallybookLedgerDatabase;
  jest.useRealTimers();
  tmp.remove();
});

it('reads today in the device zone at each save', async () => {
  // 20:00 UTC on 19 May 2027 is still 19 May in Los Angeles and already 20 May in Hồ Chí Minh City.
  jest.useFakeTimers({
    now: new Date('2027-05-19T20:00:00Z'),
    doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'],
  });
  const command = {
    kind: 'expense',
    amount: 45000,
    categoryCode: 'food',
    localDate: '2027-05-20',
    description: 'Cà phê',
  };
  const { repository } = ledgerDatabase();

  zoneMock.mockReturnValue('America/Los_Angeles');
  expect(await repository.createEntry({ operationId: randomUUID(), ...command })).toEqual({
    status: 'not-committed',
    reason: 'future',
  });

  zoneMock.mockReturnValue('Asia/Ho_Chi_Minh');
  expect(await repository.createEntry({ operationId: randomUUID(), ...command })).toMatchObject({
    status: 'committed',
    replayed: false,
    entry: { localDate: '2027-05-20', amount: 45000 },
  });
  expect(zoneMock).toHaveBeenCalledTimes(2);
});
