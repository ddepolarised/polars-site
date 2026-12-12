import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code,
  Coffee,
  Disc3,
  Ellipsis,
  ExternalLink,
  Eye,
  Folder,
  Gamepad2,
  Globe,
  Heart,
  House,
  Link,
  Mail,
  Maximize2,
  MessageCircle,
  Monitor,
  Music,
  Palette,
  Sparkles,
  Star,
  X
} from 'lucide-static'
import { base } from './paths'

const icons: Record<string, string> = {
  'arrow-left': ArrowLeft,
  'arrow-right': ArrowRight,
  book: BookOpen,
  briefcase: Briefcase,
  camera: Camera,
  'chevron-down': ChevronDown,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  code: Code,
  coffee: Coffee,
  disc: Disc3,
  dots: Ellipsis,
  external: ExternalLink,
  eye: Eye,
  folder: Folder,
  gamepad: Gamepad2,
  globe: Globe,
  heart: Heart,
  home: House,
  link: Link,
  mail: Mail,
  expand: Maximize2,
  message: MessageCircle,
  monitor: Monitor,
  music: Music,
  palette: Palette,
  sparkles: Sparkles,
  star: Star,
  close: X
}

export function icon(name: string, className = 'icon'): string {
  const svg = icons[name] ?? icons.sparkles
  return svg
    .trim()
    .replace(/class="[^"]*"/, `class="${className}" aria-hidden="true"`)
    .replace(/\s(width|height)="24"/g, '')
}

// brand icons come from the server so we don't ship all of simple-icons to the browser
export function brand(name: string): string {
  const url = `${base}/api/icon/${encodeURIComponent(name)}.svg`
  return `<span class="brand" style="--src: url('${url}')" aria-hidden="true"></span>`
}
