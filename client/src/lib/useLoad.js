import { useCallback, useEffect, useState } from 'react';

/** Loads data and tracks loading/error. `load` must be stable (useCallback). */
export function useLoad(load) {
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setState({ status: 'loading' });
    load().then(
      (data) => current && setState({ status: 'ready', data }),
      (error) => current && setState({ status: 'error', error }),
    );
    return () => { current = false; };
  }, [load, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}
