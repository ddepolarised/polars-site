import { cached } from '../cache.js'

// neither service has artist photos and plenty of tracks have no cover
// the same grey star, so we ask deezer instead. no key needed

const DAY = 60 * 60 * 24

async function deezer(endpoint, query) {
  const url = `https://api.deezer.com/${endpoint}?limit=1&q=${encodeURIComponent(query)}`
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) })
  if (!res.ok) throw new Error(`deezer responded with ${res.status}`)
  const body = await res.json()
  // deezer answers 200 with an error body when it rate limits, don't cache that as "no image"
  if (body.error) throw new Error(body.error.message ?? 'deezer error')
  return body.data?.[0] ?? null
}

function quiet(promise) {
  return promise.catch(() => null)
}

export function artistImage(name) {
  return quiet(
    cached(`deezer:artist:${name.toLowerCase()}`, DAY, async () => {
      const hit = await deezer('search/artist', name)
      return hit?.picture_xl ?? null
    })
  )
}

export function trackImage(artist, track) {
  // without an artist the loose search just returns some random popular song
  if (!artist) return Promise.resolve(null)
  return quiet(
    cached(`deezer:track:${artist}:${track}`.toLowerCase(), DAY, async () => {
      // the strict search misses titles with dashes and brackets, so fall back to a loose one
      const hit =
        (await deezer('search', `artist:"${artist}" track:"${track}"`)) ??
        (await deezer('search', `${artist} ${track}`))
      return hit?.album?.cover_xl ?? null
    })
  )
}

export function albumImage(artist, album) {
  if (!artist) return Promise.resolve(null)
  return quiet(
    cached(`deezer:album:${artist}:${album}`.toLowerCase(), DAY, async () => {
      const hit =
        (await deezer('search/album', `artist:"${artist}" album:"${album}"`)) ??
        (await deezer('search/album', `${artist} ${album}`))
      return hit?.cover_xl ?? null
    })
  )
}
