import { icon } from '../icons'
import { esc } from '../util'

export function openLightbox(src: string, caption = '') {
  const box = document.createElement('div')
  box.className = 'lightbox'
  box.setAttribute('role', 'dialog')
  box.setAttribute('aria-modal', 'true')
  box.innerHTML = `
    <figure>
      <img src="${esc(src)}" alt="${esc(caption)}" />
      ${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}
    </figure>
    <button class="lightbox-close" aria-label="close">${icon('close')}</button>
  `

  const close = () => {
    box.classList.add('is-closing')
    document.removeEventListener('keydown', onKey)
    setTimeout(() => box.remove(), 180)
  }
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') close()
  }

  box.addEventListener('click', (event) => {
    if (event.target === box || (event.target as Element).closest('.lightbox-close')) close()
  })
  document.addEventListener('keydown', onKey)
  document.body.append(box)
  box.querySelector('button')?.focus()
}
