import { type LocalDate, parseLocalDate } from '../shared/rules/localDate';

const GREGORIAN_LATIN_DIGITS = 'en-US-u-ca-gregory-nu-latn';

function pad(value: number | string, length: number): string {
  return String(value).padStart(length, '0');
}

function intlDateKey(now: Date, timeZone: string | undefined): string {
  const options: Intl.DateTimeFormatOptions = { year: 'numeric', month: '2-digit', day: '2-digit' };
  if (timeZone !== undefined) {
    options.timeZone = timeZone;
  }
  const parts = new Intl.DateTimeFormat(GREGORIAN_LATIN_DIGITS, options).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? '';
  return `${pad(part('year'), 4)}-${part('month')}-${part('day')}`;
}

function getterDateKey(now: Date): string {
  return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1, 2)}-${pad(now.getDate(), 2)}`;
}

function intlDate(now: Date, timeZone: string | undefined): LocalDate | undefined {
  try {
    const result = parseLocalDate(intlDateKey(now, timeZone));
    return result.ok ? result.value : undefined;
  } catch {
    return undefined;
  }
}

// Sources in order: the given zone, the default zone of Intl, then the Date getters.
// The getters can keep an old zone until a restart, so they come last.
export function localToday(now: Date = new Date(), timeZone?: string): LocalDate {
  const fromIntl = intlDate(now, timeZone) ?? (timeZone === undefined ? undefined : intlDate(now, undefined));
  if (fromIntl !== undefined) {
    return fromIntl;
  }
  const text = getterDateKey(now);
  const result = parseLocalDate(text);
  if (!result.ok) {
    throw new RangeError(`the local clock gives no supported date: ${text}`);
  }
  return result.value;
}
