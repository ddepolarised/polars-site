import { cached } from '../cache.js'
import { albumImage, artistImage, trackImage } from './artwork.js'
import { MusicError, getJson } from './shared.js'

// last.fm needs a pro subscription on the account that owns the api key since december 2026
// so this is opt in. listenbrainz is the default

const API = 'https://ws.audioscrobbler.com/2.0/'
const PLACEHOLDER = '2a96cbd8b46e442fc41c2b86b821562f'

const periods = {
  week: ['7day', 'the last 7 days'],
  month: ['1month', 'the last 30 days'],
  year: ['12month', 'the last year'],
  all_time: ['overall', 'all time']
}

async function call(username, method, params = {}) {
  const query = new URLSearchParams({
    method,
    user: username,
    api_key: process.env.LASTFM_API_KEY,
    format: 'json',
    ...params
  })
  const { status, body } = await getJson(`${API}?${query}`)
  if (status >= 400 || !body || body.error) {
    throw new MusicError(body?.message ?? `last.fm responded with ${status}`)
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

export const lastfm = {
  name: 'last.fm',

  isReady: (username) => Boolean(username && process.env.LASTFM_API_KEY),

  profileUrl: (username) => `https://www.last.fm/user/${encodeURIComponent(username)}`,

  periodLabel: (period) => (periods[period] ?? periods.month)[1],

  recent(username, limit) {
    return cached(`lastfm:recent:${username}:${limit}`, 20, async () => {
      const body = await call(username, 'user.getrecenttracks', { limit: String(limit) })
      const list = [].concat(body.recenttracks?.track ?? [])
      // last.fm sends the now playing track on top of the limit, so trim it
      const tracks = list.slice(0, limit).map(shapeTrack)
      return Promise.all(
        tracks.map(async (track) => ({ ...track, image: track.image ?? (await trackImage(track.artist, track.title)) }))
      )
    })
  },

  stats(username) {
    return cached(`lastfm:stats:${username}`, 300, async () => {
      const { user } = await call(username, 'user.getinfo')
      return {
        streams: Number(user.playcount) || 0,
        tracks: Number(user.track_count) || 0,
        albums: Number(user.album_count) || 0,
        artists: Number(user.artist_count) || 0
      }
    })
  },

  top(username, type, period) {
    const spec = topMethods[type]
    const [range, label] = periods[period] ?? periods.month

    return cached(`lastfm:top:${username}:${type}:${range}`, 600, async () => {
      const body = await call(username, spec.method, { period: range, limit: '4' })
      const items = await Promise.all(
        [].concat(spec.list(body) ?? []).map(async (item) => ({
          ...(await spec.shape(item)),
          url: item.url,
          plays: Number(item.playcount) || 0
        }))
      )
      return { label, items }
    })
  }
}
