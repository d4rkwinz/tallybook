import { randomUUID } from 'expo-crypto';

import { newOperationId } from './operationId';

// The expo-crypto Jest mock returns undefined, so randomUUID is replaced here.
jest.mock('expo-crypto', () => ({ randomUUID: jest.fn() }));

const uuidMock = randomUUID as jest.MockedFunction<typeof randomUUID>;

beforeEach(() => {
  uuidMock.mockReset();
});

it('passes the expo-crypto UUID through and refuses one that is not version 4', () => {
  const first = '3b241101-e2bb-4255-8caf-4136c566a962';
  const second = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
  uuidMock.mockReturnValueOnce(first).mockReturnValueOnce(second);

  expect(newOperationId()).toBe(first);
  expect(uuidMock).toHaveBeenCalledTimes(1);
  expect(newOperationId()).toBe(second);
  expect(uuidMock).toHaveBeenCalledTimes(2);

  for (const value of [
    undefined,
    '',
    'not-a-uuid',
    '6ba7b810-9dad-11d1-80b4-00c04fd430c8', // version 1
    '3b241101-e2bb-5255-8caf-4136c566a962', // version 5
    '3b241101-e2bb-4255-ccaf-4136c566a962', // not the RFC variant
    '3b241101e2bb42558caf4136c566a962', // no dashes
    ' 3b241101-e2bb-4255-8caf-4136c566a962', // extra space
    '3b241101-e2bb-4255-8caf-4136c566a962-0',
  ]) {
    uuidMock.mockReturnValueOnce(value as unknown as string);
    expect(() => newOperationId()).toThrow(/version 4/);
  }
  expect(uuidMock).toHaveBeenCalledTimes(11);
});
