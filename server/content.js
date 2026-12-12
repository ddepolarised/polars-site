import fs from 'node:fs/promises'
import path from 'node:path'
import matter from 'gray-matter'
import { marked } from 'marked'
import { root } from './config.js'

const contentDir = path.join(root, 'content')
const journalDir = path.join(contentDir, 'journal')
const pagesDir = path.join(contentDir, 'pages')

marked.use({ gfm: true })

const slugPattern = /^[a-z0-9][a-z0-9-]*$/

// gray-matter can run javascript frontmatter, which a markdown file has no business doing
const noJs = () => {
  throw new Error('javascript frontmatter is turned off')
}
const matterOptions = { engines: { js: noJs, javascript: noJs } }

function readMinutes(text) {
  const words = text.trim().split(/\s+/).length
  return Math.max(1, Math.round(words / 220))
}

// frontmatter dates should be plain yyyy-mm-dd. yaml turns those into utc midnight
function toDateString(value) {
  if (!value) return null
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10)
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10)
}

const isDraft = (data) => data.draft === true || data.draft === 'true'

function toList(value) {
  if (Array.isArray(value)) return value.map(String)
  return value ? [String(value)] : []
}

async function markdownFiles(dir) {
  let names
  try {
    names = await fs.readdir(dir)
  } catch {
    return []
  }
  return names.filter((name) => {
    if (!name.endsWith('.md')) return false
    if (slugPattern.test(name.slice(0, -3))) return true
    console.warn(`skipping ${name}, file names can only use lowercase letters, numbers and dashes`)
    return false
  })
}

async function readMarkdown(dir, slug) {
  if (!slugPattern.test(slug)) return null
  try {
    const raw = await fs.readFile(path.join(dir, `${slug}.md`), 'utf8')
    return matter(raw, matterOptions)
  } catch {
    return null
  }
}

export async function projects() {
  try {
    const raw = await fs.readFile(path.join(contentDir, 'projects.json'), 'utf8')
    return JSON.parse(raw)
  } catch (err) {
    if (err.code === 'ENOENT') return []
    throw err
  }
}

function postMeta(slug, { data, content }) {
  return {
    slug,
    title: data.title ?? slug,
    summary: data.summary ?? '',
    date: toDateString(data.date),
    cover: data.cover ?? null,
    tags: toList(data.tags),
    minutes: readMinutes(content)
  }
}

export async function journal() {
  const files = await markdownFiles(journalDir)
  const posts = await Promise.all(
    files.map(async (file) => {
      const slug = file.slice(0, -3)
      const doc = await readMarkdown(journalDir, slug)
      return doc && !isDraft(doc.data) ? postMeta(slug, doc) : null
    })
  )
  return posts
    .filter(Boolean)
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
}

export async function post(slug) {
  const doc = await readMarkdown(journalDir, slug)
  if (!doc || isDraft(doc.data)) return null
  return { ...postMeta(slug, doc), html: await marked.parse(doc.content) }
}

function pageMeta(slug, data) {
  return {
    slug,
    title: data.title ?? slug,
    subtitle: data.subtitle ?? '',
    icon: data.icon ?? 'sparkles',
    wide: Boolean(data.wide),
    order: Number.isFinite(Number(data.order)) ? Number(data.order) : 99,
    socials: Boolean(data.socials)
  }
}

export async function pages() {
  const files = await markdownFiles(pagesDir)
  const list = await Promise.all(
    files.map(async (file) => {
      const slug = file.slice(0, -3)
      const doc = await readMarkdown(pagesDir, slug)
      return doc && !isDraft(doc.data) ? pageMeta(slug, doc.data) : null
    })
  )
  return list.filter(Boolean).sort((a, b) => a.order - b.order)
}

export async function page(slug) {
  const doc = await readMarkdown(pagesDir, slug)
  if (!doc || isDraft(doc.data)) return null
  return { ...pageMeta(slug, doc.data), html: await marked.parse(doc.content) }
}
