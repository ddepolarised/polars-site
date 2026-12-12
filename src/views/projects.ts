import { apiCached } from '../api'
import { brand, icon } from '../icons'
import type { View } from '../router'
import type { Project, Stat } from '../types'
import { $, esc } from '../util'

function slideHtml(project: Project, i: number) {
  const media = project.image
    ? `<img src="${esc(project.image)}" alt="" ${i > 0 ? 'loading="lazy"' : ''} draggable="false" />`
    : `<span class="slide-fallback" aria-hidden="true"><span>${esc(project.name.charAt(0))}</span></span>`

  const tag = project.url ? 'a' : 'div'
  const attrs = project.url ? `href="${esc(project.url)}" target="_blank" rel="noopener"` : ''

  return `
    <${tag} class="slide" ${attrs} role="group" aria-roledescription="slide" aria-label="${esc(project.name)}" draggable="false">
      ${media}
      <span class="slide-shade"></span>
      <span class="slide-info">
        <span>
          <strong>${esc(project.name)}</strong>
          ${project.years ? `<small>${esc(project.years)}</small>` : ''}
        </span>
        ${
          project.highlight
            ? `<span class="slide-highlight"><b>${esc(project.highlight.value)}</b><small>${esc(project.highlight.label)}</small></span>`
            : ''
        }
      </span>
    </${tag}>`
}

function statList(stats: Stat[]) {
  return stats.map((stat) => `<div class="stat"><b>${esc(stat.value)}</b><span>${esc(stat.label)}</span></div>`).join('')
}

function detailHtml(project: Project) {
  const stats = project.stats ?? []
  const shown = stats.slice(0, 2)
  const hidden = stats.slice(2)
  const tags = (project.tags ?? []).map((tag) => (typeof tag === 'string' ? { name: tag, icon: tag } : tag))

  return `
    ${project.description ? `<p class="project-desc">${esc(project.description)}</p>` : ''}
    ${shown.length ? `<div class="stats">${statList(shown)}</div>` : ''}
    ${
      hidden.length
        ? `<div class="stats more-stats" hidden>${statList(hidden)}</div>
           <button class="button button-small toggle-stats" aria-expanded="false">
             <span>show more stats</span>${icon('chevron-down', 'icon icon-end')}
           </button>`
        : ''
    }
    ${
      tags.length
        ? `<ul class="tags">${tags.map((tag) => `<li>${brand(tag.icon ?? tag.name)}${esc(tag.name)}</li>`).join('')}</ul>`
        : ''
    }
  `
}

export const projectsView: View = async (root, { signal }) => {
  root.innerHTML = `<section class="projects"><div class="carousel skeleton"></div></section>`

  let projects: Project[]
  try {
    projects = await apiCached<Project[]>('/projects', 60_000)
  } catch {
    root.innerHTML = `<section class="projects"><p class="empty">couldn't load projects</p></section>`
    return
  }
  if (signal.aborted) return

  if (!projects.length) {
    root.innerHTML = `<section class="projects"><p class="empty">nothing here yet</p></section>`
    return
  }

  root.innerHTML = `
    <section class="projects">
      <div class="carousel rise" style="--i: 0" role="region" aria-roledescription="carousel" aria-label="projects">
        <div class="carousel-track">${projects.map(slideHtml).join('')}</div>
      </div>
      <div class="carousel-controls rise" style="--i: 1"${projects.length < 2 ? ' hidden' : ''}>
        <button class="round-button prev" aria-label="previous project">${icon('chevron-left')}</button>
        <div class="dots">${projects.map((p, i) => `<button aria-label="${esc(p.name)}" data-index="${i}"></button>`).join('')}</div>
        <button class="round-button next" aria-label="next project">${icon('chevron-right')}</button>
      </div>
      <div class="project-detail rise" style="--i: 2" aria-live="polite"></div>
    </section>
  `

  const carousel = $('.carousel', root)!
  const track = $('.carousel-track', root)!
  const detail = $('.project-detail', root)!
  const dots = [...root.querySelectorAll<HTMLButtonElement>('.dots button')]
  const slides = [...track.children] as HTMLElement[]
  let index = 0
  let swapTimer = 0

  signal.addEventListener('abort', () => clearTimeout(swapTimer))

  const show = (next: number, first = false) => {
    index = (next + projects.length) % projects.length
    track.style.transform = `translateX(${-index * 100}%)`
    dots.forEach((dot, i) => {
      dot.classList.toggle('is-active', i === index)
      if (i === index) dot.setAttribute('aria-current', 'true')
      else dot.removeAttribute('aria-current')
    })
    // hidden slides stay out of the tab order, otherwise focusing one scrolls the carousel sideways
    slides.forEach((slide, i) => (slide.inert = i !== index))

    clearTimeout(swapTimer)
    if (first) {
      detail.innerHTML = detailHtml(projects[index])
      detail.classList.remove('is-swapping')
      return
    }
    detail.classList.add('is-swapping')
    swapTimer = window.setTimeout(() => {
      detail.innerHTML = detailHtml(projects[index])
      detail.classList.remove('is-swapping')
    }, 150)
  }

  $('.prev', root)!.addEventListener('click', () => show(index - 1))
  $('.next', root)!.addEventListener('click', () => show(index + 1))
  dots.forEach((dot) => dot.addEventListener('click', () => show(Number(dot.dataset.index))))

  detail.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('.toggle-stats')
    if (!button) return
    const extra = $('.more-stats', detail)!
    const open = extra.hidden
    extra.hidden = !open
    button.setAttribute('aria-expanded', String(open))
    button.querySelector('span')!.textContent = open ? 'show fewer stats' : 'show more stats'
  })

  const onKey = (event: KeyboardEvent) => {
    if (projects.length < 2 || event.altKey || event.ctrlKey || event.metaKey) return
    if ((event.target as Element).closest('input, textarea, select, [contenteditable]')) return
    if (event.key === 'ArrowLeft') show(index - 1)
    if (event.key === 'ArrowRight') show(index + 1)
  }
  document.addEventListener('keydown', onKey)
  signal.addEventListener('abort', () => document.removeEventListener('keydown', onKey))

  // swipe on touch screens, and drag with a mouse too
  let startX = 0
  let dragging = false
  let moved = false

  carousel.addEventListener('dragstart', (event) => event.preventDefault())

  carousel.addEventListener('pointerdown', (event) => {
    if (projects.length < 2) return
    startX = event.clientX
    dragging = true
    moved = false
    track.classList.add('is-dragging')
  })

  carousel.addEventListener('pointermove', (event) => {
    if (!dragging) return
    const dx = event.clientX - startX
    if (Math.abs(dx) > 6) moved = true
    track.style.transform = `translateX(calc(${-index * 100}% + ${dx}px))`
  })

  const endDrag = (event: PointerEvent) => {
    if (!dragging) return
    dragging = false
    track.classList.remove('is-dragging')
    const dx = event.clientX - startX
    const threshold = carousel.offsetWidth * 0.18
    if (dx > threshold) show(index - 1)
    else if (dx < -threshold) show(index + 1)
    else track.style.transform = `translateX(${-index * 100}%)`
  }

  carousel.addEventListener('pointerup', endDrag)
  carousel.addEventListener('pointercancel', endDrag)
  carousel.addEventListener('pointerleave', endDrag)

  // a drag shouldn't count as clicking the link underneath
  carousel.addEventListener(
    'click',
    (event) => {
      if (moved) {
        event.preventDefault()
        moved = false
      }
    },
    true
  )

  show(0, true)
}
