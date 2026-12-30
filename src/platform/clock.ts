export type CalendarMonth = {
  readonly year: number;
  readonly month: number;
};

export function currentLocalMonth(now: Date = new Date()): CalendarMonth {
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}
