import { useEffect, useState } from "react";

/**
 * Debounces a rapidly changing value (e.g. search queries) so inputs stay smooth
 * and backend calls don't fire on every keystroke.
 */
export function useDebounce(value, delay = 280) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

export default useDebounce;
