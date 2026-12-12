import { base, toAppPath } from './paths'
import { reducedMotion, sleep } from './util'

export interface ViewContext {
  params: Record<string, string>
  signal: AbortSignal
}

export type View = (root: HTMLElement, ctx: ViewContext) => void | Promise<void>

interface Route {
  pattern: RegExp
  keys: string[]
  view: View
}

const routes: Route[] = []
let fallback: View | null = null
let current: AbortController | null = null
const listeners: ((path: string) => void)[] = []
let outlet: HTMLElement

export function addRoute(path: string, view: View) {
  const keys: string[] = []
  const source = path.replace(/:(\w+)/g, (_, key) => {
    keys.push(key)
    return '([^/]+)'
  })
  routes.push({ pattern: new RegExp(`^${source}/?$`), keys, view })
}

export function setFallback(view: View) {
  fallback = view
}

export function onNavigate(fn: (path: string) => void) {
  listeners.push(fn)
}

function match(path: string) {
  for (const route of routes) {
    const result = route.pattern.exec(path)
    if (!result) continue
    const params: Record<string, string> = {}
    try {
      route.keys.forEach((key, i) => (params[key] = decodeURIComponent(result[i + 1])))
    } catch {
      // a mangled url like /journal/%E0 can't be decoded, treat it as missing
      break
    }
    return { view: route.view, params }
  }
  return fallback ? { view: fallback, params: {} } : null
}

async function render(path: string, animate: boolean, scrollTo = 0) {
  current?.abort()
  const controller = new AbortController()
  current = controller

  listeners.forEach((fn) => fn(path))

  const found = match(path)
  if (!found) return

  if (animate && !reducedMotion() && outlet.childElementCount) {
    outlet.classList.add('is-leaving')
    await sleep(140)
    if (controller.signal.aborted) return
  }

  const view = document.createElement('div')
  view.className = 'view'
  outlet.replaceChildren(view)
  outlet.classList.remove('is-leaving')
  window.scrollTo({ top: 0 })

  try {
    await found.view(view, { params: found.params, signal: controller.signal })
  } catch (err) {
    if (controller.signal.aborted) return
    console.error(err)
    view.innerHTML = '<p class="empty">something went wrong loading this page</p>'
    return
  }
  if (controller.signal.aborted) return

  // after the content is in, jump to a #section or back to where the visitor was
  const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)))
  if (target) target.scrollIntoView()
  else if (scrollTo) window.scrollTo({ top: scrollTo })
}

function rememberScroll() {
  history.replaceState({ ...history.state, scroll: window.scrollY }, '')
}

export function navigate(href: string) {
  const url = new URL(href, location.origin)
  const path = toAppPath(url.pathname)
  if (path === toAppPath(location.pathname) && url.search === location.search) return
  rememberScroll()
  history.pushState(null, '', base + (path === '/' && base ? '/' : path) + url.search + url.hash)
  render(path, true)
}

export function startRouter(root: HTMLElement) {
  outlet = root
  history.scrollRestoration = 'manual'

  document.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]')
    if (!link || event.defaultPrevented || event.button !== 0) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (link.target || link.hasAttribute('download') || link.origin !== location.origin) return
    // files and the api should load normally
    const path = toAppPath(link.pathname)
    if (/^\/(api|media)\//.test(path) || /\.\w+$/.test(path)) return
    // a #link on the same page is left to the browser
    if (link.hash && link.pathname === location.pathname && link.search === location.search) return

    event.preventDefault()
    navigate(link.href)
  })

  window.addEventListener('popstate', () => render(toAppPath(location.pathname), true, history.state?.scroll ?? 0))
  render(toAppPath(location.pathname), false)
}
