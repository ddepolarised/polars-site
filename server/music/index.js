import { getConfig } from '../config.js'
import { lastfm } from './lastfm.js'
import { listenbrainz } from './listenbrainz.js'
import { spotifyNowPlaying } from './spotify.js'
import { MusicError, PERIODS, TOP_TYPES } from './shared.js'

export { MusicError }

const services = { listenbrainz, lastfm }

function settings() {
  const { music, discord } = getConfig()
  const username = music.username?.trim() ?? ''
  const service = services[music.service]
  return {
    service: service?.isReady(username) ? service : null,
    username,
    period: PERIODS.includes(music.period) ? music.period : 'month',
    spotifyId: music.spotifyFromDiscord !== false && discord.userId ? discord.userId : null
  }
}

function requireService() {
  const current = settings()
  if (!current.service) throw new MusicError('no music service is set up')
  return current
}

const normalise = (text) => text?.toLowerCase().replace(/\s+/g, ' ').trim()

function sameTrack(a, b) {
  return Boolean(a && b) && normalise(a.title) === normalise(b.title)
}

// what the browser needs to know about music
export function musicInfo() {
  const { service, username, period, spotifyId } = settings()
  return {
    enabled: Boolean(service),
    nowPlaying: Boolean(service || spotifyId),
    service: service?.name ?? null,
    profileUrl: service?.profileUrl(username) ?? null,
    periodLabel: service?.periodLabel(period) ?? null
  }
}

// spotify through discord wins because it updates instantly. otherwise the latest listen
export async function nowPlaying() {
  const { service, username, spotifyId } = settings()

  if (spotifyId) {
    const track = await spotifyNowPlaying(spotifyId)
    if (track) return track
  }
  if (!service) return null

  const [latest] = await service.recent(username, 10)
  return latest ?? null
}

export async function overview() {
  const { service, username } = requireService()
  const [now, recent, stats] = await Promise.all([nowPlaying(), service.recent(username, 10), service.stats(username)])

  const list = now?.nowPlaying && !sameTrack(now, recent[0]) ? [now, ...recent.slice(0, 9)] : recent
  return { now: now ?? recent[0] ?? null, recent: list, stats }
}

export function top(type) {
  if (!TOP_TYPES.includes(type)) throw new MusicError(`unknown list "${type}"`)
  const { service, username, period } = requireService()
  return service.top(username, type, period)
}
