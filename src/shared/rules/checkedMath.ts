export type CheckedMathResult =
  | { readonly ok: true; readonly value: number }
  | { readonly ok: false; readonly reason: 'overflow' | 'unsafe-operand' };

function checkedResult(a: number, b: number, exact: (a: number, b: number) => number): CheckedMathResult {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b)) {
    return { ok: false, reason: 'unsafe-operand' };
  }
  const value = exact(a, b);
  if (!Number.isSafeInteger(value)) {
    return { ok: false, reason: 'overflow' };
  }
  return { ok: true, value };
}

export function checkedAdd(a: number, b: number): CheckedMathResult {
  return checkedResult(a, b, (x, y) => x + y);
}

export function checkedSubtract(a: number, b: number): CheckedMathResult {
  return checkedResult(a, b, (x, y) => x - y);
}

export function checkedSum(values: readonly number[]): CheckedMathResult {
  let total: CheckedMathResult = { ok: true, value: 0 };
  for (const value of values) {
    total = checkedAdd(total.value, value);
    if (!total.ok) {
      return total;
    }
  }
  return total;
}
