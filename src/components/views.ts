import { api } from '../api'

let pending: Promise<number | null> | null = null

// storage can throw when cookies are blocked, so treat that as "not counted yet"
function wasCounted() {
  try {
    return sessionStorage.getItem('counted') === '1'
  } catch {
    return false
  }
}

function markCounted() {
  try {
    sessionStorage.setItem('counted', '1')
  } catch {
    // the server only counts each visitor once a day anyway
  }
}

// counts the visit once per browser session, after that it just reads the number
export function loadViews(): Promise<number | null> {
  pending ??= (async () => {
    try {
      const { views } = wasCounted()
        ? await api<{ views: number }>('/views')
        : await api<{ views: number }>('/views', { method: 'POST' })
      markCounted()
      return views
    } catch {
      pending = null
      return null
    }
  })()
  return pending
}
