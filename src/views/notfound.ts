import { icon } from '../icons'
import type { View } from '../router'

export const notFoundView: View = (root) => {
  document.title = `not found · ${document.title}`
  root.innerHTML = `
    <section class="notfound rise">
      <h1>404</h1>
      <p>this page wandered off somewhere</p>
      <a class="button" href="/" data-link>${icon('home')}<span>take me home</span></a>
    </section>
  `
}
