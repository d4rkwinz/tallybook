import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';

// SHA-256 of the UTF-8 bytes of a text, as lowercase hex (the expo-crypto
// default encoding). A result of any other form is refused.

const SHA256_HEX = /^[0-9a-f]{64}$/;

export async function sha256Hex(text: string): Promise<string> {
  const digest: unknown = await digestStringAsync(CryptoDigestAlgorithm.SHA256, text);
  if (typeof digest !== 'string' || !SHA256_HEX.test(digest)) {
    throw new Error('digestStringAsync did not return a lowercase SHA-256 hex digest');
  }
  return digest;
}
