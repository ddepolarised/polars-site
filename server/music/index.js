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
  // discord ids are too big for json numbers, so only a string of digits counts
  const discordId = typeof discord.userId === 'string' && /^\d{17,20}$/.test(discord.userId) ? discord.userId : null
  return {
    service: service?.isReady(username) ? service : null,
    username,
    period: PERIODS.includes(music.period) ? music.period : 'month',
    spotifyId: music.spotifyFromDiscord !== false ? discordId : null
  }
}

function requireService() {
  const current = settings()
  if (!current.service) throw new MusicError('no music service is set up')
  return current
}

// "Song - Remastered 2011" and "Song (feat. Someone)" should match plain "Song"
const normalise = (text = '') =>
  text
    .toLowerCase()
    .replace(/\s+-\s+.*$/, '')
    .replace(/\s*[([].*?[)\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

const firstArtist = (text = '') => normalise(text.split(/,|&|;| feat\.? /i)[0])

function sameTrack(a, b) {
  return Boolean(a && b) && normalise(a.title) === normalise(b.title) && firstArtist(a.artist) === firstArtist(b.artist)
}

// what the browser needs to know about music
export function musicInfo() {
  const { service, username, period, spotifyId } = settings()
  return {
    enabled: Boolean(service),
    nowPlaying: Boolean(service || spotifyId),
    spotify: Boolean(spotifyId),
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
  const [now, recent, stats] = await Promise.all([
    nowPlaying(),
    service.recent(username, 10),
    // the totals are nice to have, don't fail the whole tab over them
    service.stats(username).catch(() => null)
  ])

  let list = recent
  if (now?.nowPlaying && !sameTrack(now, recent[0])) {
    // spotify knows better than a scrobbler that might be lagging behind
    list = [now, ...recent.filter((track) => !track.nowPlaying)].slice(0, 10)
  }
  return { now: now ?? recent[0] ?? null, recent: list, stats }
}

export function top(type) {
  if (!TOP_TYPES.includes(type)) return null
  const { service, username, period } = requireService()
  return service.top(username, type, period)
}
