# biolink

A small personal site with your profile, what you're listening to, a projects carousel, a journal and a few extra pages. Runs on node, no database.

## Getting started

You need [node.js](https://nodejs.org) 22 or newer.

On windows, double click `setup.bat`. It installs everything, then asks you a few questions (name, bio, music, colours and so on) and offers to start the site when it's done. After that use `start.bat` to run it. You can run setup again any time to change your answers. Press enter to keep what's there, or type `-` to clear it.

On mac or linux:

```sh
npm install
npm run setup
npm run build && npm start
```

The site runs on http://localhost:3000 unless you picked a different port.

`dev.bat` (or `npm run dev`) runs it with hot reload, which is handy while you're tweaking styles. The dev server only listens on your own machine. `npm run typecheck` checks the frontend code if you change it.

## Where things live

| what | where |
| --- | --- |
| name, bio, avatar, colours, links | `site.config.json` (made by setup) |
| port, plus a listenbrainz token or last.fm key if you use one | `.env` (made by setup, never commit this) |
| projects | `content/projects.json` (create it) |
| journal posts | `content/journal/*.md` |
| pages under "more" | `content/pages/*.md` |
| images | `content/media`, served at `/media/...` |

The site starts out empty. Tabs only show up in the nav once they have something in them, so add a project, a post or a page and its tab appears.

You can edit `site.config.json` by hand too. The server picks up changes on the next request, no restart needed. Some things only live there:

```json
"home": {
  "buttons": [{ "label": "commissions", "icon": "briefcase", "href": "/more/commissions" }]
},
"subtitles": { "journal": "notes on things i've made", "more": "" }
```

`buttons` go under your bio and can link anywhere. `subtitles` is the small line under the journal and more headings, leave it empty for none.

Setup can also give the site its own tab icon. Point it at an `.ico`, `.png` or `.svg` and it gets copied into `content/media`, or leave it blank for the default purple square.

There's an optional view counter that sits next to the clock. Each visitor counts once a day and the total is saved in `data/views.json`. To tell visitors apart it keeps a hash of their ip in memory for the day, and that never touches the disk. Behind nginx or caddy on the same machine the real visitor ip comes through on its own. Behind anything else, like a host's load balancer or cloudflare, set `TRUST_PROXY` in `.env` to the number of proxies in front of the site (usually `1`).

## Colours

There are a few presets in setup (lilac, sakura, ocean, mint, sunset, midnight) or you can pick your own. In `site.config.json`:

```json
"theme": {
  "colors": ["#ffffff", "#f1e6ff", "#c08bff", "#7a2cf5"],
  "accent": "#8f4bff",
  "tone": "auto",
  "motion": true
}
```

`colors` is the background gradient, lightest first. `accent` is used for buttons and highlights. `tone` decides whether text is dark or light; leave it on `auto` and it works it out from your colours. Set `motion` to false if you don't want the background blobs drifting around.

## Journal posts and pages

Posts are markdown with a bit of frontmatter at the top:

```md
---
title: My first post
date: 2026-12-12
summary: One line that shows in the list
cover: /media/journal/cover.webp
tags: [bots, typescript]
---

Write here.
```

`cover` is optional, and `draft: true` hides a post. Pages in `content/pages` work the same way but take `title`, `subtitle`, `icon`, `order`, `wide`, `socials` (shows your links at the top, good for a contact page) and `draft`. A page called `commissions.md` lets setup add a commissions button to the home page.

Icons you can use: book, briefcase, camera, code, coffee, disc, eye, folder, gamepad, globe, heart, home, link, mail, message, monitor, music, palette, sparkles (the default) and star.

## Projects

`content/projects.json` is a list of projects, and each one can have:

```json
{
  "name": "my bot",
  "url": "https://example.com",
  "years": "2024 - present",
  "image": "/media/projects/my-bot.webp",
  "highlight": { "value": "12k", "label": "users" },
  "description": "what it does",
  "stats": [{ "value": "300", "label": "servers" }],
  "tags": ["typescript", "discord", "postgresql"]
}
```

Only `name` is required. The first two stats always show and the rest go behind a "show more stats" button. Tags get an icon automatically if [simple icons](https://simpleicons.org) has one.

## Music

The music tab and the now playing card use [listenbrainz](https://listenbrainz.org) by default. It's free and only needs your username. To get your listening into it you can connect spotify in its settings, import your last.fm history, or use any scrobbler that supports it.

Top lists come from listenbrainz's stats, which update about once a day. Early in a month there might not be any yet, so the site falls back to last month or this year and says so in the caption. Setup lets you pick which period the top lists cover (`week`, `month`, `year` or `all_time` as `music.period`). On a brand new account the stats can take a day or so to show up at all.

Choose "none" in setup if you don't want music at all and the tab disappears.

Every so often listenbrainz puts a "verifying your browser" check in front of its api and some requests get that page instead of data. The site spaces its requests out, holds on to what it already has and tries again later, so usually you won't notice. If it keeps happening, add your listenbrainz token in setup (you'll find it at https://listenbrainz.org/settings/). It's optional, it only gets sent to listenbrainz, and the site never uses it to change anything on your account.

If spotify is connected to your discord, the now playing card also checks [lanyard](https://github.com/Phineas/lanyard) and shows what's on the moment it starts. Turn that off with `"spotifyFromDiscord": false` in the `music` section of `site.config.json`.

Last.fm still works if you'd rather use it, but since december 2026 their api keys need a last.fm pro subscription. Pick it in setup and it'll ask for your key.

## Discord status

The dot on your avatar comes from [lanyard](https://github.com/Phineas/lanyard). Join their discord server, put your user id in setup and it just works. Set your avatar to `discord` if you want it to use your discord pfp.

## License

MIT
