import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { exec } from 'node:child_process'
import express from 'express'
import { root, publicConfig, hasLastfm } from './config.js'
import { LastfmError, recentTracks, stats, top } from './lastfm.js'
import * as content from './content.js'
import { iconSvg } from './icons.js'

if (fs.existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'))

const dev = process.argv.includes('--dev')
const port = Number(process.env.PORT) || 3000
const app = express()
const server = http.createServer(app)

app.disable('x-powered-by')

// wraps async handlers so a thrown error turns into a json response
const route = (handler) => async (req, res) => {
  try {
    const result = await handler(req, res)
    if (result === undefined) return
    if (result === null) return res.status(404).json({ error: 'not found' })
    res.json(result)
  } catch (err) {
    const status = err instanceof LastfmError ? 502 : 500
    console.error(`[${req.method} ${req.path}]`, err.message)
    res.status(status).json({ error: err.message })
  }
}

const api = express.Router()

api.use((req, res, next) => {
  res.set('cache-control', 'no-store')
  next()
})

api.get('/site', route(() => publicConfig()))

api.use('/music', (req, res, next) => {
  if (hasLastfm()) return next()
  res.status(503).json({ error: 'last.fm is not set up yet' })
})

api.get('/music/now', route(async () => (await recentTracks(10))[0] ?? null))

api.get('/music/overview', route(async () => {
  const [recent, totals] = await Promise.all([recentTracks(10), stats()])
  return { recent, stats: totals }
}))

api.get('/music/top/:type', route((req) => top(req.params.type)))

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
app.use('/media', express.static(path.join(root, 'content', 'media'), { maxAge: '1h' }))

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
  if (req.method !== 'GET' || path.extname(req.path)) return next()
  try {
    res.type('html').set('cache-control', 'no-cache').send(await renderIndex(req.originalUrl))
  } catch (err) {
    next(err)
  }
})

server.listen(port, () => {
  const url = `http://localhost:${port}`
  console.log(`\n  biolink running at ${url}${dev ? ' (dev)' : ''}`)
  if (!hasLastfm()) console.log('  last.fm is not configured, the music tab will be empty. run setup.bat to add it')
  console.log('')

  if (process.argv.includes('--open')) {
    const command = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open ${url}` : `xdg-open ${url}`
    exec(command)
  }
})
