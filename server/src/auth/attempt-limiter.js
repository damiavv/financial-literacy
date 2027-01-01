const PRUNE_ABOVE = 5_000;

/** Counts attempts per key in memory. A restart clears the counts (decided by the team). */
export function createAttemptLimiter({ max, windowSeconds, now }) {
  const attempts = new Map();

  function recent(key) {
    const times = (attempts.get(key) ?? []).filter((time) => time > now() - windowSeconds);
    if (times.length) attempts.set(key, times);
    else attempts.delete(key);
    return times;
  }

  return {
    /**
     * Counts one attempt against every key, or returns false and counts nothing if any key is full.
     * Call it before the slow password check, so attempts sent together cannot slip past the limit.
     */
    take(...keys) {
      if (attempts.size > PRUNE_ABOVE) [...attempts.keys()].forEach(recent);
      if (keys.some((key) => recent(key).length >= max)) return false;
      keys.forEach((key) => attempts.set(key, [...recent(key), now()]));
      return true;
    },
    reset(key) { attempts.delete(key); },
  };
}
