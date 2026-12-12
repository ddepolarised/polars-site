import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { root } from './config.js'

// a plain view counter kept in data/views.json
// each visitor counts once a day. their ip is hashed and only kept in memory for that day

const dataDir = path.join(root, 'data')
const file = path.join(dataDir, 'views.json')

// stops someone with a huge pool of addresses from eating all the memory
const MAX_SEEN = 100_000

let count = 0
let seenDay = ''
const seen = new Set()
let saveTimer = null

try {
  count = Number(JSON.parse(fs.readFileSync(file, 'utf8')).count) || 0
} catch (err) {
  if (err.code !== 'ENOENT') {
    // keep the broken file around instead of quietly overwriting it with zero
    const backup = `${file}.broken-${Date.now()}`
    console.error(`data/views.json couldn't be read, moved it to ${path.basename(backup)}`)
    try {
      fs.renameSync(file, backup)
    } catch {
      // nothing else we can do
    }
  }
}

function writeNow() {
  saveTimer = null
  try {
    fs.mkdirSync(dataDir, { recursive: true })
    // write then rename so a crash halfway can't leave a broken file
    const temp = `${file}.tmp`
    fs.writeFileSync(temp, JSON.stringify({ count }) + '\n')
    fs.renameSync(temp, file)
  } catch (err) {
    console.error(`couldn't save the view count: ${err.message}`)
  }
}

// at most one write every couple of seconds, however busy it gets
function save() {
  if (!saveTimer) saveTimer = setTimeout(writeNow, 2000)
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    if (saveTimer) {
      clearTimeout(saveTimer)
      writeNow()
    }
    process.exit(0)
  })
}

// ipv6 users usually get a whole /64, so count that as one visitor
function visitorKey(ip = '') {
  if (ip.includes(':') && !ip.startsWith('::ffff:')) return ip.split(':').slice(0, 4).join(':')
  return ip
}

export function getViews() {
  return count
}

export function recordView(ip) {
  const today = new Date().toISOString().slice(0, 10)
  if (today !== seenDay) {
    seen.clear()
    seenDay = today
  }
  if (seen.size >= MAX_SEEN) return count

  const key = crypto.createHash('sha256').update(`${today}:${visitorKey(ip)}`).digest('hex')
  if (!seen.has(key)) {
    seen.add(key)
    count++
    save()
  }
  return count
}
