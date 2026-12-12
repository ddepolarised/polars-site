import { cached } from './cache.js'
import { getConfig } from './config.js'
import { albumImage, artistImage, trackImage } from './artwork.js'

const API = 'https://ws.audioscrobbler.com/2.0/'
const PLACEHOLDER = '2a96cbd8b46e442fc41c2b86b821562f'

export const PERIODS = ['7day', '1month', '3month', '6month', '12month', 'overall']

export class LastfmError extends Error {}

async function call(method, params = {}) {
  const query = new URLSearchParams({
    method,
    user: getConfig().lastfm.username,
    api_key: process.env.LASTFM_API_KEY,
    format: 'json',
    ...params
  })

  const res = await fetch(`${API}?${query}`, {
    headers: { 'user-agent': 'biolink/0.1' },
    signal: AbortSignal.timeout(8000)
  })
  const body = await res.json().catch(() => null)

  if (!res.ok || !body || body.error) {
    throw new LastfmError(body?.message ?? `last.fm responded with ${res.status}`)
  }
  return body
}

function pickImage(images) {
  if (!Array.isArray(images)) return null
  const usable = images
    .map((img) => img['#text'])
    .filter((src) => src && !src.includes(PLACEHOLDER))
  // sizes go small to extralarge so the last one is the 300px version
  return usable.at(-1) ?? null
}

function shapeTrack(track) {
  const playing = track['@attr']?.nowplaying === 'true'
  return {
    title: track.name,
    artist: track.artist?.['#text'] ?? track.artist?.name ?? '',
    album: track.album?.['#text'] || null,
    image: pickImage(track.image),
    url: track.url,
    nowPlaying: playing,
    playedAt: playing || !track.date ? null : Number(track.date.uts) * 1000
  }
}

async function withFallbackArt(track) {
  if (!track.image) track.image = await trackImage(track.artist, track.title)
  return track
}

export function recentTracks(limit = 10) {
  return cached(`recent:${limit}`, 20, async () => {
    const body = await call('user.getrecenttracks', { limit: String(limit) })
    const list = [].concat(body.recenttracks?.track ?? [])
    // last.fm sends the now playing track on top of the limit, so trim it
    const tracks = list.slice(0, limit).map(shapeTrack)
    return Promise.all(tracks.map(withFallbackArt))
  })
}

export function stats() {
  return cached('stats', 300, async () => {
    const { user } = await call('user.getinfo')
    return {
      streams: Number(user.playcount) || 0,
      tracks: Number(user.track_count) || 0,
      albums: Number(user.album_count) || 0,
      artists: Number(user.artist_count) || 0,
      since: Number(user.registered?.unixtime) * 1000 || null
    }
  })
}

const topMethods = {
  albums: {
    method: 'user.gettopalbums',
    list: (body) => body.topalbums?.album,
    shape: async (item) => ({
      name: item.name,
      sub: item.artist?.name ?? '',
      image: pickImage(item.image) ?? (await albumImage(item.artist?.name ?? '', item.name))
    })
  },
  artists: {
    method: 'user.gettopartists',
    list: (body) => body.topartists?.artist,
    shape: async (item) => ({
      name: item.name,
      sub: `${Number(item.playcount).toLocaleString('en')} plays`,
      image: await artistImage(item.name)
    })
  },
  tracks: {
    method: 'user.gettoptracks',
    list: (body) => body.toptracks?.track,
    shape: async (item) => ({
      name: item.name,
      sub: item.artist?.name ?? '',
      image: await trackImage(item.artist?.name ?? '', item.name)
    })
  }
}

export function top(type) {
  const spec = topMethods[type]
  if (!spec) throw new LastfmError(`unknown list "${type}"`)

  const period = PERIODS.includes(getConfig().lastfm.period) ? getConfig().lastfm.period : '1month'

  return cached(`top:${type}:${period}`, 600, async () => {
    const body = await call(spec.method, { period, limit: '4' })
    const items = [].concat(spec.list(body) ?? [])
    return Promise.all(
      items.map(async (item) => ({
        ...(await spec.shape(item)),
        url: item.url,
        plays: Number(item.playcount) || 0
      }))
    )
  })
}
