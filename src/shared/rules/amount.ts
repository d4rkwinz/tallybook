import type { Language } from './language';

export const DEFAULT_AMOUNT_CEILING = 9_999_999_999;

export type AmountError = 'empty' | 'sign' | 'exponent' | 'fraction' | 'malformed' | 'zero' | 'too-large';

export type AmountValueError = 'not-safe-integer' | 'negative' | 'zero' | 'too-large';

export type ParseAmountResult = { readonly ok: true; readonly value: number } | { readonly ok: false; readonly reason: AmountError };

export type CheckAmountResult =
  | { readonly ok: true; readonly value: number }
  | { readonly ok: false; readonly reason: AmountValueError };

export type ParseAmountOptions = {
  readonly ceiling?: number;
};

type Marks = { readonly grouping: string; readonly decimal: string };

const MARKS: Readonly<Record<Language, Marks>> = {
  vi: { grouping: '.', decimal: ',' },
  en: { grouping: ',', decimal: '.' },
};

const DONG_SIGN = '₫';
const SIGNS = new Set(['+', '-', '\u2212']);
const EXPONENT = /^[0-9]+[eE][0-9]+$/;

function escapeForPattern(mark: string): string {
  return mark === '.' ? '\\.' : mark;
}

function wholePattern({ grouping }: Marks): string {
  const g = escapeForPattern(grouping);
  return `(?:0+|[1-9][0-9]*|[1-9][0-9]{0,2}(?:${g}[0-9]{3})+)`;
}

function grammarFor(marks: Marks): { whole: RegExp; fraction: RegExp } {
  const whole = wholePattern(marks);
  return {
    whole: new RegExp(`^${whole}$`),
    fraction: new RegExp(`^${whole}${escapeForPattern(marks.decimal)}[0-9]+$`),
  };
}

const GRAMMAR: Readonly<Record<Language, { readonly whole: RegExp; readonly fraction: RegExp }>> = {
  vi: grammarFor(MARKS.vi),
  en: grammarFor(MARKS.en),
};

function isOuterSpace(character: string | undefined): boolean {
  return character === ' ' || character === '\u00A0';
}

function withoutOuterForms(text: string): string | undefined {
  let start = 0;
  let end = text.length;
  while (start < end && isOuterSpace(text[start])) {
    start += 1;
  }
  while (end > start && isOuterSpace(text[end - 1])) {
    end -= 1;
  }
  if (start === end) {
    return undefined;
  }
  if (text[end - 1] === DONG_SIGN) {
    end -= 1;
    while (end > start && isOuterSpace(text[end - 1])) {
      end -= 1;
    }
  }
  return text.slice(start, end);
}

function assertCeiling(ceiling: number): void {
  if (!Number.isSafeInteger(ceiling) || ceiling <= 0) {
    throw new RangeError(`ceiling must be a positive safe integer, got ${ceiling}`);
  }
}

function exceedsCeiling(digits: string, ceiling: number): boolean {
  const ceilingDigits = String(ceiling);
  if (digits.length !== ceilingDigits.length) {
    return digits.length > ceilingDigits.length;
  }
  return digits > ceilingDigits;
}

export function parseAmount(text: string, language: Language, options: ParseAmountOptions = {}): ParseAmountResult {
  const ceiling = options.ceiling ?? DEFAULT_AMOUNT_CEILING;
  assertCeiling(ceiling);

  const body = withoutOuterForms(text);
  if (body === undefined) {
    return { ok: false, reason: 'empty' };
  }

  if (SIGNS.has(body.charAt(0))) {
    return { ok: false, reason: 'sign' };
  }
  if (EXPONENT.test(body)) {
    return { ok: false, reason: 'exponent' };
  }
  const grammar = GRAMMAR[language];
  if (grammar.fraction.test(body)) {
    return { ok: false, reason: 'fraction' };
  }
  if (!grammar.whole.test(body)) {
    return { ok: false, reason: 'malformed' };
  }

  const digits = body.split(MARKS[language].grouping).join('');
  if (/^0+$/.test(digits)) {
    return { ok: false, reason: 'zero' };
  }
  if (exceedsCeiling(digits, ceiling)) {
    return { ok: false, reason: 'too-large' };
  }
  return { ok: true, value: Number(digits) };
}

export function checkAmount(value: number, ceiling: number = DEFAULT_AMOUNT_CEILING): CheckAmountResult {
  assertCeiling(ceiling);
  if (!Number.isSafeInteger(value)) {
    return { ok: false, reason: 'not-safe-integer' };
  }
  if (value < 0) {
    return { ok: false, reason: 'negative' };
  }
  if (value === 0) {
    return { ok: false, reason: 'zero' };
  }
  if (value > ceiling) {
    return { ok: false, reason: 'too-large' };
  }
  return { ok: true, value };
}
