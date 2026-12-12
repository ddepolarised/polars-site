import { api } from '../api'
import { isStatic } from '../paths'
import { spotifyNow } from './presence'
import { icon } from '../icons'
import type { Track } from '../types'
import { esc, timeAgo } from '../util'

export function bars(playing: boolean) {
  return `<span class="bars${playing ? ' is-playing' : ''}" aria-hidden="true">${'<i></i>'.repeat(5)}</span>`
}

const emptyCover = () => `<span class="cover-empty">${icon('music')}</span>`

export function cover(src: string | null, alt = '') {
  return src ? `<img class="cover" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async" />` : emptyCover()
}

// swap dead artwork links for the placeholder instead of a broken image icon
document.addEventListener(
  'error',
  (event) => {
    const img = event.target
    if (img instanceof HTMLImageElement && img.classList.contains('cover')) img.outerHTML = emptyCover()
  },
  true
)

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
  let shown = ''

  const load = async () => {
    if (shown && document.hidden) return
    try {
      let { track } = await api<{ track: Track | null }>('/music/now')
      if (isStatic) track = (await spotifyNow()) ?? track
      if (signal.aborted) return
      if (!track) {
        card.hidden = true
        return
      }
      card.hidden = false
      // rebuilding the same card would restart the spinning record, so only do it when something changed
      const html = cardHtml(track)
      if (html === shown) return
      shown = html
      card.classList.remove('is-loading')
      card.classList.toggle('is-playing', track.nowPlaying)
      card.innerHTML = html
      card.setAttribute('aria-label', `${track.nowPlaying ? 'listening to' : 'last played'} ${track.title} by ${track.artist}`)
    } catch {
      if (!signal.aborted && card.classList.contains('is-loading')) card.hidden = true
    }
  }

  load()
  const timer = setInterval(load, 20_000)
  signal.addEventListener('abort', () => clearInterval(timer))
}
