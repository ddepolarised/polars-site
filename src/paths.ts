// on github pages the site lives under /repo-name/, everywhere else it's at the root
export const base = import.meta.env.BASE_URL.replace(/\/$/, '')

// the static build has no server behind it, the api answers are saved json files instead
export const isStatic = import.meta.env.VITE_STATIC === '1'

export function toAppPath(pathname: string) {
  if (!base || !pathname.startsWith(base)) return pathname
  return pathname.slice(base.length) || '/'
}

// the views write links like /music, this puts the folder in front of them when there is one
export function watchLinks(root: HTMLElement) {
  if (!base) return
  const fix = (node: ParentNode) => {
    for (const link of node.querySelectorAll<HTMLAnchorElement>('a[href^="/"]')) {
      const href = link.getAttribute('href')!
      if (href.startsWith('//') || href === base || href.startsWith(`${base}/`)) continue
      link.setAttribute('href', base + href)
    }
  }
  fix(root)
  new MutationObserver((changes) => {
    for (const change of changes) {
      for (const node of change.addedNodes) if (node instanceof Element) fix(node.parentElement ?? node)
    }
  }).observe(root, { childList: true, subtree: true })
}
