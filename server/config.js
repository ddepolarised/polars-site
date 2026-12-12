import fs from 'node:fs'
import path from 'node:path'

export const root = path.resolve(import.meta.dirname, '..')

const configPath = path.join(root, 'site.config.json')
const examplePath = path.join(root, 'site.config.example.json')

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

function merge(base, extra) {
  if (Array.isArray(base) || typeof base !== 'object' || base === null) {
    return extra === undefined ? base : extra
  }
  const out = { ...base }
  for (const [key, value] of Object.entries(extra ?? {})) {
    out[key] = key in base ? merge(base[key], value) : value
  }
  return out
}

let current = null
let loadedAt = 0

// re-read the file when it changes so edits show up without a restart
export function getConfig() {
  const file = fs.existsSync(configPath) ? configPath : examplePath
  const mtime = fs.statSync(file).mtimeMs

  if (!current || mtime !== loadedAt) {
    const defaults = readJson(examplePath)
    current = file === examplePath ? defaults : merge(defaults, readJson(file))
    loadedAt = mtime
  }
  return current
}

export function hasLastfm() {
  return Boolean(process.env.LASTFM_API_KEY && getConfig().lastfm.username)
}

// the bits the browser is allowed to see
export function publicConfig() {
  const config = getConfig()
  return {
    profile: config.profile,
    home: config.home,
    discord: { userId: config.discord.userId || null },
    music: {
      enabled: hasLastfm(),
      username: config.lastfm.username || null,
      period: config.lastfm.period
    },
    socials: config.socials,
    theme: config.theme
  }
}
