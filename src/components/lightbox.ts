import { icon } from '../icons'
import { esc } from '../util'

export function openLightbox(src: string, caption = '', signal?: AbortSignal) {
  const opener = document.activeElement as HTMLElement | null
  const box = document.createElement('div')
  box.className = 'lightbox'
  box.setAttribute('role', 'dialog')
  box.setAttribute('aria-modal', 'true')
  box.setAttribute('aria-label', caption || 'cover art')
  box.innerHTML = `
    <figure>
      <img src="${esc(src)}" alt="${esc(caption)}" />
      ${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}
    </figure>
    <button class="lightbox-close" aria-label="close">${icon('close')}</button>
  `
  const closeButton = box.querySelector('button')!

  const close = () => {
    if (box.classList.contains('is-closing')) return
    box.classList.add('is-closing')
    document.removeEventListener('keydown', onKey)
    signal?.removeEventListener('abort', close)
    setTimeout(() => box.remove(), 180)
    opener?.focus()
  }

  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') close()
    // the close button is the only thing to focus, so keep tab on it
    if (event.key === 'Tab') {
      event.preventDefault()
      closeButton.focus()
    }
  }

  box.addEventListener('click', (event) => {
    if (event.target === box || (event.target as Element).closest('.lightbox-close')) close()
  })
  document.addEventListener('keydown', onKey)
  signal?.addEventListener('abort', close)
  document.body.append(box)
  closeButton.focus()
}
