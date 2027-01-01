import { useRef, useState } from 'react';

/** Runs one action at a time, and keeps its error for the screen to show. */
export function useSubmit(action) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const running = useRef(false);

  async function submit(...args) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setProblem(null);
    try {
      await action(...args);
    } catch (error) {
      setProblem(error.message);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return { submit, busy, problem };
}
