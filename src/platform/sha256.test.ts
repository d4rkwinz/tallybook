import { createHash } from 'node:crypto';

import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';

import { sha256Hex } from './sha256';

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: jest.fn(),
}));

const digestMock = digestStringAsync as jest.MockedFunction<typeof digestStringAsync>;

it('hashes the text with expo-crypto SHA-256 and refuses a result that is not lowercase hex', async () => {
  const text = 'Cà phê';
  const expected = createHash('sha256').update(text, 'utf8').digest('hex');
  digestMock.mockResolvedValueOnce(expected);
  expect(await sha256Hex(text)).toBe(expected);
  expect(digestMock).toHaveBeenCalledWith(CryptoDigestAlgorithm.SHA256, text);

  for (const value of [expected.toUpperCase(), expected.slice(1), '', undefined]) {
    digestMock.mockResolvedValueOnce(value as unknown as string);
    await expect(sha256Hex(text)).rejects.toThrow(/SHA-256/);
  }

  const failure = new Error('native failure');
  digestMock.mockRejectedValueOnce(failure);
  await expect(sha256Hex(text)).rejects.toBe(failure);
});
