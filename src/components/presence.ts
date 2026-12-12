// discord status through lanyard (https://github.com/Phineas/lanyard)
// you have to be in their discord server for it to see you

interface LanyardUser {
  discord_status: 'online' | 'idle' | 'dnd' | 'offline'
  discord_user: { id: string; avatar: string | null }
}

const labels = {
  online: 'online',
  idle: 'away',
  dnd: 'do not disturb',
  offline: 'offline'
}

let last: { at: number; data: LanyardUser | null } | null = null

async function fetchPresence(userId: string): Promise<LanyardUser | null> {
  if (last && Date.now() - last.at < 25_000) return last.data
  try {
    const res = await fetch(`https://api.lanyard.rest/v1/users/${userId}`)
    const body = await res.json()
    last = { at: Date.now(), data: body.success ? body.data : null }
  } catch {
    last = { at: Date.now(), data: null }
  }
  return last.data
}

export function discordAvatar(user: LanyardUser['discord_user']) {
  if (!user.avatar) return null
  const ext = user.avatar.startsWith('a_') ? 'gif' : 'webp'
  return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=160`
}

export function watchPresence(
  userId: string,
  signal: AbortSignal,
  update: (status: keyof typeof labels, label: string, user: LanyardUser['discord_user']) => void
) {
  let ticked = false

  const tick = async () => {
    if (ticked && document.hidden) return
    ticked = true
    const data = await fetchPresence(userId)
    if (!data || signal.aborted) return
    update(data.discord_status, labels[data.discord_status], data.discord_user)
  }

  tick()
  const timer = setInterval(tick, 30_000)
  signal.addEventListener('abort', () => clearInterval(timer))
}
