import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { root } from './config.js'

// a plain view counter kept in data/views.json
// each visitor counts once a day, and we only keep a hash of their ip for that

const dataDir = path.join(root, 'data')
const file = path.join(dataDir, 'views.json')

let count = 0
let seenDay = ''
const seen = new Set()
let saveTimer = null

try {
  count = JSON.parse(fs.readFileSync(file, 'utf8')).count || 0
} catch {
  // no file yet, start from zero
}

function save() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    fs.mkdirSync(dataDir, { recursive: true })
    // write then rename so a crash halfway can't leave a broken file
    const temp = `${file}.tmp`
    fs.writeFileSync(temp, JSON.stringify({ count }) + '\n')
    fs.renameSync(temp, file)
  }, 2000)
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

  const key = crypto.createHash('sha256').update(`${today}:${ip}`).digest('hex')
  if (!seen.has(key)) {
    seen.add(key)
    count++
    save()
  }
  return count
}
