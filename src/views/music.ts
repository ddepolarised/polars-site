import { ApiError, api, apiCached } from '../api'
import { icon } from '../icons'
import { getSite } from '../site'
import type { View } from '../router'
import type { MusicOverview, TopItem, Track } from '../types'
import { $, compact, esc, timeAgo } from '../util'
import { bars, cover } from '../components/nowplaying'
import { openLightbox } from '../components/lightbox'

const periodLabels: Record<string, string> = {
  '7day': 'the last 7 days',
  '1month': 'the last 30 days',
  '3month': 'the last 3 months',
  '6month': 'the last 6 months',
  '12month': 'the last year',
  overall: 'all time'
}

type TopType = 'albums' | 'artists' | 'tracks'

function heroHtml(track: Track) {
  return `
    <div class="music-hero-art">
      ${cover(track.image, track.album ?? track.title)}
      ${track.image ? `<button class="expand" aria-label="view cover">${icon('expand')}</button>` : ''}
    </div>
    <div class="music-hero-text">
      <a class="music-hero-title" href="${esc(track.url)}" target="_blank" rel="noopener">${esc(track.title)}</a>
      <p>${esc(track.artist)}</p>
      <small>${track.nowPlaying ? `${bars(true)} listening now` : track.playedAt ? timeAgo(track.playedAt) : ''}</small>
    </div>
  `
}

function statsHtml(stats: MusicOverview['stats']) {
  const items = [
    [stats.streams, 'streams'],
    [stats.tracks, 'tracks'],
    [stats.albums, 'albums'],
    [stats.artists, 'artists']
  ] as const
  return items.map(([n, label]) => `<span><b>${compact(n)}</b> ${label}</span>`).join('')
}

function recentHtml(tracks: Track[]) {
  return tracks
    .map(
      (track) => `
    <li>
      <a href="${esc(track.url)}" target="_blank" rel="noopener">
        <span class="thumb">${cover(track.image)}</span>
        <span class="recent-text">
          <strong>${esc(track.title)}</strong>
          <span>${esc(track.artist)}</span>
        </span>
        <small>${track.nowPlaying ? `${bars(true)} now` : track.playedAt ? timeAgo(track.playedAt) : ''}</small>
      </a>
    </li>`
    )
    .join('')
}

function gridHtml(items: TopItem[]) {
  if (!items.length) return '<p class="empty">nothing here yet</p>'
  return items
    .map(
      (item, i) => `
    <a class="tile tile-${i + 1}" href="${esc(item.url)}" target="_blank" rel="noopener" style="--i: ${i}">
      ${cover(item.image, item.name)}
      <span class="tile-text">
        <strong>${esc(item.name)}</strong>
        <span>${esc(item.sub)}</span>
      </span>
    </a>`
    )
    .join('')
}

function skeletonGrid() {
  return [1, 2, 3, 4].map((n) => `<span class="tile tile-${n} skeleton"></span>`).join('')
}

export const musicView: View = async (root, { signal }) => {
  const { music } = getSite()

  if (!music.enabled) {
    root.innerHTML = `
      <section class="music">
        <div class="notice card">
          ${icon('disc')}
          <p><b>last.fm isn't connected yet</b><br />run <code>setup.bat</code> and add your username and api key</p>
        </div>
      </section>`
    return
  }

  root.innerHTML = `
    <section class="music">
      <header class="music-hero rise" style="--i: 0">
        <div class="music-hero-art skeleton"></div>
        <div class="music-hero-text"><span class="skeleton line"></span><span class="skeleton line short"></span></div>
      </header>

      <div class="music-stats rise" style="--i: 1"></div>
      <p class="caption rise" style="--i: 1">all time · top lists from ${periodLabels[music.period] ?? periodLabels['1month']}</p>

      <div class="segmented rise" style="--i: 2" role="tablist">
        <button role="tab" data-type="albums" aria-selected="true">albums</button>
        <button role="tab" data-type="artists" aria-selected="false">artists</button>
        <button role="tab" data-type="tracks" aria-selected="false">tracks</button>
      </div>

      <div class="grid rise" style="--i: 3">${skeletonGrid()}</div>

      <h2 class="section-label rise" style="--i: 4">recently played</h2>
      <ul class="recent card rise" style="--i: 4"></ul>

      ${music.username ? `<a class="lastfm-link" href="https://www.last.fm/user/${encodeURIComponent(music.username)}" target="_blank" rel="noopener">more on last.fm ${icon('external')}</a>` : ''}
    </section>
  `

  const hero = $('.music-hero', root)!
  const grid = $('.grid', root)!
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('.segmented button')]
  let activeType: TopType = 'albums'

  hero.addEventListener('click', (event) => {
    if (!(event.target as Element).closest('.expand')) return
    const img = hero.querySelector('img')
    if (img) openLightbox(img.src, img.alt)
  })

  const loadGrid = async (type: TopType) => {
    activeType = type
    tabs.forEach((tab) => tab.setAttribute('aria-selected', String(tab.dataset.type === type)))
    grid.classList.add('is-busy')
    try {
      const items = await apiCached<TopItem[]>(`/music/top/${type}`, 5 * 60_000)
      if (signal.aborted || activeType !== type) return
      grid.innerHTML = gridHtml(items)
    } catch (err) {
      if (!signal.aborted) grid.innerHTML = `<p class="empty">${esc((err as Error).message)}</p>`
    } finally {
      grid.classList.remove('is-busy')
    }
  }

  tabs.forEach((tab) => tab.addEventListener('click', () => loadGrid(tab.dataset.type as TopType)))

  const loadOverview = async () => {
    try {
      const data = await api<MusicOverview>('/music/overview')
      if (signal.aborted) return
      const [first] = data.recent
      if (first) hero.innerHTML = heroHtml(first)
      $('.music-stats', root)!.innerHTML = statsHtml(data.stats)
      $('.recent', root)!.innerHTML = recentHtml(data.recent)
    } catch (err) {
      if (signal.aborted) return
      const message = err instanceof ApiError ? err.message : 'something went wrong'
      hero.innerHTML = `<p class="empty">couldn't load music: ${esc(message)}</p>`
    }
  }

  loadOverview()
  loadGrid('albums')

  const timer = setInterval(loadOverview, 30_000)
  signal.addEventListener('abort', () => clearInterval(timer))
}
