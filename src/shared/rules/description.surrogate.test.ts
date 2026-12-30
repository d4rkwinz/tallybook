import { checkDescription } from './entry';

const PARTY = '🎉';
const HIGH = PARTY.charAt(0);
const LOW = PARTY.charAt(1);

it('checkDescription refuses a lone surrogate and keeps whole emoji', () => {
  const refused = [
    `Tiệc ${HIGH}`,
    `${LOW} tiệc`,
    `${LOW}${HIGH}`,
    `${'a'.repeat(100)}${HIGH}`,
    `Tiệc ${HIGH}a tối`,
    `Tiệc a${LOW} tối`,
  ];
  for (const text of refused) {
    expect(checkDescription(text)).toEqual({ ok: false, reason: 'lone-surrogate', text });
  }

  const accepted = ['', 'Lương tháng 5 🎉', PARTY.repeat(100)];
  for (const text of accepted) {
    expect(checkDescription(text)).toEqual({ ok: true, text });
  }
});
