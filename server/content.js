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

function readMinutes(text) {
  const words = text.trim().split(/\s+/).length
  return Math.max(1, Math.round(words / 220))
}

function toDateString(value) {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10)
}

async function markdownFiles(dir) {
  try {
    const names = await fs.readdir(dir)
    return names.filter((name) => name.endsWith('.md'))
  } catch {
    return []
  }
}

async function readMarkdown(dir, slug) {
  if (!slugPattern.test(slug)) return null
  try {
    const raw = await fs.readFile(path.join(dir, `${slug}.md`), 'utf8')
    return matter(raw)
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
    tags: data.tags ?? [],
    minutes: readMinutes(content)
  }
}

export async function journal() {
  const files = await markdownFiles(journalDir)
  const posts = await Promise.all(
    files.map(async (file) => {
      const slug = file.slice(0, -3)
      const doc = await readMarkdown(journalDir, slug)
      return doc && !doc.data.draft ? postMeta(slug, doc) : null
    })
  )
  return posts
    .filter(Boolean)
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
}

export async function post(slug) {
  const doc = await readMarkdown(journalDir, slug)
  if (!doc || doc.data.draft) return null
  return { ...postMeta(slug, doc), html: await marked.parse(doc.content) }
}

function pageMeta(slug, data) {
  return {
    slug,
    title: data.title ?? slug,
    subtitle: data.subtitle ?? '',
    icon: data.icon ?? 'sparkles',
    wide: Boolean(data.wide),
    order: data.order ?? 99,
    socials: Boolean(data.socials)
  }
}

export async function pages() {
  const files = await markdownFiles(pagesDir)
  const list = await Promise.all(
    files.map(async (file) => {
      const slug = file.slice(0, -3)
      const doc = await readMarkdown(pagesDir, slug)
      return doc ? pageMeta(slug, doc.data) : null
    })
  )
  return list.filter(Boolean).sort((a, b) => a.order - b.order)
}

export async function page(slug) {
  const doc = await readMarkdown(pagesDir, slug)
  if (!doc) return null
  return { ...pageMeta(slug, doc.data), html: await marked.parse(doc.content) }
}
