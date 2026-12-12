const escapes: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}

export function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => escapes[ch])
}

export function $<T extends Element = HTMLElement>(selector: string, scope: ParentNode = document) {
  return scope.querySelector<T & Element>(selector)
}

export function compact(n: number): string {
  if (n < 1000) return String(n)
  const units = [
    [1e9, 'b'],
    [1e6, 'm'],
    [1e3, 'k']
  ] as const
  for (const [i, [size, suffix]] of units.entries()) {
    if (n < size) continue
    const value = n / size
    const text = value >= 100 ? String(Math.round(value)) : value.toFixed(1).replace(/\.0$/, '')
    // 999950 would round to "1000k", show it as "1m" instead
    if (Number(text) >= 1000 && i > 0) return `1${units[i - 1][1]}`
    return `${text}${suffix}`
  }
  return String(n)
}

export function timeAgo(ms: number): string {
  const seconds = Math.max(0, Math.round((Date.now() - ms) / 1000))
  if (seconds < 45) return 'just now'

  const steps = [
    [60, 'm'],
    [60 * 60, 'h'],
    [60 * 60 * 24, 'd'],
    [60 * 60 * 24 * 30, 'mo'],
    [60 * 60 * 24 * 365, 'y']
  ] as const

  let label = ''
  for (const [size, suffix] of steps) {
    if (seconds >= size) label = `${Math.floor(seconds / size)}${suffix} ago`
  }
  return label || '1m ago'
}

export function formatDate(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(`${iso}T12:00:00`)
  return date.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' }).toLowerCase()
}

export function isExternal(href: string): boolean {
  return /^(https?:)?\/\//.test(href) || href.startsWith('mailto:')
}

export function linkAttrs(href: string): string {
  return isExternal(href) ? `href="${esc(href)}" target="_blank" rel="noopener"` : `href="${esc(href)}" data-link`
}

export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function reducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
