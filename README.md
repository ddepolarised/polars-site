# biolink

A small personal site with your profile, what you're listening to, a projects carousel, a journal and a few extra pages. Runs on node, no database.

## Getting started

You need [node.js](https://nodejs.org) 22 or newer.

On windows, double click `setup.bat`. It installs everything, then asks you a few questions (name, bio, music, colours and so on) and offers to start the site when it's done. After that use `start.bat` to run it.

On mac or linux:

```sh
npm install
npm run setup
npm run build && npm start
```

The site runs on http://localhost:3000 unless you picked a different port.

`dev.bat` (or `npm run dev`) runs it with hot reload, which is handy while you're tweaking styles.

## Where things live

| what | where |
| --- | --- |
| name, bio, avatar, colours, links | `site.config.json` (made by setup) |
| port, and a last.fm key if you use one | `.env` (made by setup, never commit this) |
| projects | `content/projects.json` |
| journal posts | `content/journal/*.md` |
| pages under "more" | `content/pages/*.md` |
| images | `content/media`, served at `/media/...` |

You can edit `site.config.json` by hand too. The server picks up changes on the next request, no restart needed.

A few smaller things setup can turn on:

- **tab icon.** Give it an `.ico`, `.png` or `.svg` and it gets copied into `content/media`. Leave it blank for the default purple square.
- **view counter.** Shows a small view count next to the clock. Each visitor counts once a day, and the total lives in `data/views.json`. Only a hash of the visitor's ip is kept in memory for the day, nothing gets written down. If you run the site behind nginx or caddy on the same machine, the real visitor ip comes through on its own.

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

`cover` is optional, and `draft: true` hides a post. Pages in `content/pages` work the same way but take `title`, `subtitle`, `icon`, `order`, `wide` and `socials` (shows your links at the top, used by the contact page). Icons you can use: monitor, message, briefcase, music, code, camera, gamepad, coffee, heart, star, globe, book, palette, link, mail.

## Projects

Each project in `content/projects.json` can have:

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

Top lists come from listenbrainz's stats, which update about once a day. Early in a month there might not be any yet, so the site falls back to last month or this year and says so in the caption.

If spotify is connected to your discord, the now playing card also checks [lanyard](https://github.com/Phineas/lanyard) and shows what's on the moment it starts. Turn that off with `"spotifyFromDiscord": false` in the `music` section of `site.config.json`.

Last.fm still works if you'd rather use it, but since december 2026 their api keys need a last.fm pro subscription. Pick it in setup and it'll ask for your key.

## Discord status

The dot on your avatar comes from [lanyard](https://github.com/Phineas/lanyard). Join their discord server, put your user id in setup and it just works. Set your avatar to `discord` if you want it to use your discord pfp.

## License

MIT
