import { checkedAdd, checkedSubtract, checkedSum } from './checkedMath';

const MAX_SAFE = Number.MAX_SAFE_INTEGER;

describe('checked arithmetic', () => {
  it('adds, subtracts and sums safe integers', () => {
    expect([
      checkedAdd(45000, 1234567),
      checkedAdd(MAX_SAFE - 1, 1),
      checkedAdd(-5, 3),
      checkedSubtract(45000, 50000),
      checkedSubtract(-MAX_SAFE + 1, 1),
      checkedSum([]),
      checkedSum([9999999999, 9999999999, -1]),
      checkedSum([MAX_SAFE, -1, 1]),
    ]).toEqual([
      { ok: true, value: 1279567 },
      { ok: true, value: MAX_SAFE },
      { ok: true, value: -2 },
      { ok: true, value: -5000 },
      { ok: true, value: -MAX_SAFE },
      { ok: true, value: 0 },
      { ok: true, value: 19999999997 },
      { ok: true, value: MAX_SAFE },
    ]);
  });

  it('reports overflow and unsafe operands without a partial total', () => {
    expect([
      checkedAdd(MAX_SAFE, 1),
      checkedAdd(-MAX_SAFE, -1),
      checkedSubtract(-MAX_SAFE, 1),
      checkedSubtract(MAX_SAFE, -1),
      checkedSum([MAX_SAFE, 1, -1]),
      checkedAdd(1.5, 1),
      checkedAdd(1, Number.NaN),
      checkedSubtract(Number.POSITIVE_INFINITY, 1),
      checkedSum([1, 2, 0.5]),
    ]).toEqual([
      { ok: false, reason: 'overflow' },
      { ok: false, reason: 'overflow' },
      { ok: false, reason: 'overflow' },
      { ok: false, reason: 'overflow' },
      { ok: false, reason: 'overflow' },
      { ok: false, reason: 'unsafe-operand' },
      { ok: false, reason: 'unsafe-operand' },
      { ok: false, reason: 'unsafe-operand' },
      { ok: false, reason: 'unsafe-operand' },
    ]);
  });

  it('reports an unsafe operand before an overflow', () => {
    expect([
      checkedAdd(2 ** 53, -1),
      checkedSubtract(2 ** 53, 1),
      checkedSum([1, 2 ** 53, -1]),
      checkedAdd(MAX_SAFE, 2),
    ]).toEqual([
      { ok: false, reason: 'unsafe-operand' },
      { ok: false, reason: 'unsafe-operand' },
      { ok: false, reason: 'unsafe-operand' },
      { ok: false, reason: 'overflow' },
    ]);
  });
});
