import { cached } from '../cache.js'
import { albumImage, artistImage, trackImage } from './artwork.js'
import { MusicError, getJson, safeUrl } from './shared.js'

// https://listenbrainz.readthedocs.io/en/latest/users/api/
// reading public listens needs no key, but a user token (listenbrainz.org/settings) can be set
// as LISTENBRAINZ_TOKEN in .env. requests with one seem to get the browser check less often

const API = 'https://api.listenbrainz.org/1'

// stats are crunched about once a day and a new period stays empty until then
// so each period falls back to a wider one instead of showing nothing
const ranges = {
  week: ['this_week', 'week', 'this_month', 'month'],
  month: ['this_month', 'month', 'this_year', 'year', 'all_time'],
  year: ['this_year', 'year', 'all_time'],
  all_time: ['all_time']
}

const rangeLabels = {
  this_week: 'this week',
  week: 'last week',
  this_month: 'this month',
  month: 'last month',
  this_year: 'this year',
  year: 'last year',
  all_time: 'all time'
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// one request at a time with a gap between them. bursts are what set off
// metabrainz's "verifying your browser" page, so keep it slow and steady
let queue = Promise.resolve()
const GAP = 400

function fetchQueued(path) {
  const token = process.env.LISTENBRAINZ_TOKEN?.trim()
  const run = queue.then(async () => {
    const result = await getJson(`${API}${path}`, token ? { headers: { authorization: `Token ${token}` } } : {})
    await sleep(GAP)
    return result
  })
  queue = run.catch(() => {})
  return run
}

async function call(path) {
  let { status, body } = await fetchQueued(path)
  // a 200 that isn't json is the browser check page. wait a moment and try once more
  if (status === 200 && !body) {
    await sleep(3000)
    ;({ status, body } = await fetchQueued(path))
  }
  if (status === 200 && !body) throw new MusicError('listenbrainz is busy right now, try again in a few minutes')
  if (status === 204) return null
  if (status === 404) throw new MusicError('listenbrainz couldn\'t find that user')
  if (status === 429) throw new MusicError('listenbrainz is rate limiting us, try again in a bit')
  if (status >= 400 || !body) throw new MusicError(body?.error ?? `listenbrainz responded with ${status}`)
  return body.payload
}

// the image ids listenbrainz hands back can go stale, but front always points at the current cover
function cover(mbid, caaId) {
  return mbid && caaId ? `https://coverartarchive.org/release/${mbid}/front-500` : null
}

const musicbrainz = (kind, mbid) => (mbid ? `https://musicbrainz.org/${kind}/${mbid}` : null)

function shapeListen(username, listen, nowPlaying) {
  const meta = listen.track_metadata ?? {}
  const mapping = meta.mbid_mapping ?? {}
  const info = meta.additional_info ?? {}

  const url =
    safeUrl(info.origin_url) ||
    safeUrl(info.spotify_id) ||
    musicbrainz('recording', mapping.recording_mbid ?? info.recording_mbid) ||
    `https://listenbrainz.org/user/${encodeURIComponent(username)}/`

  return {
    title: meta.track_name ?? 'unknown track',
    artist: meta.artist_name ?? '',
    album: meta.release_name || null,
    image: cover(mapping.caa_release_mbid, mapping.caa_id),
    url,
    nowPlaying,
    playedAt: nowPlaying ? null : listen.listened_at * 1000
  }
}

async function withArt(track) {
  return track.image ? track : { ...track, image: await trackImage(track.artist, track.title) }
}

const topSpecs = {
  albums: {
    path: 'release-groups',
    list: (payload) => payload.release_groups,
    shape: async (item) => ({
      name: item.release_group_name,
      sub: item.artist_name,
      image: cover(item.caa_release_mbid, item.caa_id) ?? (await albumImage(item.artist_name, item.release_group_name)),
      url: musicbrainz('release-group', item.release_group_mbid)
    })
  },
  artists: {
    path: 'artists',
    list: (payload) => payload.artists,
    shape: async (item) => ({
      name: item.artist_name,
      sub: `${item.listen_count.toLocaleString('en')} listens`,
      image: await artistImage(item.artist_name),
      url: musicbrainz('artist', item.artist_mbid ?? item.artist_mbids?.[0])
    })
  },
  tracks: {
    path: 'recordings',
    list: (payload) => payload.recordings,
    shape: async (item) => ({
      name: item.track_name,
      sub: item.artist_name,
      image: cover(item.caa_release_mbid, item.caa_id) ?? (await trackImage(item.artist_name, item.track_name)),
      url: musicbrainz('recording', item.recording_mbid)
    })
  }
}

export const listenbrainz = {
  name: 'listenbrainz',

  isReady: (username) => Boolean(username),

  profileUrl: (username) => `https://listenbrainz.org/user/${encodeURIComponent(username)}/`,

  periodLabel: (period) => rangeLabels[(ranges[period] ?? ranges.month)[0]],

  recent(username, limit) {
    const user = encodeURIComponent(username)
    return cached(`lb:recent:${username}:${limit}`, 60, async () => {
      const [playing, history] = await Promise.all([
        call(`/user/${user}/playing-now`),
        call(`/user/${user}/listens?count=${limit}`)
      ])
      const tracks = (history?.listens ?? []).map((listen) => shapeListen(username, listen, false))
      const now = playing?.listens?.[0]
      if (now) tracks.unshift(shapeListen(username, now, true))
      return Promise.all(tracks.slice(0, limit).map(withArt))
    })
  },

  stats(username) {
    const user = encodeURIComponent(username)
    const total = async (path, key) => {
      const payload = await call(`/stats/user/${user}/${path}?range=all_time&count=1`)
      return payload?.[key] ?? 0
    }
    // stats only change about once a day, no point asking more than every few hours
    return cached(`lb:stats:${username}`, 6 * 3600, async () => {
      const [streams, tracks, albums, artists] = await Promise.all([
        call(`/user/${user}/listen-count`).then((payload) => payload?.count ?? 0),
        total('recordings', 'total_recording_count'),
        total('release-groups', 'total_release_group_count'),
        total('artists', 'total_artist_count')
      ])
      return { streams, tracks, albums, artists }
    })
  },

  top(username, type, period) {
    const spec = topSpecs[type]
    const user = encodeURIComponent(username)
    const chain = ranges[period] ?? ranges.month

    return cached(`lb:top:${username}:${type}:${period}`, 6 * 3600, async () => {
      for (const range of chain) {
        const payload = await call(`/stats/user/${user}/${spec.path}?range=${range}&count=4`)
        const list = payload ? spec.list(payload) ?? [] : []
        if (!list.length) continue

        const items = await Promise.all(
          list.map(async (item) => {
            const shaped = await spec.shape(item)
            return { ...shaped, url: shaped.url ?? this.profileUrl(username), plays: item.listen_count ?? 0 }
          })
        )
        return { label: rangeLabels[range], items }
      }
      return { label: rangeLabels[chain[0]], items: [] }
    })
  }
}
