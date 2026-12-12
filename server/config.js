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
let loadedKey = ''

const mtime = (file) => (fs.existsSync(file) ? fs.statSync(file).mtimeMs : 0)

// re-read the files when either changes so edits show up without a restart
export function getConfig() {
  const key = `${mtime(examplePath)}:${mtime(configPath)}`
  if (current && key === loadedKey) return current

  try {
    const defaults = readJson(examplePath)
    current = fs.existsSync(configPath) ? merge(defaults, readJson(configPath)) : defaults
  } catch (err) {
    // a half saved or broken file shouldn't take the site down, keep the last good one
    if (!current) throw err
    console.error(`site.config.json has a problem, still using the old settings: ${err.message}`)
  }
  loadedKey = key
  return current
}

// the bits the browser is allowed to see
export function publicConfig() {
  const config = getConfig()
  return {
    profile: config.profile,
    home: config.home,
    discord: { userId: config.discord.userId || null },
    socials: config.socials,
    subtitles: config.subtitles,
    theme: config.theme
  }
}
