import { createHash } from 'node:crypto';

import { createEntryDigestText } from './commandDigest';

const sha256 = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');

const command = {
  kind: 'expense',
  amount: 45000,
  categoryCode: 'food',
  localDate: '2027-05-19',
  description: 'Cà phê',
} as const;

it('is stable for one command and changes with each user field', () => {
  const text = createEntryDigestText(command);
  expect(text).toBe('["create-entry",1,null,null,"expense",45000,"VND","food","2027-05-19","Cà phê"]');
  expect(sha256(text)).toBe('c50431df035eb24d0e1568f5b5c54b59f19ed2f444b7c438d402fda57ea2660b');

  // The same description in NFC and in NFD, and another property order.
  const nfd = { ...command, description: command.description.normalize('NFD') };
  expect(nfd.description).not.toBe(command.description);
  expect(sha256(createEntryDigestText(nfd))).toBe(sha256(text));
  const reordered = {
    description: 'Cà phê',
    localDate: '2027-05-19',
    categoryCode: 'food',
    amount: 45000,
    kind: 'expense',
  } as const;
  expect(sha256(createEntryDigestText(reordered))).toBe(sha256(text));

  // Each user field changes the digest.
  const changed = [
    { ...command, kind: 'income' },
    { ...command, amount: 45001 },
    { ...command, categoryCode: 'transport' },
    { ...command, localDate: '2027-05-18' },
    { ...command, description: 'Cà phê sữa' },
    { ...command, description: '' },
  ];
  const digests = new Set([sha256(text), ...changed.map((c) => sha256(createEntryDigestText(c)))]);
  expect(digests.size).toBe(changed.length + 1);

  // Only the digest uses NFC: the command keeps the text as typed.
  expect(nfd.description).toBe(command.description.normalize('NFD'));
});
