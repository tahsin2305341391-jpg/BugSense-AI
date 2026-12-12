import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";

export interface ApiState<T> { data: T | null; error: ApiError | null; loading: boolean; reload: () => void }

/** Minimal data-fetching hook with stale-response protection and in-memory cache. */
const cache = new Map<string, unknown>();

export function useApi<T>(key: string | null, fetcher: () => Promise<T>, opts: { cache?: boolean } = {}): ApiState<T> {
  const [data, setData] = useState<T | null>(() => (key && opts.cache ? (cache.get(key) as T) ?? null : null));
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState<boolean>(!!key && !(opts.cache && key && cache.has(key)));
  const [tick, setTick] = useState(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    if (!key) return;
    let alive = true;
    setLoading(!(opts.cache && cache.has(key)) || tick > 0);
    setError(null);
    fetcherRef.current()
      .then((d) => { if (alive) { setData(d); if (opts.cache) cache.set(key, d); } })
      .catch((e: unknown) => { if (alive) setError(e instanceof ApiError ? e : new ApiError(0, "unknown", String(e))); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [key, tick, opts.cache]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, reload };
}

export function clearApiCache() { cache.clear(); }
