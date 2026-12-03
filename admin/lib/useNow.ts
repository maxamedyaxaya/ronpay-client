'use client';

import { useEffect, useState } from 'react';

/** The current time, refreshed every `everyMs`. Keeps Date.now() out of render. */
export function useNow(everyMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}
