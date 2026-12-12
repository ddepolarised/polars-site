import { base, isStatic } from './paths'

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message)
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  // github pages tells browsers to keep files for 10 minutes. no-cache still uses the saved copy,
  // it just checks with github first, so a new build shows up straight away
  const res = isStatic ? await fetch(`${base}/api${path}.json`, { cache: 'no-cache', ...init }) : await fetch(`/api${path}`, init)
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(body?.error ?? `request failed (${res.status})`, res.status)
  return body as T
}

// small client side cache so switching tabs back and forth feels instant
const memo = new Map<string, { at: number; value: Promise<unknown> }>()

export function apiCached<T>(path: string, maxAgeMs = 30_000): Promise<T> {
  const hit = memo.get(path)
  if (hit && Date.now() - hit.at < maxAgeMs) return hit.value as Promise<T>

  const value = api<T>(path)
  memo.set(path, { at: Date.now(), value })
  value.catch(() => {
    if (memo.get(path)?.value === value) memo.delete(path)
  })
  return value
}
