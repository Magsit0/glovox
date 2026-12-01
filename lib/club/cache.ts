/** Process-local cache for unfiltered sources only. No credentials or user filters. */
export function createSourceCache<T>(options: { ttlMs: number; retryMs: number; now?: () => number; onError: (code: string) => void }) {
  type Entry = { value?: T; loadedAt: number; retryAt: number; pending?: Promise<{ value: T; sourceError: boolean }> };
  let current: { key: string; entry: Entry } | undefined;
  const now = options.now ?? Date.now;
  const unavailable = () => new Error("Club reporting source is unavailable");
  return async (key: string, load: () => Promise<T>): Promise<{ value: T; sourceError: boolean }> => {
    if (current?.key !== key) current = { key, entry: { loadedAt: 0, retryAt: 0 } };
    const entry = current.entry;
    if (entry.value !== undefined && now() - entry.loadedAt < options.ttlMs) return { value: entry.value, sourceError: false };
    if (entry.pending) return entry.pending;
    if (now() < entry.retryAt) {
      if (entry.value !== undefined) return { value: entry.value, sourceError: true };
      throw unavailable();
    }
    // Defer load until pending has been assigned, including synchronous setup errors.
    entry.pending = Promise.resolve().then(load).then(value => {
      entry.value = value; entry.loadedAt = now(); entry.retryAt = 0;
      return { value, sourceError: false };
    }).catch(error => {
      entry.retryAt = now() + options.retryMs;
      const allowed = new Set(["Error", "TypeError", "RangeError", "ZodError", "ApiError"]);
      const code = error instanceof Error && allowed.has(error.name) ? error.name : "UnknownError";
      options.onError(code);
      if (entry.value !== undefined) return { value: entry.value, sourceError: true };
      throw unavailable();
    }).finally(() => { entry.pending = undefined; });
    return entry.pending;
  };
}
