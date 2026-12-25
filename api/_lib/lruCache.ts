/**
 * Memory-bounded LRU Cache with TTL for Vercel Free Serverless deployments.
 *
 * Defaults tuned for Vercel Hobby/Free tier:
 * - TTL: 30 minutes (1,800,000 ms)
 * - Max entries: 200
 * - Max memory budget: 16 MB (prevents serverless OOM on large topic payloads)
 *
 * Uses Map insertion-order: oldest entry is first, most-recently-used is last.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  bytes: number;
}

export interface LruCacheOptions {
  ttlMs?: number;
  maxEntries?: number;
  maxBytes?: number;
}

export interface LruCacheStats {
  entries: number;
  bytes: number;
  maxEntries: number;
  maxBytes: number;
  ttlMs: number;
  hits: number;
  misses: number;
}

function estimateBytes(value: unknown): number {
  try {
    const str = JSON.stringify(value);
    // UTF-16 in V8 uses ~2 bytes per char plus small object overhead
    return (str ? str.length * 2 : 64) + 128;
  } catch {
    return 1024;
  }
}

export class LruCache<T = unknown> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;
  private readonly maxBytes: number;
  private currentBytes = 0;
  private hits = 0;
  private misses = 0;

  constructor(options: LruCacheOptions = {}) {
    this.ttlMs = options.ttlMs ?? 30 * 60 * 1000; // 30 minutes
    this.maxEntries = options.maxEntries ?? 200;
    this.maxBytes = options.maxBytes ?? 16 * 1024 * 1024; // 16 MB
  }

  get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses++;
      return undefined;
    }

    if (Date.now() > entry.expiresAt) {
      this.delete(key);
      this.misses++;
      return undefined;
    }

    // Refresh recency (move to end of Map)
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits++;
    return entry.value;
  }

  set(key: string, value: T, customTtlMs?: number): void {
    const bytes = estimateBytes(value);
    // Don't cache single payloads larger than 25% of total budget
    if (bytes > this.maxBytes * 0.25) return;

    if (this.store.has(key)) {
      this.delete(key);
    }

    // Evict expired entries first, then oldest LRU entries until within limits
    this.evictExpired();
    while (
      this.store.size >= this.maxEntries ||
      this.currentBytes + bytes > this.maxBytes
    ) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.delete(oldestKey);
    }

    this.store.set(key, {
      value,
      expiresAt: Date.now() + (customTtlMs ?? this.ttlMs),
      bytes,
    });
    this.currentBytes += bytes;
  }

  delete(key: string): boolean {
    const existing = this.store.get(key);
    if (!existing) return false;
    this.currentBytes = Math.max(0, this.currentBytes - existing.bytes);
    return this.store.delete(key);
  }

  invalidatePrefix(prefix: string): number {
    let removed = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.delete(key);
        removed++;
      }
    }
    return removed;
  }

  clear(): void {
    this.store.clear();
    this.currentBytes = 0;
  }

  getStats(): LruCacheStats {
    this.evictExpired();
    return {
      entries: this.store.size,
      bytes: this.currentBytes,
      maxEntries: this.maxEntries,
      maxBytes: this.maxBytes,
      ttlMs: this.ttlMs,
      hits: this.hits,
      misses: this.misses,
    };
  }

  private evictExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (now > entry.expiresAt) {
        this.delete(key);
      }
    }
  }
}

// Shared singleton across warm Vercel serverless invocations
const globalForCache = globalThis as unknown as {
  __qbankContentCache?: LruCache<unknown>;
};

export const contentCache =
  globalForCache.__qbankContentCache ??
  (globalForCache.__qbankContentCache = new LruCache({
    ttlMs: 30 * 60 * 1000, // 30 minutes
    maxEntries: 200,
    maxBytes: 16 * 1024 * 1024, // 16 MB
  }));
