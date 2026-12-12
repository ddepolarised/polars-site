import { api } from '../api'
import { icon } from '../icons'
import type { Track } from '../types'
import { esc, timeAgo } from '../util'

export function bars(playing: boolean) {
  return `<span class="bars${playing ? ' is-playing' : ''}" aria-hidden="true">${'<i></i>'.repeat(5)}</span>`
}

export function cover(src: string | null, alt = '') {
  return src
    ? `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async" />`
    : `<span class="cover-empty">${icon('music')}</span>`
}

function cardHtml(track: Track) {
  const when = track.nowPlaying ? 'now playing' : track.playedAt ? `last played · ${timeAgo(track.playedAt)}` : ''
  return `
    <div class="np-art">
      <span class="np-disc" aria-hidden="true"></span>
      <span class="np-cover">${cover(track.image, track.album ?? track.title)}</span>
      <span class="np-badge">${icon('expand')}</span>
    </div>
    <div class="np-text">
      <strong>${esc(track.title)}</strong>
      <span>${esc(track.artist)}</span>
    </div>
    <div class="np-meta">
      ${bars(track.nowPlaying)}
      <small>${esc(when)}</small>
    </div>
  `
}

export function mountNowPlaying(card: HTMLElement, signal: AbortSignal) {
  const load = async () => {
    try {
      const track = await api<Track | null>('/music/now')
      if (signal.aborted) return
      if (!track) {
        card.hidden = true
        return
      }
      card.hidden = false
      card.classList.remove('is-loading')
      card.classList.toggle('is-playing', track.nowPlaying)
      card.innerHTML = cardHtml(track)
      card.setAttribute('aria-label', `${track.nowPlaying ? 'listening to' : 'last played'} ${track.title} by ${track.artist}`)
    } catch {
      if (!signal.aborted && card.classList.contains('is-loading')) card.hidden = true
    }
  }

  load()
  const timer = setInterval(load, 20_000)
  signal.addEventListener('abort', () => clearInterval(timer))
}
