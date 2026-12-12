import { cached } from '../cache.js'
import { getJson } from './shared.js'

// lanyard also reports what you're playing on spotify, as long as spotify is
// connected to your discord and shown on your profile. it's instant and needs no key

export function spotifyNowPlaying(discordId) {
  return cached(`spotify:${discordId}`, 10, async () => {
    const { body } = await getJson(`https://api.lanyard.rest/v1/users/${discordId}`).catch(() => ({ body: null }))
    const spotify = body?.success && body.data.listening_to_spotify ? body.data.spotify : null
    if (!spotify) return null

    return {
      title: spotify.song ?? 'unknown track',
      // lanyard joins multiple artists with semicolons
      artist: (spotify.artist ?? '').replaceAll('; ', ', '),
      album: spotify.album || null,
      image: spotify.album_art_url ?? null,
      url: spotify.track_id ? `https://open.spotify.com/track/${spotify.track_id}` : 'https://open.spotify.com',
      nowPlaying: true,
      playedAt: null
    }
  })
}
