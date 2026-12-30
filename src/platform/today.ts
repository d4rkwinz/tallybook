import type { LocalDate } from '../shared/rules/localDate';
import { localToday } from './clock';
import { deviceTimeZone } from './locale';

function zoneOrNone(): string | undefined {
  try {
    return deviceTimeZone();
  } catch {
    return undefined;
  }
}

/**
 * Local today for the current instant, in the zone the device reports at this call.
 * A failing zone reading counts as no zone, so the caller never sees that error.
 */
export function readToday(): LocalDate {
  return localToday(new Date(), zoneOrNone());
}
