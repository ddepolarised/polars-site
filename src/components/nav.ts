import { icon } from '../icons'
import { onNavigate } from '../router'
import { getSite } from '../site'

const tabs = [
  { path: '/', label: 'home', icon: 'home' },
  { path: '/music', label: 'music', icon: 'disc' },
  { path: '/projects', label: 'projects', icon: 'folder' },
  { path: '/journal', label: 'journal', icon: 'book' },
  { path: '/more', label: 'more', icon: 'dots' }
]

function activeTab(path: string) {
  const section = '/' + (path.split('/')[1] ?? '')
  return tabs.find((tab) => tab.path === section) ?? null
}

export function renderNav(nav: HTMLElement) {
  const { music, sections } = getSite()
  const visible = tabs.filter((tab) => {
    if (tab.path === '/music') return music.enabled
    if (tab.path === '/projects') return sections.projects
    if (tab.path === '/journal') return sections.journal
    if (tab.path === '/more') return sections.more
    return true
  })

  // a nav with just "home" in it is pointless
  nav.hidden = visible.length < 2

  nav.innerHTML = `
    <div class="nav-inner">
      <span class="nav-pill" aria-hidden="true"></span>
      ${visible
        .map(
          (tab) => `
        <a class="nav-link" href="${tab.path}" data-link data-path="${tab.path}">
          ${icon(tab.icon)}<span>${tab.label}</span>
        </a>`
        )
        .join('')}
    </div>
  `

  const pill = nav.querySelector<HTMLElement>('.nav-pill')!
  const links = [...nav.querySelectorAll<HTMLAnchorElement>('.nav-link')]
  let ready = false

  const movePill = () => {
    const active = links.find((link) => link.classList.contains('is-active'))
    if (!active) {
      pill.style.opacity = '0'
      return
    }
    pill.style.opacity = '1'
    pill.style.width = `${active.offsetWidth}px`
    pill.style.transform = `translateX(${active.offsetLeft}px)`
  }

  onNavigate((path) => {
    const tab = activeTab(path)
    links.forEach((link) => {
      const on = link.dataset.path === tab?.path
      link.classList.toggle('is-active', on)
      if (on) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    })
    movePill()

    // skip the slide on first paint so the pill doesn't fly in from the left
    if (!ready) {
      requestAnimationFrame(() => pill.classList.add('is-ready'))
      ready = true
    }
  })

  window.addEventListener('resize', movePill)
  document.fonts?.ready.then(movePill)
}
