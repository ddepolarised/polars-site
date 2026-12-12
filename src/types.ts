export interface Social {
  label: string
  url: string
  icon?: string
}

export interface HomeButton {
  label: string
  href: string
  icon?: string
}

export interface Theme {
  preset?: string
  colors: string[]
  accent: string
  tone: 'auto' | 'light' | 'dark'
  motion: boolean
}

export interface Site {
  profile: {
    name: string
    handle: string
    bio: string
    avatar: string
    favicon: string
  }
  home: {
    buttons: HomeButton[]
    timezone: string
    hour12: boolean
    views: boolean
  }
  discord: { userId: string | null }
  music: {
    enabled: boolean
    nowPlaying: boolean
    spotify: boolean
    service: string | null
    profileUrl: string | null
    periodLabel: string | null
  }
  socials: Social[]
  subtitles: { journal: string; more: string }
  sections: { projects: boolean; journal: boolean; more: boolean }
  theme: Theme
}

export interface Track {
  title: string
  artist: string
  album: string | null
  image: string | null
  url: string
  nowPlaying: boolean
  playedAt: number | null
}

export interface TopItem {
  name: string
  sub: string
  image: string | null
  url: string
  plays: number
}

export interface MusicOverview {
  now: Track | null
  recent: Track[]
  stats: { streams: number; tracks: number; albums: number; artists: number } | null
}

export interface TopList {
  label: string
  items: TopItem[]
}

export interface Stat {
  value: string
  label: string
}

export interface Project {
  name: string
  url?: string
  years?: string
  image?: string
  highlight?: Stat
  description?: string
  stats?: Stat[]
  tags?: (string | { name: string; icon?: string })[]
}

export interface PostMeta {
  slug: string
  title: string
  summary: string
  date: string | null
  cover: string | null
  tags: string[]
  minutes: number
}

export interface Post extends PostMeta {
  html: string
}

export interface PageMeta {
  slug: string
  title: string
  subtitle: string
  icon: string
  wide: boolean
  order: number
  socials: boolean
}

export interface Page extends PageMeta {
  html: string
}
