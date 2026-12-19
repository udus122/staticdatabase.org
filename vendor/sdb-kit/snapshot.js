// One immutable source revision per instance. The loader resolves versioned paths.
export function createSnapshot(version, load, { maxEntries = 32 } = {}) {
  if (typeof version !== "string" || !version.trim()) throw new TypeError("Missing version")
  if (typeof load !== "function") throw new TypeError("Missing loader")
  if (!Number.isSafeInteger(maxEntries) || maxEntries < 0) throw new RangeError("Invalid maxEntries")

  const pending = new Map()
  const cache = new Map()
  let loads = 0, hits = 0, shared = 0, failures = 0

  function read(key) {
    if (typeof key !== "string" || !key.trim()) throw new TypeError("Missing key")
    if (pending.has(key)) {
      shared++
      return pending.get(key)
    }
    if (cache.has(key)) {
      hits++
      const value = cache.get(key)
      cache.delete(key)
      cache.set(key, value)
      return Promise.resolve(value)
    }
    loads++
    // Register before invoking the loader, including when it throws synchronously.
    const task = Promise.resolve().then(() => load(version, key)).then(value => {
      if (maxEntries > 0) {
        cache.set(key, value)
        if (cache.size > maxEntries) cache.delete(cache.keys().next().value)
      }
      return value
    }, error => {
      failures++
      throw error
    }).finally(() => pending.delete(key))
    pending.set(key, task)
    return task
  }
  return Object.freeze({
    version,
    read,
    stats: () => ({ loads, hits, shared, failures, entries: cache.size }),
  })
}
