import { ApiError, apiCached } from '../api'
import { icon } from '../icons'
import { getSite } from '../site'
import type { View } from '../router'
import type { Page, PageMeta } from '../types'
import { esc } from '../util'
import { socialIcon } from './home'

export const moreView: View = async (root, { signal }) => {
  root.innerHTML = `
    <section class="more">
      <header class="page-head rise" style="--i: 0">
        <h1>more</h1>
        ${getSite().subtitles.more ? `<p>${esc(getSite().subtitles.more)}</p>` : ''}
      </header>
      <div class="tiles"></div>
    </section>
  `

  const tiles = root.querySelector('.tiles')!
  let pages: PageMeta[]
  try {
    pages = await apiCached<PageMeta[]>('/pages', 60_000)
  } catch {
    if (!signal.aborted) tiles.innerHTML = `<p class="empty">couldn't load this page</p>`
    return
  }
  if (signal.aborted) return

  if (!pages.length) {
    tiles.innerHTML = `<p class="empty">nothing here yet</p>`
    return
  }

  tiles.innerHTML = pages
    .map(
      (page, i) => `
    <a class="tile-link card rise${page.wide ? ' is-wide' : ''}" style="--i: ${i + 1}" href="/more/${esc(page.slug)}" data-link>
      <span class="tile-art">${icon(page.icon, 'icon tile-icon')}</span>
      <strong>${esc(page.title)}</strong>
      ${page.subtitle ? `<span>${esc(page.subtitle)}</span>` : ''}
    </a>`
    )
    .join('')
}

function socialsHtml() {
  const { socials } = getSite()
  if (!socials.length) return ''
  return `
    <ul class="social-list">
      ${socials
        .map(
          (social) => `
        <li>
          <a class="card" href="${esc(social.url)}" target="_blank" rel="noopener me">
            ${socialIcon(social)}
            <span>${esc(social.label)}</span>
            ${icon('arrow-right', 'icon icon-end')}
          </a>
        </li>`
        )
        .join('')}
    </ul>`
}

export const pageView: View = async (root, { params, signal }) => {
  root.innerHTML = `<article class="post"><span class="skeleton line"></span><span class="skeleton line short"></span></article>`

  let page: Page
  try {
    page = await apiCached<Page>(`/pages/${encodeURIComponent(params.slug)}`, 60_000)
  } catch (err) {
    if (signal.aborted) return
    const missing = err instanceof ApiError && err.status === 404
    root.innerHTML = `
      <article class="post">
        <a class="back" href="/more" data-link>${icon('arrow-left')} more</a>
        <p class="empty">${missing ? 'nothing lives here' : "couldn't load this page"}</p>
      </article>`
    return
  }
  if (signal.aborted) return

  document.title = `${page.title} · more`

  root.innerHTML = `
    <article class="post">
      <a class="back rise" style="--i: 0" href="/more" data-link>${icon('arrow-left')} more</a>
      <header class="rise" style="--i: 1">
        <h1>${esc(page.title)}</h1>
        ${page.subtitle ? `<p class="post-summary">${esc(page.subtitle)}</p>` : ''}
      </header>
      ${page.socials ? `<div class="rise" style="--i: 2">${socialsHtml()}</div>` : ''}
      <div class="prose rise" style="--i: 2">${page.html}</div>
    </article>
  `
}
