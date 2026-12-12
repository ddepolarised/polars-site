import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { styleText } from 'node:util'
import { themes } from './themes.mjs'

const root = path.resolve(import.meta.dirname, '..')
const configPath = path.join(root, 'site.config.json')
const examplePath = path.join(root, 'site.config.example.json')
const envPath = path.join(root, '.env')
const mediaDir = path.join(root, 'content', 'media')

const rl = readline.createInterface({ input: process.stdin, output: process.stdout })

// queue lines ourselves so pasted or piped answers don't get dropped
const pending = []
const waiting = []
let inputClosed = false

rl.on('line', (line) => {
  const resolve = waiting.shift()
  if (resolve) resolve(line)
  else pending.push(line)
})

rl.on('close', () => {
  inputClosed = true
  waiting.splice(0).forEach((resolve) => resolve(null))
})

rl.on('SIGINT', () => {
  console.log('\n\nstopped, nothing was saved')
  process.exit(1)
})

async function question(text) {
  // with a real terminal let readline draw the prompt, otherwise backspace wipes the question
  if (process.stdin.isTTY) {
    rl.setPrompt(text)
    rl.prompt()
  } else {
    process.stdout.write(text)
  }
  const line = pending.length ? pending.shift() : inputClosed ? null : await new Promise((resolve) => waiting.push(resolve))
  if (line === null) {
    console.log('\n\ninput ended early, nothing was saved')
    process.exit(1)
  }
  if (!process.stdin.isTTY) process.stdout.write(`${line}\n`)
  return line
}

const dim = (text) => styleText('dim', text)
const accent = (text) => styleText('magenta', text)
const bold = (text) => styleText('bold', text)
const warn = (text) => styleText('yellow', text)
const good = (text) => styleText('green', text)

function heading(step, total, title) {
  console.log(`\n${accent(`[${step}/${total}]`)} ${bold(title)}`)
}

function hint(text) {
  console.log(dim(`  ${text}`))
}

async function ask(label, fallback = '', validate) {
  while (true) {
    const suffix = fallback ? dim(` (${fallback})`) : ''
    const answer = (await question(`  ${label}${suffix}: `)).trim()
    // a lone dash clears whatever was there before
    const value = answer === '-' ? '' : answer || fallback
    if (!validate) return value
    const problem = validate(value)
    if (!problem) return value
    console.log(warn(`  ${problem}`))
  }
}

async function confirm(label, fallback = true) {
  const answer = (await question(`  ${label} ${dim(fallback ? '(Y/n)' : '(y/N)')}: `)).trim().toLowerCase()
  if (!answer) return fallback
  return answer.startsWith('y')
}

function readEnv() {
  if (!fs.existsSync(envPath)) return {}
  const env = {}
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = /^\s*([\w.]+)\s*=\s*(.*?)\s*$/.exec(line)
    if (!match) continue
    const value = match[2]
    const quoted = /^(['"])(.*)\1$/.exec(value)
    // inline comments only count when the value isn't quoted
    env[match[1]] = quoted ? quoted[2] : value.replace(/\s+#.*$/, '')
  }
  return env
}

function writeEnv(env) {
  const lines = Object.entries(env).map(([key, value]) => {
    const text = String(value)
    return /[\s#"'=]/.test(text) ? `${key}="${text.replace(/"/g, '\\"')}"` : `${key}=${text}`
  })
  fs.writeFileSync(envPath, lines.join('\n') + '\n')
}

function mask(secret) {
  if (!secret) return ''
  return secret.length > 8 ? `${secret.slice(0, 4)}...${secret.slice(-4)}` : '****'
}

// dragging a file into the terminal wraps it in quotes
function unquote(value) {
  return value.replace(/^["']|["']$/g, '')
}

const isHex = (value) => /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)
const normaliseHex = (value) => (value.startsWith('#') ? value : `#${value}`).toLowerCase()

async function checkLastfm(username, key) {
  const query = new URLSearchParams({ method: 'user.getinfo', user: username, api_key: key, format: 'json' })
  try {
    const res = await fetch(`https://ws.audioscrobbler.com/2.0/?${query}`, { signal: AbortSignal.timeout(8000) })
    const body = await res.json()
    if (body.error) return { ok: false, message: body.message }
    return { ok: true, plays: Number(body.user.playcount) }
  } catch (err) {
    return { ok: false, message: `couldn't reach last.fm (${err.message})` }
  }
}

async function checkListenbrainz(username, token) {
  try {
    const url = `https://api.listenbrainz.org/1/user/${encodeURIComponent(username)}/listen-count`
    const headers = token ? { authorization: `Token ${token}` } : {}
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(8000) })
    if (res.status === 404) return { ok: false, message: 'no listenbrainz user with that name' }
    // sometimes listenbrainz answers with a "verifying your browser" page instead of data
    if (!res.headers.get('content-type')?.includes('json')) return { ok: true, listens: null }
    const body = await res.json()
    return { ok: true, listens: body.payload?.count ?? 0 }
  } catch (err) {
    return { ok: false, message: `couldn't reach listenbrainz (${err.message})` }
  }
}

// copies a file into content/media under a fresh name so browsers don't show a cached old one
// older copies are only removed once the config is saved, see cleanMedia
function copyMedia(file, name, allowed) {
  const ext = path.extname(file).toLowerCase()
  if (!allowed.includes(ext)) {
    throw new Error(`that file type isn't supported, use ${allowed.map((e) => e.slice(1)).join(', ')}`)
  }
  const source = path.resolve(file)
  if (path.dirname(source) === mediaDir) return `/media/${path.basename(source)}`

  fs.mkdirSync(mediaDir, { recursive: true })
  const fileName = `${name}-${Date.now().toString(36)}${ext}`
  fs.copyFileSync(source, path.join(mediaDir, fileName))
  return `/media/${fileName}`
}

// removes avatar and favicon files the config no longer points at
function cleanMedia(config) {
  if (!fs.existsSync(mediaDir)) return
  const inUse = new Set([config.profile.avatar, config.profile.favicon].map((value) => path.basename(value ?? '')))
  for (const file of fs.readdirSync(mediaDir)) {
    if (/^(avatar|favicon)(-[a-z0-9]+)?\.\w+$/.test(file) && !inUse.has(file)) fs.rmSync(path.join(mediaDir, file))
  }
}

// asks for an image that can be a link, a local file or one of the extra words in keep
async function askImage(label, current, name, allowed, keep = []) {
  while (true) {
    const answer = unquote(await ask(label, current))
    if (answer && fs.existsSync(answer) && fs.statSync(answer).isFile()) {
      try {
        const saved = copyMedia(answer, name, allowed)
        console.log(good('  copied to content/media'))
        return saved
      } catch (err) {
        console.log(warn(`  ${err.message}`))
        continue
      }
    }
    if (answer && !keep.includes(answer) && !/^(https?:\/\/|\/)/.test(answer)) {
      console.log(warn('  that doesn\'t look like a link or a file that exists'))
      continue
    }
    return answer
  }
}

const socialPrompts = [
  { key: 'github', label: 'github', ask: 'github username', url: (v) => `https://github.com/${v}` },
  { key: 'x', label: 'x', ask: 'x / twitter handle', url: (v) => `https://x.com/${v.replace(/^@/, '')}` },
  { key: 'instagram', label: 'instagram', ask: 'instagram handle', url: (v) => `https://instagram.com/${v.replace(/^@/, '')}` },
  { key: 'youtube', label: 'youtube', ask: 'youtube handle', url: (v) => `https://youtube.com/@${v.replace(/^@/, '')}` },
  { key: 'twitch', label: 'twitch', ask: 'twitch username', url: (v) => `https://twitch.tv/${v}` },
  { key: 'steam', label: 'steam', ask: 'steam profile link', url: (v) => v },
  { key: 'spotify', label: 'spotify', ask: 'spotify profile link', url: (v) => v },
  { key: 'mail', label: 'email', ask: 'email address', url: (v) => `mailto:${v}` }
]

async function main() {
  const existing = fs.existsSync(configPath)
  const config = JSON.parse(fs.readFileSync(existing ? configPath : examplePath, 'utf8'))
  const example = JSON.parse(fs.readFileSync(examplePath, 'utf8'))
  const env = readEnv()
  const fresh = !existing

  // configs from before the music section existed
  config.music ??= {
    ...example.music,
    service: config.lastfm ? 'lastfm' : example.music.service,
    username: config.lastfm?.username ?? ''
  }
  delete config.lastfm
  const total = 7

  console.log(`\n${bold('biolink setup')}`)
  console.log(dim(existing ? '  press enter to keep what\'s in brackets, or type - to clear it' : '  press enter to skip anything you don\'t want yet'))

  // profile
  heading(1, total, 'profile')
  config.profile.name = await ask('display name', config.profile.name, (v) => (v ? null : 'you need a name'))
  config.profile.handle = (await ask('handle, without the @', config.profile.handle)).replace(/^@/, '')
  config.profile.bio = await ask('short bio', config.profile.bio)

  hint('avatar can be an image link, a file on your pc, "discord" to use your discord pfp, or blank for initials')
  config.profile.avatar = await askImage('avatar', config.profile.avatar, 'avatar', ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif'], ['discord'])

  hint('the little icon in the browser tab. an .ico, .png or .svg file or a link, blank keeps the default')
  config.profile.favicon = await askImage('tab icon', config.profile.favicon ?? '', 'favicon', ['.ico', '.png', '.svg'])

  // discord
  heading(2, total, 'discord status')
  hint('shows a little online / idle / dnd dot on your avatar')
  hint('you need to join discord.gg/lanyard for this to work, then grab your user id')
  hint('(settings > advanced > developer mode, then right click yourself > copy user id)')
  config.discord.userId = await ask('discord user id, blank to skip', config.discord.userId, (v) =>
    !v || /^\d{17,20}$/.test(v) ? null : 'that should be a 17 to 20 digit number'
  )

  // music
  heading(3, total, 'music')
  hint('powers the music tab and the now playing card')
  console.log(`  ${accent('1')}  listenbrainz ${dim('(free, just needs a username)')}`)
  console.log(`  ${accent('2')}  last.fm ${dim('(needs last.fm pro for an api key)')}`)
  console.log(`  ${accent('3')}  none`)

  const serviceIndex = { listenbrainz: '1', lastfm: '2', none: '3' }
  const pickedService = await ask('pick one', serviceIndex[config.music.service] ?? '1', (v) =>
    ['1', '2', '3'].includes(v) ? null : 'pick 1, 2 or 3'
  )
  config.music.service = { 1: 'listenbrainz', 2: 'lastfm', 3: 'none' }[pickedService]

  if (config.music.service === 'listenbrainz') {
    hint('make an account at https://listenbrainz.org then get your listens into it:')
    hint('  connect spotify at https://listenbrainz.org/settings/music-services/details/')
    hint('  or import your last.fm history at https://listenbrainz.org/settings/import/')
    hint('  or use any scrobbler app that supports listenbrainz')

    hint('a token is optional. it makes listenbrainz less likely to block the site with a browser check')
    hint('find yours at https://listenbrainz.org/settings/')
    const token = await ask('listenbrainz token', env.LISTENBRAINZ_TOKEN ? mask(env.LISTENBRAINZ_TOKEN) : '')
    if (!token) env.LISTENBRAINZ_TOKEN = ''
    else if (token !== mask(env.LISTENBRAINZ_TOKEN)) env.LISTENBRAINZ_TOKEN = token

    while (true) {
      const username = await ask('listenbrainz username', config.music.username, (v) => (v ? null : 'you need a username'))
      process.stdout.write(dim('  checking with listenbrainz... '))
      const result = await checkListenbrainz(username, env.LISTENBRAINZ_TOKEN)
      config.music.username = username
      if (result.ok && result.listens === null) {
        console.log(warn('listenbrainz is busy so i couldn\'t check, saving it anyway'))
        break
      }
      if (result.ok) {
        console.log(good(`found you, ${result.listens.toLocaleString('en')} listens so far`))
        break
      }
      console.log(warn(result.message))
      if (!(await confirm('try again?'))) break
    }
  }

  if (config.music.service === 'lastfm') {
    hint('since december 2026 last.fm api keys only work on accounts with pro')
    hint('get a key at https://www.last.fm/api/account/create')
    config.music.username = await ask('last.fm username', config.music.username, (v) => (v ? null : 'you need a username'))

    while (true) {
      const current = env.LASTFM_API_KEY
      const answer = await ask('api key', current ? `keep ${mask(current)}` : '', (v) =>
        v ? null : 'last.fm needs a key'
      )
      const key = answer.startsWith('keep ') ? current : answer

      process.stdout.write(dim('  checking with last.fm... '))
      const result = await checkLastfm(config.music.username, key)
      env.LASTFM_API_KEY = key
      if (result.ok) {
        console.log(good(`looks good, ${result.plays.toLocaleString('en')} scrobbles`))
        break
      }
      console.log(warn(result.message))
      if (!(await confirm('try again?'))) break
    }
  }

  if (config.music.service !== 'none') {
    const periods = ['week', 'month', 'year', 'all_time']
    const current = periods.indexOf(config.music.period) + 1 || 2
    const period = await ask('top lists cover 1) a week 2) a month 3) a year 4) all time', String(current), (v) =>
      ['1', '2', '3', '4'].includes(v) ? null : 'pick 1 to 4'
    )
    config.music.period = periods[Number(period) - 1]
  }

  if (config.discord.userId) {
    hint('if spotify is connected to your discord, the now playing card can use it straight away')
    config.music.spotifyFromDiscord = await confirm('show spotify now playing from discord?', config.music.spotifyFromDiscord !== false)
  }

  // theme
  heading(4, total, 'colours')
  const names = Object.keys(themes)
  names.forEach((name, i) => console.log(`  ${accent(String(i + 1))}  ${themes[name].label}`))
  console.log(`  ${accent(String(names.length + 1))}  custom`)

  const currentIndex = names.indexOf(config.theme.preset)
  const pick = await ask(
    'pick one',
    String(currentIndex === -1 ? names.length + 1 : currentIndex + 1),
    (v) => (Number(v) >= 1 && Number(v) <= names.length + 1 ? null : `pick a number from 1 to ${names.length + 1}`)
  )
  const chosen = names[Number(pick) - 1]

  if (chosen) {
    config.theme = { ...config.theme, preset: chosen, colors: [...themes[chosen].colors], accent: themes[chosen].accent }
  } else {
    hint('four hex colours for the background gradient, lightest first, e.g. #ffffff')
    const colors = []
    for (let i = 0; i < 4; i++) {
      const value = await ask(`colour ${i + 1}`, config.theme.colors[i], (v) => (isHex(v) ? null : 'that isn\'t a hex colour'))
      colors.push(normaliseHex(value))
    }
    const accentColor = await ask('accent colour for buttons and highlights', config.theme.accent, (v) =>
      isHex(v) ? null : 'that isn\'t a hex colour'
    )
    config.theme = { ...config.theme, preset: 'custom', colors, accent: normaliseHex(accentColor) }
  }
  config.theme.motion = await confirm('animate the background?', config.theme.motion !== false)

  // home page
  heading(5, total, 'home page')
  const detected = Intl.DateTimeFormat().resolvedOptions().timeZone
  config.home.timezone = await ask('timezone for the clock', fresh ? detected : config.home.timezone, (v) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: v })
      return null
    } catch {
      return 'not a timezone i know, try something like Europe/London or America/New_York'
    }
  })
  config.home.hour12 = !(await confirm('24 hour clock?', !config.home.hour12))

  config.home.views = await confirm('show a view counter next to the clock?', config.home.views === true)

  // the commissions button only makes sense once there's a page for it to open
  const hasPage = fs.existsSync(path.join(root, 'content', 'pages', 'commissions.md'))
  const hasButton = config.home.buttons.some((b) => b.href === '/more/commissions')
  config.home.buttons = config.home.buttons.filter((b) => b.href !== '/more/commissions')
  if (hasPage && (await confirm('show a commissions button on the home page?', fresh || hasButton))) {
    config.home.buttons.unshift({ label: 'commissions', icon: 'briefcase', href: '/more/commissions' })
  }

  // socials
  heading(6, total, 'links')
  let keepLinks = false
  if (config.socials.length) {
    console.log(dim(`  you have ${config.socials.map((s) => s.label).join(', ')}`))
    keepLinks = await confirm('keep these and skip this step?')
  }
  if (!keepLinks) {
    hint('these show up as icons on the home page and on the contact page. blank skips one')
    const socials = []
    for (const social of socialPrompts) {
      const value = await ask(social.ask)
      if (value) socials.push({ label: social.label, url: /^https?:\/\//.test(value) ? value : social.url(value), icon: social.key })
    }
    if (config.discord.userId && (await confirm('add a link to your discord profile?'))) {
      socials.push({ label: 'discord', url: `https://discord.com/users/${config.discord.userId}`, icon: 'discord' })
    }
    config.socials = socials
  }

  // server
  heading(7, total, 'server')
  env.PORT = await ask('port to run on', env.PORT || '3000', (v) =>
    /^\d+$/.test(v) && Number(v) > 0 && Number(v) < 65536 ? null : 'that\'s not a valid port'
  )

  fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n')
  cleanMedia(config)
  writeEnv({ LISTENBRAINZ_TOKEN: '', LASTFM_API_KEY: '', PORT: '3000', ...env })

  console.log(`\n${good('saved')} ${dim('site.config.json and .env')}`)
  console.log(dim('  everything else (projects, journal posts, pages) lives in the content folder'))
  console.log(dim('  run setup.bat again whenever you want to change any of this\n'))
}

try {
  await main()
} finally {
  rl.close()
}
