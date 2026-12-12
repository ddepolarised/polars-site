export class MusicError extends Error {}

// periods people can put in site.config.json. each service maps these to its own names
export const PERIODS = ['week', 'month', 'year', 'all_time']

export const TOP_TYPES = ['albums', 'artists', 'tracks']

// links from listen data are typed in by whatever app sent the listen, so only allow real web links
export function safeUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url) ? url : null
}

export async function getJson(url, init = {}) {
  let res
  try {
    res = await fetch(url, {
      ...init,
      headers: { 'user-agent': 'biolink/0.1', ...init.headers },
      signal: AbortSignal.timeout(8000)
    })
  } catch (err) {
    const host = new URL(url).hostname
    throw new MusicError(err.name === 'TimeoutError' ? `${host} took too long to answer` : `couldn't reach ${host}`)
  }
  // listenbrainz answers 204 when it hasn't worked out stats yet
  if (res.status === 204) return { status: 204, body: null }
  const body = await res.json().catch(() => null)
  return { status: res.status, body }
}
