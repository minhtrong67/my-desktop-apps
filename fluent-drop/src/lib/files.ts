import {
  AppWindow, File, FileArchive, FileAudio, FileCode, FileImage, FileSpreadsheet,
  FileText, FileVideo, Folder, Link2, Presentation, TextCursorInput,
  type LucideIcon,
} from 'lucide-react'
import type { ShelfItem } from './types'

const IMAGE = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif', 'ico'])
const VIDEO = new Set(['mp4', 'mkv', 'avi', 'mov', 'wmv', 'webm', 'flv', 'm4v'])
const AUDIO = new Set(['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'wma'])
const ARCHIVE = new Set(['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso'])
const CODE = new Set(['js', 'ts', 'tsx', 'jsx', 'json', 'html', 'css', 'rs', 'py', 'java', 'c', 'cpp', 'cs', 'go', 'php', 'sh', 'ps1', 'xml', 'yml', 'yaml', 'toml', 'sql'])
const DOC = new Set(['doc', 'docx', 'pdf', 'txt', 'md', 'rtf', 'odt'])
const SHEET = new Set(['xls', 'xlsx', 'csv', 'ods'])
const SLIDE = new Set(['ppt', 'pptx', 'odp'])
const APP = new Set(['exe', 'msi', 'bat', 'cmd', 'lnk'])

export function extOf(name: string): string {
  const i = name.lastIndexOf('.')
  return i > 0 && i < name.length - 1 ? name.slice(i + 1).toLowerCase() : ''
}

export function isImageName(name: string): boolean {
  return IMAGE.has(extOf(name))
}

export function iconFor(item: ShelfItem): LucideIcon {
  if (item.kind === 'folder') return Folder
  if (item.kind === 'url') return Link2
  if (item.kind === 'text') return TextCursorInput
  const e = extOf(item.name)
  if (IMAGE.has(e)) return FileImage
  if (VIDEO.has(e)) return FileVideo
  if (AUDIO.has(e)) return FileAudio
  if (ARCHIVE.has(e)) return FileArchive
  if (CODE.has(e)) return FileCode
  if (SHEET.has(e)) return FileSpreadsheet
  if (SLIDE.has(e)) return Presentation
  if (DOC.has(e)) return FileText
  if (APP.has(e)) return AppWindow
  return File
}

/** Accent hue per kind so rows are easy to tell apart. */
export function toneFor(item: ShelfItem): string {
  if (item.kind === 'folder') return '#F7B500'
  if (item.kind === 'url') return '#0078D4'
  if (item.kind === 'text') return '#8764B8'
  const e = extOf(item.name)
  if (IMAGE.has(e)) return '#00B294'
  if (VIDEO.has(e)) return '#E3008C'
  if (AUDIO.has(e)) return '#F7630C'
  if (ARCHIVE.has(e)) return '#CA5010'
  if (CODE.has(e)) return '#0099BC'
  if (SHEET.has(e)) return '#10893E'
  if (SLIDE.has(e)) return '#D13438'
  if (DOC.has(e)) return '#0078D4'
  return '#7A7574'
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let v = bytes / 1024
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v >= 100 ? v.toFixed(0) : v.toFixed(1)} ${units[i]}`
}

const URL_RE = /^(https?|ftp):\/\/\S+$/i

export function asUrl(text: string): string | null {
  const t = text.trim()
  if (URL_RE.test(t)) return t
  if (/^www\.\S+\.\S+$/i.test(t)) return `https://${t}`
  return null
}

export function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '')
  } catch {
    return url
  }
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
}
