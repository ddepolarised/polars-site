import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { exec } from 'node:child_process'
import express from 'express'
import { root, getConfig, publicConfig } from './config.js'
import { MusicError, musicInfo, nowPlaying, overview, top } from './music/index.js'
import * as content from './content.js'
import { iconSvg } from './icons.js'
import { getViews, recordView } from './views.js'

if (fs.existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'))

const dev = process.argv.includes('--dev')
const port = Number(process.env.PORT) || 3000
const app = express()
const server = http.createServer(app)

app.disable('x-powered-by')
// by default only believe x-forwarded-for from a proxy on this machine, like nginx or caddy
// behind something else (a host's load balancer, cloudflare) set TRUST_PROXY in .env
const trustProxy = process.env.TRUST_PROXY
app.set('trust proxy', !trustProxy ? 'loopback' : /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy === 'true' || trustProxy)

if (!dev) {
  app.use((req, res, next) => {
    res.set({
      'content-security-policy':
        "default-src 'self'; img-src 'self' https: data:; connect-src 'self' https://api.lanyard.rest; " +
        "style-src 'self' 'unsafe-inline'; font-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin'
    })
    next()
  })
}

// wraps async handlers so a thrown error turns into a json response
const route = (handler) => async (req, res) => {
  try {
    const result = await handler(req, res)
    if (result === undefined) return
    if (result === null) return res.status(404).json({ error: 'not found' })
    res.json(result)
  } catch (err) {
    console.error(`[${req.method} ${req.path}]`, err.message)
    // music errors are written to be shown, anything else might leak file paths
    if (err instanceof MusicError) res.status(502).json({ error: err.message })
    else res.status(500).json({ error: 'something went wrong' })
  }
}

const api = express.Router()

api.use((req, res, next) => {
  res.set('cache-control', 'no-store')
  next()
})

api.get('/site', route(async () => {
  const [projects, posts, pages] = await Promise.all([content.projects(), content.journal(), content.pages()])
  return {
    ...publicConfig(),
    music: musicInfo(),
    // tabs with nothing in them get hidden from the nav
    sections: { projects: projects.length > 0, journal: posts.length > 0, more: pages.length > 0 }
  }
}))

// express turns a null response into a 404, so wrap it
api.get('/music/now', route(async () => ({ track: await nowPlaying() })))
api.get('/music/overview', route(() => overview()))
api.get('/music/top/:type', route((req) => top(req.params.type)))

const viewsEnabled = (req, res, next) => (getConfig().home.views ? next() : res.status(404).json({ error: 'not found' }))
api.get('/views', viewsEnabled, route(() => ({ views: getViews() })))
api.post('/views', viewsEnabled, route((req) => ({ views: recordView(req.ip) })))

api.get('/projects', route(() => content.projects()))
api.get('/journal', route(() => content.journal()))
api.get('/journal/:slug', route((req) => content.post(req.params.slug)))
api.get('/pages', route(() => content.pages()))
api.get('/pages/:slug', route((req) => content.page(req.params.slug)))

api.get('/icon/:name.svg', (req, res) => {
  res.type('image/svg+xml').set('cache-control', 'public, max-age=86400').send(iconSvg(req.params.name))
})

api.use((req, res) => res.status(404).json({ error: 'not found' }))

app.use('/api', api)

const mediaDir = path.join(root, 'content', 'media')
const defaultFavicon = path.join(root, 'public', 'favicon.svg')

// the tab icon from setup, or the default one
app.get(['/favicon', '/favicon.ico'], (req, res) => {
  const favicon = getConfig().profile.favicon
  res.set('cache-control', 'public, max-age=3600')

  if (/^https?:\/\//.test(favicon)) return res.redirect(favicon)
  if (favicon?.startsWith('/media/')) {
    const file = path.join(mediaDir, path.basename(favicon))
    if (fs.existsSync(file)) return res.sendFile(file)
  }
  res.sendFile(defaultFavicon)
})

app.use('/media', express.static(mediaDir, { maxAge: '1h' }))

let renderIndex

if (dev) {
  const { createServer } = await import('vite')
  // hot reload rides on the same port as the site
  const vite = await createServer({
    root,
    server: { middlewareMode: true, hmr: { server } },
    appType: 'custom'
  })
  app.use(vite.middlewares)
  renderIndex = async (url) => {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
    return vite.transformIndexHtml(url, html)
  }
} else {
  const dist = path.join(root, 'dist')
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    console.error('no build found. run "npm run build" first, or use start.bat')
    process.exit(1)
  }
  app.use(express.static(dist, { index: false, maxAge: '7d' }))
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
  renderIndex = async () => html
}

// everything else is a page in the app
app.use(async (req, res, next) => {
  if ((req.method !== 'GET' && req.method !== 'HEAD') || path.extname(req.path)) return next()
  try {
    res.type('html').set('cache-control', 'no-cache').send(await renderIndex(req.originalUrl))
  } catch (err) {
    next(err)
  }
})

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err)
  // express marks its own errors, like a url it can't decode, with a 4xx status
  const status = err.status >= 400 && err.status < 500 ? err.status : 500
  if (status === 500) console.error(`[${req.method} ${req.path}]`, err.message)
  res.status(status).type('text').send(status === 500 ? 'something went wrong' : 'bad request')
})

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') console.error(`\n  port ${port} is already in use. close whatever is using it or pick another port in setup.bat\n`)
  else console.error(err)
  process.exit(1)
})

// the dev server can read any file in the project, so keep it off the network
server.listen(port, dev ? '127.0.0.1' : undefined, () => {
  const url = `http://localhost:${port}`
  console.log(`\n  biolink running at ${url}${dev ? ' (dev)' : ''}`)
  const music = musicInfo()
  if (music.enabled) console.log(`  music from ${music.service}`)
  else console.log('  no music service set up yet, the music tab will be empty. run setup.bat to add one')
  console.log('')

  if (process.argv.includes('--open')) {
    const command = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open ${url}` : `xdg-open ${url}`
    exec(command)
  }
})
