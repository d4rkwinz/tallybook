import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import type { LocalDate } from '../shared/rules/localDate';
import { localToday } from './clock';
import { deviceTimeZone } from './locale';

const MINUTE = 60_000;

function readToday(): LocalDate {
  return localToday(new Date(), deviceTimeZone());
}

export function useLocalToday(): LocalDate {
  const [today, setToday] = useState(readToday);

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | undefined;

    const refresh = () => {
      const next = readToday();
      setToday((current) => (current === next ? current : next));
    };
    const scheduleNextMinute = () => {
      timeout = setTimeout(() => {
        scheduleNextMinute();
        refresh();
      }, MINUTE - (Date.now() % MINUTE));
    };

    refresh();
    scheduleNextMinute();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
      }
    });

    return () => {
      subscription.remove();
      if (timeout !== undefined) {
        clearTimeout(timeout);
      }
    };
  }, []);

  return today;
}
