import { ApiError, apiCached } from '../api'
import { icon } from '../icons'
import type { View } from '../router'
import type { Post, PostMeta } from '../types'
import { getSite } from '../site'
import { esc, formatDate } from '../util'

// posts without a cover get a little generated title card instead
function thumb(post: PostMeta) {
  if (post.cover) return `<img src="${esc(post.cover)}" alt="" loading="lazy" />`
  return `
    <span class="thumb-card" aria-hidden="true">
      <b>${esc(post.title)}</b>
      <span>${esc(post.summary)}</span>
    </span>`
}

function meta(post: PostMeta) {
  return [formatDate(post.date), `${post.minutes} min read`].filter(Boolean).join('<i>·</i>')
}

export const journalView: View = async (root, { signal }) => {
  root.innerHTML = `
    <section class="journal">
      <header class="page-head rise" style="--i: 0">
        <h1>journal</h1>
        ${getSite().subtitles.journal ? `<p>${esc(getSite().subtitles.journal)}</p>` : ''}
      </header>
      <div class="post-list"><div class="post-row card skeleton"></div><div class="post-row card skeleton"></div></div>
    </section>
  `

  const list = root.querySelector('.post-list')!
  let posts: PostMeta[]
  try {
    posts = await apiCached<PostMeta[]>('/journal', 60_000)
  } catch {
    if (!signal.aborted) list.innerHTML = `<p class="empty">couldn't load the journal</p>`
    return
  }
  if (signal.aborted) return

  if (!posts.length) {
    list.innerHTML = `<p class="empty">nothing here yet</p>`
    return
  }

  list.innerHTML = posts
    .map(
      (post, i) => `
    <a class="post-row card rise" style="--i: ${i + 1}" href="/journal/${esc(post.slug)}" data-link>
      <span class="post-thumb">${thumb(post)}</span>
      <span class="post-text">
        <small>${meta(post)}</small>
        <strong>${esc(post.title)}</strong>
        <span>${esc(post.summary)}</span>
      </span>
    </a>`
    )
    .join('')
}

export const postView: View = async (root, { params, signal }) => {
  root.innerHTML = `<article class="post"><span class="skeleton line"></span><span class="skeleton line short"></span></article>`

  let post: Post
  try {
    post = await apiCached<Post>(`/journal/${encodeURIComponent(params.slug)}`, 60_000)
  } catch (err) {
    if (signal.aborted) return
    const missing = err instanceof ApiError && err.status === 404
    root.innerHTML = `
      <article class="post">
        <a class="back" href="/journal" data-link>${icon('arrow-left')} journal</a>
        <p class="empty">${missing ? "that post doesn't exist (anymore?)" : "couldn't load this post"}</p>
      </article>`
    return
  }
  if (signal.aborted) return

  document.title = `${post.title} · journal`

  root.innerHTML = `
    <article class="post">
      <a class="back rise" style="--i: 0" href="/journal" data-link>${icon('arrow-left')} journal</a>
      <header class="rise" style="--i: 1">
        <small>${meta(post)}</small>
        <h1>${esc(post.title)}</h1>
        ${post.summary ? `<p class="post-summary">${esc(post.summary)}</p>` : ''}
        ${post.tags.length ? `<ul class="post-tags">${post.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      </header>
      ${post.cover ? `<img class="post-cover rise" style="--i: 2" src="${esc(post.cover)}" alt="" />` : ''}
      <div class="prose rise" style="--i: 2">${post.html}</div>
    </article>
  `
}
