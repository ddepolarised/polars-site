export class MusicError extends Error {}

// periods people can put in site.config.json. each service maps these to its own names
export const PERIODS = ['week', 'month', 'year', 'all_time']

export const TOP_TYPES = ['albums', 'artists', 'tracks']

export async function getJson(url, init = {}) {
  const res = await fetch(url, {
    ...init,
    headers: { 'user-agent': 'biolink/0.1', ...init.headers },
    signal: AbortSignal.timeout(8000)
  })
  // listenbrainz answers 204 when it hasn't worked out stats yet
  if (res.status === 204) return { status: 204, body: null }
  const body = await res.json().catch(() => null)
  return { status: res.status, body }
}
