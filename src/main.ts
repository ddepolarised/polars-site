import '@fontsource-variable/plus-jakarta-sans'
import './styles/base.css'
import './styles/backdrop.css'
import './styles/nav.css'
import './styles/home.css'
import './styles/music.css'
import './styles/projects.css'
import './styles/journal.css'
import './styles/more.css'

import { api } from './api'
import { applyTheme } from './theme'
import { addRoute, onNavigate, setFallback, startRouter } from './router'
import { renderNav } from './components/nav'
import { setSite } from './site'
import { watchLinks } from './paths'
import { loadViews } from './components/views'
import { homeView } from './views/home'
import { musicView } from './views/music'
import { projectsView } from './views/projects'
import { journalView, postView } from './views/journal'
import { moreView, pageView } from './views/more'
import { notFoundView } from './views/notfound'
import type { Site } from './types'

async function boot() {
  const app = document.getElementById('app')!
  const nav = document.getElementById('nav')!

  let site: Site
  try {
    site = await api<Site>('/site')
  } catch {
    app.innerHTML = '<p class="empty">couldn\'t reach the server. is it running?</p>'
    return
  }

  setSite(site)
  applyTheme(site.theme)
  const name = site.profile.name || site.profile.handle || 'biolink'
  const title = site.profile.name && site.profile.handle ? `${site.profile.name} (@${site.profile.handle})` : name
  onNavigate(() => (document.title = title))

  watchLinks(document.body)
  renderNav(nav)

  // count the visit whichever page someone lands on
  if (site.home.views) loadViews()

  addRoute('/', homeView)
  addRoute('/music', musicView)
  addRoute('/projects', projectsView)
  addRoute('/journal', journalView)
  addRoute('/journal/:slug', postView)
  addRoute('/more', moreView)
  addRoute('/more/:slug', pageView)
  setFallback(notFoundView)

  startRouter(app)
}

boot()
