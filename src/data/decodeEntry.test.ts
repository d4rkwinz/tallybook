import { decodeEntry, ENTRY_COLUMNS } from './decodeEntry';

const row = {
  id: '3b241101-e2bb-4255-8caf-4136c566a962',
  seq: 1,
  kind: 'expense',
  amount: 45000,
  currency: 'VND',
  categoryCode: 'food',
  localDate: '2027-05-19',
  description: 'Cà phê',
  createdAt: 1810000000000,
  revision: 1,
};

it('reports a guarded or non-integer amount instead of a number', () => {
  expect(decodeEntry(row)).toEqual({ ok: true, entry: row });

  // The guarded CASE read gives null for an amount out of range or of another type.
  for (const amount of [null, 45000.5, '45000', 0, -1, 9007199254740992, undefined]) {
    const decoded = decodeEntry({ ...row, amount });
    expect(decoded).toEqual({ ok: false, id: row.id });
    expect(JSON.stringify(decoded)).not.toContain('45000');
  }

  // Other stored values that a rule would refuse are problems too.
  for (const change of [
    { kind: 'gift' },
    { currency: 'USD' },
    { categoryCode: 'unknown-code' },
    { categoryCode: 'income' },
    { localDate: '2027-02-29' },
    { localDate: '2027-5-19' },
    { description: null },
    { seq: null },
    { seq: 0 },
    { revision: null },
    { revision: 0 },
    { createdAt: null },
    { createdAt: 1.5 },
  ]) {
    expect({ change, decoded: decodeEntry({ ...row, ...change }) }).toEqual({ change, decoded: { ok: false, id: row.id } });
  }

  // A description is returned as stored, also when empty or in NFD.
  expect(decodeEntry({ ...row, description: '' })).toEqual({ ok: true, entry: { ...row, description: '' } });
  const nfd = 'Cà phê'.normalize('NFD');
  expect(decodeEntry({ ...row, description: nfd })).toEqual({ ok: true, entry: { ...row, description: nfd } });

  // An income uses the income category.
  expect(decodeEntry({ ...row, kind: 'income', categoryCode: 'income' }).ok).toBe(true);

  // The select list guards every integer column in SQL.
  expect(ENTRY_COLUMNS).toContain("CASE WHEN typeof(amount) = 'integer' AND amount BETWEEN 1 AND 9007199254740991 THEN amount END AS amount");
});

it('reports a guarded or non-integer seq instead of a number', () => {
  // The guarded CASE read gives null for a seq out of range or of another type.
  for (const seq of [null, 0, -1, 1.5, '1', 9007199254740992, undefined]) {
    expect({ seq, decoded: decodeEntry({ ...row, seq }) }).toEqual({ seq, decoded: { ok: false, id: row.id } });
  }
  expect(ENTRY_COLUMNS).toContain("CASE WHEN typeof(seq) = 'integer' AND seq BETWEEN 1 AND 9007199254740991 THEN seq END AS seq");
});
