import { api } from '../api'

let pending: Promise<number | null> | null = null

// counts the visit once per browser session, after that it just reads the number
export function loadViews(): Promise<number | null> {
  pending ??= (async () => {
    const counted = sessionStorage.getItem('counted') === '1'
    try {
      const { views } = counted
        ? await api<{ views: number }>('/views')
        : await api<{ views: number }>('/views', { method: 'POST' })
      sessionStorage.setItem('counted', '1')
      return views
    } catch {
      return null
    }
  })()
  return pending
}
