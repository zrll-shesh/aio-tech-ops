import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { addDays, differenceInCalendarDays, format, formatDistanceToNowStrict, isValid, parseISO } from "date-fns"
import { id as localeId } from "date-fns/locale/id"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function uid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  const hex = "0123456789abcdef"
  const pattern = "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx"
  return pattern.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16)
    const v = c === "x" ? r : (r % 4) + 8
    return hex[v]
  })
}

export function toISODate(d: Date): string {
  return format(d, "yyyy-MM-dd")
}

export function todayISO(): string {
  return toISODate(new Date())
}

export function shiftDate(days: number, base: Date = new Date()): string {
  return toISODate(addDays(base, days))
}

export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null
  const d = parseISO(value)
  return isValid(d) ? d : null
}

export function fmtDate(value: string | null | undefined, pattern = "d MMM yyyy"): string {
  const d = parseDate(value)
  if (!d) return "Belum diatur"
  return format(d, pattern, { locale: localeId })
}

export function fmtRelative(value: string | null | undefined): string {
  const d = parseDate(value)
  if (!d) return ""
  const diff = Math.abs(Date.now() - d.getTime())
  if (diff < 60_000) return "baru saja"
  return `${formatDistanceToNowStrict(d, { locale: localeId })} lalu`
}

export function daysUntil(value: string | null | undefined): number | null {
  const d = parseDate(value)
  if (!d) return null
  return differenceInCalendarDays(d, new Date())
}

export function dueLabel(value: string | null | undefined): string {
  const n = daysUntil(value)
  if (n === null) return "Tanpa tenggat"
  if (n === 0) return "Hari ini"
  if (n === 1) return "Besok"
  if (n === -1) return "Kemarin"
  if (n < 0) return `Lewat ${Math.abs(n)} hari`
  return `${n} hari lagi`
}

export function fmtNumber(n: number): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(n)
}

export function fmtCurrency(n: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n)
}

export function fmtCompactCurrency(n: number): string {
  if (n >= 1_000_000_000) return `Rp${(n / 1_000_000_000).toFixed(1).replace(".", ",")} M`
  if (n >= 1_000_000) return `Rp${(n / 1_000_000).toFixed(1).replace(".", ",")} jt`
  if (n >= 1_000) return `Rp${Math.round(n / 1_000)} rb`
  return `Rp${n}`
}

export function pct(part: number, total: number): number {
  if (!total) return 0
  return Math.round((part / total) * 100)
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

export function greeting(date = new Date()): string {
  const h = date.getHours()
  if (h < 11) return "Selamat pagi"
  if (h < 15) return "Selamat siang"
  if (h < 19) return "Selamat sore"
  return "Selamat malam"
}

const AVATAR_TONES = [
  "bg-brand-100 text-brand-800 dark:bg-brand-900 dark:text-brand-100",
  "bg-earth-100 text-earth-700 dark:bg-earth-800 dark:text-earth-100",
  "bg-leaf-200 text-brand-900 dark:bg-leaf-600 dark:text-white",
  "bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-100",
  "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-100",
  "bg-rose-100 text-rose-800 dark:bg-rose-900 dark:text-rose-100",
]

export function avatarTone(seed: string): string {
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return AVATAR_TONES[h % AVATAR_TONES.length]
}

export function downloadFile(filename: string, content: string, mime = "text/plain") {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function toCSV(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return ""
  const headers = Object.keys(rows[0])
  const esc = (v: unknown) => {
    const s = Array.isArray(v) ? v.join(" | ") : v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return [headers.join(","), ...rows.map((r) => headers.map((h) => esc(r[h])).join(","))].join("\n")
}
