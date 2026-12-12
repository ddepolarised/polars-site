import type { Site } from './types'

let site: Site

export function setSite(value: Site) {
  site = value
}

export function getSite(): Site {
  return site
}
