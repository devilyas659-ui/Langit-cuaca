import { useEffect, useState } from 'react';

/**
 * High-precision self-correcting clock hook.
 * Automatically re-syncs immediately on tab visibility, window focus, and reconnect.
 */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let timeoutId: number | undefined;

    const scheduleNext = () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      const current = Date.now();
      const msUntilNextSecond = 1000 - (current % 1000);
      timeoutId = window.setTimeout(() => {
        setNow(Date.now());
        scheduleNext();
      }, msUntilNextSecond + 5);
    };

    const syncImmediately = () => {
      setNow(Date.now());
      scheduleNext();
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncImmediately();
    };

    scheduleNext();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', syncImmediately);
    window.addEventListener('online', syncImmediately);

    return () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', syncImmediately);
      window.removeEventListener('online', syncImmediately);
    };
  }, []);

  return now;
}
