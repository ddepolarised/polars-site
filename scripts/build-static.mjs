// builds the site as plain files for github pages or any other static host
// every api answer gets saved as json, so music is only as fresh as the last build
// the github action in .github/workflows/pages.yml runs this every half hour
//
// BASE_PATH  the folder the site lives in, like /polars-site/ (defaults to /)
// SITE_URL   where it's already published. if listenbrainz won't answer during a build
//            the music from the last build gets reused instead of going blank

import fs from 'node:fs'
import path from 'node:path'
import { build } from 'vite'
import { root, getConfig, publicConfig } from '../server/config.js'
import * as content from '../server/content.js'
import { iconSvg } from '../server/icons.js'
import { musicInfo, nowPlaying, overview, top } from '../server/music/index.js'

const base = `/${(process.env.BASE_PATH ?? '/').replace(/^\/+|\/+$/g, '')}/`.replace('//', '/')
const siteUrl = process.env.SITE_URL?.replace(/\/+$/, '')
const dist = path.join(root, 'dist')

process.env.VITE_STATIC = '1'
await build({ root, base, logLevel: 'warn' })

// avatar, covers and links to /media/ need the folder in front of them too
const withBase = (value) => {
  if (typeof value === 'string') return value.replace(/(^|["'(=\s])\/media\//g, `$1${base}media/`)
  if (Array.isArray(value)) return value.map(withBase)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withBase(v)]))
  return value
}

function save(file, data) {
  const target = path.join(dist, 'api', `${file}.json`)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, JSON.stringify(withBase(data)))
}

async function previous(file) {
  if (!siteUrl) return null
  try {
    const res = await fetch(`${siteUrl}/api/${file}.json`, { signal: AbortSignal.timeout(10_000) })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

// a snapshot can't really be "playing now" half an hour later
function settle(track, builtAt) {
  return track?.nowPlaying ? { ...track, nowPlaying: false, playedAt: track.playedAt ?? builtAt } : track
}

async function music(file, load, empty) {
  try {
    save(file, await load())
  } catch (err) {
    const old = await previous(file)
    console.warn(`  ${file}: ${err.message}, ${old ? 'kept the last build\'s copy' : 'left it empty'}`)
    save(file, old ?? empty)
  }
}

const [projects, posts, pages] = await Promise.all([content.projects(), content.journal(), content.pages()])
const config = publicConfig()
const info = musicInfo()

save('site', {
  ...config,
  // nothing to count views with when there's no server
  home: { ...config.home, views: false },
  music: info,
  sections: { projects: projects.length > 0, journal: posts.length > 0, more: pages.length > 0 }
})
save('projects', projects)
save('journal', posts)
save('pages', pages)
for (const post of posts) save(`journal/${post.slug}`, await content.post(post.slug))
for (const page of pages) save(`pages/${page.slug}`, await content.page(page.slug))

if (info.enabled || info.nowPlaying) {
  const builtAt = Date.now()
  await music('music/now', async () => ({ track: settle(await nowPlaying(), builtAt) }), { track: null })
}
if (info.enabled) {
  const builtAt = Date.now()
  await music(
    'music/overview',
    async () => {
      const data = await overview()
      return { ...data, now: settle(data.now, builtAt), recent: data.recent.map((track) => settle(track, builtAt)) }
    },
    { now: null, recent: [], stats: null }
  )
  for (const type of ['albums', 'artists', 'tracks']) {
    await music(`music/top/${type}`, () => top(type), { label: info.periodLabel ?? '', items: [] })
  }
}

// brand icons for your links and the project tags
const iconDir = path.join(dist, 'api', 'icon')
fs.mkdirSync(iconDir, { recursive: true })
const iconNames = [
  ...config.socials.map((social) => social.icon),
  ...projects.flatMap((project) => (project.tags ?? []).map((tag) => (typeof tag === 'string' ? tag : (tag.icon ?? tag.name))))
]
for (const name of new Set(iconNames)) {
  if (!name || /[\\/:*?"<>|]/.test(name)) continue
  fs.writeFileSync(path.join(iconDir, `${name}.svg`), iconSvg(name))
}

// your own images
const mediaDir = path.join(root, 'content', 'media')
if (fs.existsSync(mediaDir)) {
  fs.cpSync(mediaDir, path.join(dist, 'media'), { recursive: true, filter: (file) => !file.endsWith('.gitkeep') })
}

// tab icon. the server picks it at request time, here it has to be written into the page
const favicon = getConfig().profile.favicon ?? ''
const faviconHref = /^https?:\/\//.test(favicon) ? favicon : favicon.startsWith('/media/') ? withBase(favicon) : `${base}favicon.svg`
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8').replace('href="/favicon"', `href="${faviconHref}"`)
fs.writeFileSync(path.join(dist, 'index.html'), html)
// github pages shows 404.html for any address it doesn't know, which lets the app pick the page
fs.writeFileSync(path.join(dist, '404.html'), html)
// stops github pages from running jekyll over everything
fs.writeFileSync(path.join(dist, '.nojekyll'), '')

console.log(`  static site written to dist (base ${base})`)
process.exit(0)
