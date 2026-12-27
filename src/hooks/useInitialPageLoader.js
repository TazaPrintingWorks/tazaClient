import { useEffect, useState } from "react";

// Small shared page-entry preload so admin pages use the same visual loading
// language as the Stock Report while their own API loaders continue normally.
export default function useInitialPageLoader(duration = 320) {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), duration);
    return () => window.clearTimeout(timer);
  }, [duration]);

  return loading;
}
