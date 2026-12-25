import { useState, useEffect, useRef } from 'react';

type AsyncState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
};

interface CachedEntry<T> {
  value: T;
  fetchedAt: number;
}

const SESSION_CACHE_PREFIX = 'qbank_async_cache:';

/**
 * Module-level cache: stale-while-revalidate with optional fresh `staleTimeMs`.
 * - If `staleTimeMs` is 0 (default): returns cached data immediately and revalidates in background.
 * - If `staleTimeMs > 0` (e.g. 30 min for Dashboard): skips background refetch while fresh,
 *   and persists to sessionStorage so navigating back is instant with zero network calls.
 */
const cache = new Map<string, CachedEntry<unknown>>();

function readCache<T>(key: string | null, persistSession: boolean): CachedEntry<T> | undefined {
  if (!key) return undefined;
  const mem = cache.get(key) as CachedEntry<T> | undefined;
  if (mem) return mem;

  if (persistSession && typeof sessionStorage !== 'undefined') {
    try {
      const raw = sessionStorage.getItem(SESSION_CACHE_PREFIX + key);
      if (raw) {
        const parsed = JSON.parse(raw) as CachedEntry<T>;
        cache.set(key, parsed);
        return parsed;
      }
    } catch {
      // ignore storage errors
    }
  }
  return undefined;
}

function writeCache<T>(key: string | null, value: T, persistSession: boolean): void {
  if (!key) return;
  const entry: CachedEntry<T> = { value, fetchedAt: Date.now() };
  cache.set(key, entry);
  if (persistSession && typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.setItem(SESSION_CACHE_PREFIX + key, JSON.stringify(entry));
    } catch {
      // ignore quota errors
    }
  }
}

/**
 * Generic hook that runs an async fetch function and returns { data, loading, error }.
 * Re-fetches when `deps` change.
 *
 * @param cacheKey     Unique string key for caching. Pass `null` to disable caching.
 * @param staleTimeMs  Optional duration (ms) during which cached data is considered fresh
 *                     and background refetch is skipped (e.g. 30 * 60 * 1000 for 30 min).
 */
export function useAsync<T>(
  fetchFn: () => Promise<T>,
  deps: unknown[] = [],
  cacheKey: string | null = null,
  staleTimeMs = 0
): AsyncState<T> {
  const persistSession = staleTimeMs > 0;
  const initialEntry = readCache<T>(cacheKey, persistSession);

  const [state, setState] = useState<AsyncState<T>>({
    data: initialEntry ? initialEntry.value : null,
    loading: initialEntry === undefined,
    error: null,
  });

  const keyRef = useRef(cacheKey);
  keyRef.current = cacheKey;

  useEffect(() => {
    let cancelled = false;

    const existing = readCache<T>(cacheKey, persistSession);
    if (existing) {
      setState({ data: existing.value, loading: false, error: null });
      // If still within fresh window, skip background network call completely
      if (staleTimeMs > 0 && Date.now() - existing.fetchedAt < staleTimeMs) {
        return;
      }
    } else {
      setState((prev) => ({ ...prev, loading: true, error: null }));
    }

    fetchFn()
      .then((data) => {
        if (cancelled) return;
        writeCache(cacheKey, data, persistSession);
        setState({ data, loading: false, error: null });
      })
      .catch((err) => {
        if (cancelled) return;
        const stale = readCache<T>(cacheKey, persistSession);
        setState({
          data: stale ? stale.value : null,
          loading: false,
          error: err instanceof Error ? err.message : 'Unknown error',
        });
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}

/**
 * Invalidate a specific cache entry (e.g. after a mutation).
 */
export function invalidateCache(key: string): void {
  cache.delete(key);
  if (typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.removeItem(SESSION_CACHE_PREFIX + key);
    } catch {
      // ignore
    }
  }
}

/**
 * Clear the entire cache.
 */
export function clearCache(): void {
  cache.clear();
  if (typeof sessionStorage !== 'undefined') {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(SESSION_CACHE_PREFIX)) {
          toRemove.push(k);
        }
      }
      for (const k of toRemove) {
        sessionStorage.removeItem(k);
      }
    } catch {
      // ignore
    }
  }
}
