// tiny in-memory cache. concurrent callers for the same key share one request
const store = new Map()

export async function cached(key, ttlSeconds, load) {
  const hit = store.get(key)
  const now = Date.now()

  if (hit && hit.expires > now) return hit.value

  if (hit?.pending) return hit.pending

  const pending = load()
    .then((value) => {
      store.set(key, { value, expires: Date.now() + ttlSeconds * 1000 })
      return value
    })
    .catch((err) => {
      // keep serving stale data if we have it
      if (hit?.value !== undefined) {
        store.set(key, { value: hit.value, expires: Date.now() + 15_000 })
        return hit.value
      }
      store.delete(key)
      throw err
    })

  store.set(key, { ...hit, pending })
  return pending
}
