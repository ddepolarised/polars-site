// discord status through lanyard (https://github.com/Phineas/lanyard)
// you have to be in their discord server for it to see you

import { getSite } from '../site'
import type { Track } from '../types'

interface LanyardUser {
  discord_status: 'online' | 'idle' | 'dnd' | 'offline'
  discord_user: { id: string; avatar: string | null }
  listening_to_spotify?: boolean
  spotify?: { song?: string; artist?: string; album?: string; album_art_url?: string; track_id?: string } | null
}

const labels = {
  online: 'online',
  idle: 'away',
  dnd: 'do not disturb',
  offline: 'offline'
}

let last: { at: number; data: LanyardUser | null } | null = null

async function fetchPresence(userId: string): Promise<LanyardUser | null> {
  if (last && Date.now() - last.at < 25_000) return last.data
  try {
    const res = await fetch(`https://api.lanyard.rest/v1/users/${userId}`)
    const body = await res.json()
    last = { at: Date.now(), data: body.success ? body.data : null }
  } catch {
    last = { at: Date.now(), data: null }
  }
  return last.data
}

// the static build has no server to ask what's playing, so it checks lanyard from the browser
export async function spotifyNow(): Promise<Track | null> {
  const { discord, music } = getSite()
  if (!music.spotify || !discord.userId) return null
  const data = await fetchPresence(discord.userId)
  const spotify = data?.listening_to_spotify ? data.spotify : null
  if (!spotify) return null
  return {
    title: spotify.song ?? 'unknown track',
    artist: (spotify.artist ?? '').replaceAll('; ', ', '),
    album: spotify.album || null,
    image: spotify.album_art_url ?? null,
    url: spotify.track_id ? `https://open.spotify.com/track/${spotify.track_id}` : 'https://open.spotify.com',
    nowPlaying: true,
    playedAt: null
  }
}

export function discordAvatar(user: LanyardUser['discord_user']) {
  if (!user.avatar) return null
  const ext = user.avatar.startsWith('a_') ? 'gif' : 'webp'
  return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=160`
}

export function watchPresence(
  userId: string,
  signal: AbortSignal,
  update: (status: keyof typeof labels, label: string, user: LanyardUser['discord_user']) => void
) {
  let ticked = false

  const tick = async () => {
    if (ticked && document.hidden) return
    ticked = true
    const data = await fetchPresence(userId)
    if (!data || signal.aborted) return
    update(data.discord_status, labels[data.discord_status], data.discord_user)
  }

  tick()
  const timer = setInterval(tick, 30_000)
  signal.addEventListener('abort', () => clearInterval(timer))
}
