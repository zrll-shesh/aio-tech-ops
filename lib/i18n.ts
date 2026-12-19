"use client"

import { useSyncExternalStore } from "react"

/**
 * Bahasa tampilan. Teks di kode tetap Bahasa Indonesia. Saat bahasa Inggris dipilih, lapisan terjemahan
 * mengganti teks yang tampil di layar memakai kamus di lib/i18n-en.ts tanpa mengubah data atau logika.
 */
export type Lang = "id" | "en"
export const LANG_KEY = "aio-lang"

export function getLang(): Lang {
  if (typeof window === "undefined") return "id"
  try {
    return localStorage.getItem(LANG_KEY) === "en" ? "en" : "id"
  } catch {
    return "id"
  }
}

export function setLang(lang: Lang) {
  try {
    localStorage.setItem(LANG_KEY, lang)
  } catch {
    /* penyimpanan tidak tersedia */
  }
  window.location.reload()
}

export function useLang(): Lang {
  return useSyncExternalStore(
    () => () => undefined,
    getLang,
    () => "id",
  )
}

/* Mesin terjemahan */

type Dict = { EXACT: Record<string, string>, TEMPLATES: [string, string][] }

interface Compiled {
  full: RegExp
  global: RegExp | null
  anchor: string
  en: string
  weight: number
}

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "CODE", "PRE", "KBD"])
const ATTRS = ["placeholder", "title", "aria-label", "alt"]

const MONTHS: Record<string, string> = {
  Januari: "January",
  Februari: "February",
  Maret: "March",
  April: "April",
  Mei: "May",
  Juni: "June",
  Juli: "July",
  Agustus: "August",
  September: "September",
  Oktober: "October",
  November: "November",
  Desember: "December",
}
const MONTHS_SHORT: Record<string, string> = {
  Jan: "Jan",
  Feb: "Feb",
  Mar: "Mar",
  Apr: "Apr",
  Mei: "May",
  Jun: "Jun",
  Jul: "Jul",
  Agu: "Aug",
  Sep: "Sep",
  Okt: "Oct",
  Nov: "Nov",
  Des: "Dec",
}
const DAYS: Record<string, string> = {
  Senin: "Monday",
  Selasa: "Tuesday",
  Rabu: "Wednesday",
  Kamis: "Thursday",
  Jumat: "Friday",
  Sabtu: "Saturday",
  Minggu: "Sunday",
}
const DAYS_SHORT: Record<string, string> = { Sen: "Mon", Sel: "Tue", Rab: "Wed", Kam: "Thu", Jum: "Fri", Sab: "Sat", Min: "Sun" }
const UNITS: Record<string, [string, string]> = {
  detik: ["second", "seconds"],
  menit: ["minute", "minutes"],
  jam: ["hour", "hours"],
  hari: ["day", "days"],
  minggu: ["week", "weeks"],
  bulan: ["month", "months"],
  tahun: ["year", "years"],
}
const ENTITY: Record<string, string> = {
  anggota: "member",
  notulensi: "meeting notes",
  jadwal: "schedule",
  tugas: "task",
  inventaris: "inventory item",
  peminjaman: "loan",
  "unit perangkap": "trap unit",
  "laporan lapangan": "field report",
  mitra: "partner",
  dokumen: "document",
  pengadaan: "procurement request",
  aktivitas: "activity",
}
const VERB: Record<string, string> = { menambahkan: "added", memperbarui: "updated", menghapus: "deleted" }

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const NO_SENTENCE_END = "((?:(?![.!?](?:\\s|$)).)*?)"
const NUMERIC = "((?:Rp ?)?[-+]?\\d[\\d.,]*(?: ?%)?)"

function compile(dict: Dict): Compiled[] {
  return dict.TEMPLATES.map(([id, en]) => {
    const parts = id.split(/\{\d\}/)
    const statics = parts.map((p) => p.trim()).filter(Boolean)
    const anchor = statics.sort((a, b) => b.length - a.length)[0] ?? ""
    const staticLen = parts.join("").replace(/\s/g, "").length
    // Templat pendek yang diawali angka, seperti "{1} unit", hanya berlaku untuk angka agar teks buatan tim tidak ikut berubah
    const numericLead = parts[0] === "" && parts.length === 2 && staticLen < 10
    const full = new RegExp(
      `^${parts.map(esc).reduce((acc, p, i) => (i === 0 ? p : acc + (i === 1 && numericLead ? NUMERIC : NO_SENTENCE_END) + p), "")}$`,
    )
    const endsWithSlot = /\{\d\}\s*$/.test(id)
    const global =
      staticLen >= 12 ? new RegExp(parts.map(esc).join(NO_SENTENCE_END) + (endsWithSlot ? "(?=[.!?](?:\\s|$)|$)" : ""), "g") : null
    const order = (id.match(/\{(\d)\}/g) ?? []).map((m) => Number(m.slice(1, -1)))
    // Ubah {n} di terjemahan menjadi urutan grup tangkapan
    const enMapped = en.replace(/\{(\d)\}/g, (_, d) => `{${order.indexOf(Number(d)) + 1}}`)
    return { full, global, anchor, en: enMapped, weight: staticLen }
  }).sort((a, b) => b.weight - a.weight)
}

function makeTranslator(dict: Dict) {
  const exact = new Map(Object.entries(dict.EXACT))
  const lower = new Map<string, string>()
  exact.forEach((v, k) => {
    if (!lower.has(k.toLowerCase())) lower.set(k.toLowerCase(), v)
  })
  const templates = compile(dict)

  const lookupRaw = (s: string): string | null => {
    const hit = exact.get(s)
    if (hit !== undefined) return hit
    if (s === s.toLowerCase()) {
      const l = lower.get(s)
      if (l !== undefined) return l.charAt(0).toLowerCase() + l.slice(1)
    }
    return null
  }

  const lookup = (s: string): string | null => {
    const hit = lookupRaw(s)
    if (hit !== null) return hit
    const m = s.match(/^(.*?)([,.:!?]+)$/)
    if (m && m[1]) {
      const inner = lookupRaw(m[1])
      if (inner !== null) return inner + m[2]
    }
    return null
  }

  const fullMatch = (t: string, depth: number): string | null => {
    for (const c of templates) {
      if (c.anchor && !t.includes(c.anchor)) continue
      const m = c.full.exec(t)
      if (m) return fill(c.en, m.slice(1), depth + 1)
    }
    return null
  }

  const words = (s: string) => {
    let t = s
    t = t.replace(/\b(\d+) (detik|menit|jam|hari|minggu|bulan|tahun)\b/g, (_, n, u) => `${n} ${UNITS[u][Number(n) === 1 ? 0 : 1]}`)
    t = t.replace(/\b(\d+ (?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)) lalu\b/g, "$1 ago")
    t = t.replace(/\b(Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember)\b/g, (m) => MONTHS[m])
    t = t.replace(/\b(\d{1,2}) (Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des)\b/g, (_, d, m) => `${d} ${MONTHS_SHORT[m]}`)
    t = t.replace(/\b(Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des) (\d{4})\b/g, (_, m, y) => `${MONTHS_SHORT[m]} ${y}`)
    t = t.replace(/\b(Senin|Selasa|Rabu|Kamis|Jumat|Sabtu|Minggu)\b(?=,| \d)/g, (m) => DAYS[m])
    t = t.replace(/\b(Sen|Sel|Rab|Kam|Jum|Sab|Min)\b(?=, \d)/g, (m) => DAYS_SHORT[m])
    t = t.replace(/^(menambahkan|memperbarui|menghapus) (unit perangkap|laporan lapangan|[a-z]+) "(.+)"$/, (m, v, e, x) =>
      ENTITY[e] ? `${VERB[v]} the ${ENTITY[e]} "${x}"` : m,
    )
    t = t
      .replace(/(\d) M\b/g, "$1 B")
      .replace(/(\d) jt\b/g, "$1M")
      .replace(/(\d) rb\b/g, "$1K")
      .replace(/(\d) B\b/g, "$1B")
    t = t.replace(
      /, kondisi (baik|perlu dicek|rusak)\b/g,
      (_, k) => `, condition ${k === "baik" ? "good" : k === "rusak" ? "broken" : "needs check"}`,
    )
    t = t.replace(/\bpersen\b/g, "percent")
    return t
  }

  const numbers = (s: string) =>
    s.replace(/(\d),(\d{1,2})(?!\d)/g, "$1.$2").replace(/\b\d{1,3}(?:\.\d{3})+(?![\d.])/g, (m) => m.replace(/\./g, ","))

  const part = (s: string, depth: number): string => {
    const t = s.trim()
    if (!t) return s
    const lead = s.match(/^\s*/)?.[0] ?? ""
    const trail = s.match(/\s*$/)?.[0] ?? ""
    const done = lookup(t) ?? (depth < 3 ? fullMatch(t, depth) : null) ?? words(t)
    return lead + done + trail
  }

  function fill(en: string, groups: string[], depth = 0): string {
    return en.replace(/\{(\d)\}/g, (_, d) => part(groups[Number(d) - 1] ?? "", depth))
  }

  const core = (t: string): string => {
    const direct = lookup(t)
    if (direct !== null) return direct
    const whole = fullMatch(t, 0)
    if (whole !== null) return words(whole)
    let out = t
    for (const c of templates) {
      if (!c.global || (c.anchor && !out.includes(c.anchor))) continue
      out = out.replace(c.global, (...args) => {
        const groups = args.slice(1, -2).map(String)
        return fill(c.en, groups)
      })
    }
    return words(out)
  }

  return (raw: string): string => {
    if (!/[A-Za-z]/.test(raw) && !/\d[.,]\d/.test(raw)) return raw
    const lead = raw.match(/^\s*/)?.[0] ?? ""
    const trail = raw.match(/\s*$/)?.[0] ?? ""
    const body = raw.trim().replace(/\s+/g, " ")
    if (!body) return raw
    return lead + numbers(core(body)) + trail
  }
}

let started = false

/** Memasang lapisan terjemahan pada seluruh halaman. Dipanggil sekali saat bahasa Inggris aktif. */
export async function startTranslation() {
  if (started || typeof document === "undefined") return
  started = true
  const dict = (await import("./i18n-en")) as Dict
  const translate = makeTranslator(dict)
  const written = new WeakMap<Node, string>()
  const attrWritten = new WeakMap<Element, Record<string, string>>()

  const skip = (el: Element | null) => {
    let p = el
    while (p) {
      if (SKIP_TAGS.has(p.tagName) || p.hasAttribute("data-no-translate") || (p as HTMLElement).isContentEditable) return true
      p = p.parentElement
    }
    return false
  }

  // Label grafik SVG yang dipecah menjadi beberapa baris diterjemahkan sebagai satu kalimat utuh
  const svgDone = new WeakMap<Element, string>()
  const doSvgText = (textEl: Element): boolean => {
    const spans = Array.from(textEl.children).filter((c) => c.tagName.toLowerCase() === "tspan")
    if (spans.length < 2) return false
    const combined = spans
      .map((s) => (s.textContent ?? "").trim())
      .join(" ")
      .trim()
    if (svgDone.get(textEl) === combined) return true
    const out = translate(combined)
    if (out !== combined) {
      // Ubah isi node teks yang ada, jangan ganti node-nya, agar penelusuran halaman tidak terputus
      spans.forEach((s, i) => {
        const node = s.firstChild
        if (node && node.nodeType === Node.TEXT_NODE) node.nodeValue = i === 0 ? out : ""
      })
    }
    svgDone.set(
      textEl,
      spans
        .map((s) => (s.textContent ?? "").trim())
        .join(" ")
        .trim(),
    )
    spans.forEach((s) => s.firstChild && written.set(s.firstChild, s.firstChild.nodeValue ?? ""))
    return true
  }

  const doText = (n: Text) => {
    const v = n.nodeValue ?? ""
    if (written.get(n) === v) return
    const parent = n.parentElement
    if (parent?.tagName.toLowerCase() === "tspan" && parent.parentElement && doSvgText(parent.parentElement)) return
    if (skip(n.parentElement)) return
    const out = translate(v)
    written.set(n, out)
    if (out !== v) n.nodeValue = out
  }

  const doAttrs = (el: Element) => {
    if (el.hasAttribute("data-no-translate")) return
    const rec = attrWritten.get(el) ?? {}
    ATTRS.forEach((a) => {
      const v = el.getAttribute(a)
      if (!v || rec[a] === v) return
      const out = translate(v)
      rec[a] = out
      if (out !== v) el.setAttribute(a, out)
    })
    attrWritten.set(el, rec)
  }

  const walk = (root: Node) => {
    if (root.nodeType === Node.TEXT_NODE) return doText(root as Text)
    if (root.nodeType !== Node.ELEMENT_NODE) return
    const el = root as Element
    if (SKIP_TAGS.has(el.tagName)) {
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") doAttrs(el)
      return
    }
    doAttrs(el)
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
    let cur = tw.nextNode()
    while (cur) {
      if (cur.nodeType === Node.TEXT_NODE) doText(cur as Text)
      else doAttrs(cur as Element)
      cur = tw.nextNode()
    }
  }

  const doTitle = () => {
    const out = translate(document.title)
    if (out !== document.title) document.title = out
  }

  walk(document.body)
  doTitle()
  document.documentElement.dataset.i18n = "ready"

  const obs = new MutationObserver((list) => {
    list.forEach((m) => {
      if (m.type === "characterData") doText(m.target as Text)
      else if (m.type === "attributes") doAttrs(m.target as Element)
      else m.addedNodes.forEach((n) => walk(n))
    })
  })
  obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS })
  const titleEl = document.querySelector("title")
  if (titleEl) new MutationObserver(doTitle).observe(titleEl, { childList: true, characterData: true, subtree: true })
}

/** Untuk pengujian: menerjemahkan satu teks tanpa menyentuh halaman. */
export async function translateText(s: string) {
  const dict = (await import("./i18n-en")) as Dict
  return makeTranslator(dict)(s)
}
