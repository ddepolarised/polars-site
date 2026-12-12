import * as simpleIcons from 'simple-icons'

const bySlug = new Map()
for (const icon of Object.values(simpleIcons)) {
  if (icon?.slug) bySlug.set(icon.slug, icon)
}

// a plain dot for tags that don't have a brand icon
const fallback =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/></svg>'

// lets people write "node.js" or "Next JS" in projects.json and still get an icon
const aliases = {
  'node': 'nodedotjs',
  'nodejs': 'nodedotjs',
  'nextjs': 'nextdotjs',
  'vuejs': 'vuedotjs',
  'js': 'javascript',
  'ts': 'typescript',
  'postgres': 'postgresql',
  'golang': 'go',
  'vue': 'vuedotjs',
  'csharp': 'dotnet',
  'tailwind': 'tailwindcss'
}

export function iconSvg(name) {
  const raw = String(name).toLowerCase()
  if (raw === 'c#') return bySlug.get('dotnet')?.svg ?? fallback

  // "Next JS", "next.js" and "nextjs" should all land on the same icon
  const plain = raw.replace(/[\s.]+js$/, 'js').replace(/\s+/g, '')
  const slug = aliases[plain] ?? plain.replace(/\./g, 'dot').replace(/\+/g, 'plus').replace(/[^a-z0-9]/g, '')
  return bySlug.get(slug)?.svg ?? fallback
}
