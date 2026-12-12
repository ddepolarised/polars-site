import type { Theme } from './types'

function parseHex(hex: string): [number, number, number] | null {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())
  if (!match) return null
  let value = match[1]
  if (value.length === 3) value = [...value].map((ch) => ch + ch).join('')
  const num = parseInt(value, 16)
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

// relative luminance, close enough to wcag for picking text colour
function luminance([r, g, b]: [number, number, number]) {
  const channel = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement
  const colors = theme.colors.map(parseHex).filter((c) => c !== null)
  if (colors.length === 0) return

  while (colors.length < 4) colors.push(colors[colors.length - 1])

  colors.slice(0, 4).forEach(([r, g, b], i) => {
    root.style.setProperty(`--c${i}`, `${r} ${g} ${b}`)
  })

  const accent = parseHex(theme.accent) ?? colors[3]
  root.style.setProperty('--accent-rgb', accent.join(' '))
  // a pale accent like yellow or mint needs dark text on the buttons
  root.style.setProperty('--on-accent', luminance(accent) > 0.45 ? '#1d0e38' : '#fff')

  // the first two colours cover most of the screen so they decide the text colour
  let tone = theme.tone
  if (tone !== 'light' && tone !== 'dark') {
    const bright = (luminance(colors[0]) * 2 + luminance(colors[1])) / 3
    tone = bright > 0.2 ? 'light' : 'dark'
  }
  root.dataset.tone = tone
  root.dataset.motion = theme.motion === false ? 'off' : 'on'

  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', `rgb(${colors[2].join(' ')})`)
}
