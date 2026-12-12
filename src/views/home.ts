import { brand, icon } from '../icons'
import { getSite } from '../site'
import type { View } from '../router'
import type { Social } from '../types'
import { $, compact, esc, linkAttrs } from '../util'
import { startClock } from '../components/clock'
import { mountNowPlaying } from '../components/nowplaying'
import { discordAvatar, watchPresence } from '../components/presence'
import { loadViews } from '../components/views'

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part[0] ?? '')
    .join('')
    .slice(0, 2)
}

function avatarHtml(src: string, name: string) {
  if (src && src !== 'discord') return `<img src="${esc(src)}" alt="" />`
  return `<span class="avatar-initials">${esc(initials(name))}</span>`
}

export function socialIcon(social: Social) {
  if (social.icon === 'mail' || social.url.startsWith('mailto:')) return icon('mail')
  if (social.icon) return brand(social.icon)
  return icon('link')
}

export const homeView: View = (root, { signal }) => {
  const { profile, home, discord, music, socials } = getSite()

  root.innerHTML = `
    <section class="home">
      <header class="profile rise" style="--i: 0">
        <div class="avatar">
          ${avatarHtml(profile.avatar, profile.name)}
          <span class="status" hidden></span>
        </div>
        <div>
          <h1 class="name">${esc(profile.name || profile.handle)}</h1>
          ${profile.handle ? `<p class="handle">@${esc(profile.handle)}</p>` : ''}
        </div>
      </header>

      ${profile.bio ? `<p class="bio rise" style="--i: 1">${esc(profile.bio)}</p>` : ''}

      <div class="home-actions rise" style="--i: 2">
        ${home.buttons
          .map(
            (button) => `
          <a class="button" ${linkAttrs(button.href)}>
            ${button.icon ? icon(button.icon) : ''}
            <span>${esc(button.label)}</span>
            ${icon('arrow-right', 'icon icon-end')}
          </a>`
          )
          .join('')}
        ${socials
          .map(
            (social) => `
          <a class="social" href="${esc(social.url)}" target="_blank" rel="noopener me" title="${esc(social.label)}" aria-label="${esc(social.label)}">
            ${socialIcon(social)}
          </a>`
          )
          .join('')}
      </div>

      ${music.nowPlaying ? `<a class="np card rise is-loading" style="--i: 3" href="/music" data-link></a>` : ''}

      <footer class="home-foot rise" style="--i: 4">
        <time class="clock" title="my local time"></time>
        ${home.views ? `<span class="views" hidden></span>` : ''}
      </footer>
    </section>
  `

  startClock($('.clock', root)!, home.timezone, home.hour12, signal)

  const views = $('.views', root)
  if (views) {
    loadViews().then((count) => {
      if (count === null || signal.aborted) return
      views.innerHTML = `${icon('eye')}${compact(count)} ${count === 1 ? 'view' : 'views'}`
      views.title = `${count.toLocaleString('en')} views`
      views.hidden = false
    })
  }

  const card = $('.np', root)
  if (card) {
    card.innerHTML = '<div class="np-art skeleton"></div><div class="np-text"><span class="skeleton line"></span><span class="skeleton line short"></span></div>'
    mountNowPlaying(card, signal)
  }

  if (discord.userId) {
    const dot = $('.status', root)!
    const avatar = $('.avatar', root)!
    watchPresence(discord.userId, signal, (status, label, user) => {
      dot.hidden = false
      dot.dataset.status = status
      dot.title = label
      if (profile.avatar === 'discord' && !avatar.querySelector('img')) {
        const src = discordAvatar(user)
        if (src) {
          const initials = avatar.querySelector('.avatar-initials')
          const img = new Image()
          img.alt = ''
          img.src = src
          // if discord's cdn has an old avatar cached, go back to the initials
          img.addEventListener('error', () => {
            img.replaceWith(initials ?? '')
          })
          initials?.replaceWith(img)
          if (!initials) avatar.prepend(img)
        }
      }
    })
  }
}
