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
    route.keys.forEach((key, i) => (params[key] = decodeURIComponent(result[i + 1])))
    return { view: route.view, params }
  }
  return fallback ? { view: fallback, params: {} } : null
}

async function render(path: string, animate: boolean) {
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

  await found.view(view, { params: found.params, signal: controller.signal })
}

export function navigate(href: string) {
  const url = new URL(href, location.origin)
  if (url.pathname === location.pathname && url.search === location.search) return
  history.pushState(null, '', url)
  render(url.pathname, true)
}

export function startRouter(root: HTMLElement) {
  outlet = root

  document.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]')
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
    if (link.target || link.hasAttribute('download') || link.origin !== location.origin) return
    // files and the api should load normally
    if (/^\/(api|media)\//.test(link.pathname) || /\.\w+$/.test(link.pathname)) return

    event.preventDefault()
    navigate(link.href)
  })

  window.addEventListener('popstate', () => render(location.pathname, true))
  render(location.pathname, false)
}
