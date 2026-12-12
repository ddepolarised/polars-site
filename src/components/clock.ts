export function startClock(el: HTMLElement, timezone: string, hour12: boolean, signal: AbortSignal) {
  let format: Intl.DateTimeFormat
  try {
    format = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12
    })
  } catch {
    // bad timezone in the config, fall back to the visitor's own
    format = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12 })
  }

  const tick = () => {
    el.textContent = format.format(new Date()).toLowerCase()
  }

  tick()
  const timer = setInterval(tick, 1000)
  signal.addEventListener('abort', () => clearInterval(timer))
}
