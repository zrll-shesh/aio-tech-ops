import { matchMember } from "./names"
import { PURCHASE_CATEGORIES, PURCHASE_PRIORITY_META, PURCHASE_STATUS_META } from "./constants"
import type { Profile, Purchase, PurchaseCategory, PurchasePriority, PurchaseStatus } from "./types"

/** Pembaca CSV sesuai RFC 4180: mendukung tanda kutip, koma, dan baris baru di dalam sel. */
export function parseCSV(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "")
  const sep = detectSeparator(src)
  const rows: string[][] = []
  let row: string[] = []
  let cell = ""
  let quoted = false
  let i = 0
  while (i < src.length) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"'
          i += 2
          continue
        }
        quoted = false
      } else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === sep) {
      row.push(cell)
      cell = ""
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ""
    } else cell += ch
    i++
  }
  if (cell !== "" || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

function detectSeparator(src: string): string {
  const head = src.split(/\r?\n/).slice(0, 8).join("\n")
  const commas = (head.match(/,/g) ?? []).length
  const semis = (head.match(/\u003B/g) ?? []).length
  return semis > commas ? "\u003B" : ","
}

const clean = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim()

/** "Rp1.500.000", "1,500,000", "1500000" menjadi 1500000. */
export function parseRupiah(raw: string | undefined): number {
  const s = clean(raw).replace(/rp/i, "").replace(/\s/g, "")
  if (!s) return 0
  const idStyle = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)
  const enStyle = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)
  let n: number
  if (idStyle) n = Number(s.replace(/\./g, "").replace(",", "."))
  else if (enStyle) n = Number(s.replace(/,/g, ""))
  else n = Number(s.replace(",", "."))
  return Number.isFinite(n) ? Math.round(n) : 0
}

function pickCategory(raw: string): PurchaseCategory {
  const v = clean(raw).toLowerCase()
  const hit = PURCHASE_CATEGORIES.find((c) => c.toLowerCase() === v)
  if (hit) return hit
  if (/software|langganan|subscription|lisensi/.test(v)) return "Software / Langganan"
  if (/habis|consum|atk|alat tulis/.test(v)) return "Perlengkapan habis pakai"
  if (/jasa|layanan|service/.test(v)) return "Jasa"
  if (/transport|bensin|ongkir|perjalanan/.test(v)) return "Transportasi"
  if (/peralatan|alat|hardware|elektronik/.test(v)) return "Peralatan"
  return "Lainnya"
}

function pickPriority(raw: string): PurchasePriority {
  const v = clean(raw).toLowerCase()
  if (v.startsWith("ting") || v === "high") return "tinggi"
  if (v.startsWith("rend") || v === "low") return "rendah"
  return "sedang"
}

function pickStatus(raw: string): PurchaseStatus {
  const v = clean(raw).toLowerCase()
  if (!v) return "diajukan"
  if (/tolak|batal|tunda/.test(v)) return "ditolak"
  if (/terima|selesai|datang/.test(v)) return "diterima"
  if (/beli|bayar|lunas/.test(v)) return "dibeli"
  if (/setuj|acc|approve|ok/.test(v)) return "disetujui"
  return "diajukan"
}

function pickUrl(raw: string) {
  const v = clean(raw)
  return /^https?:\/\//i.test(v) ? v : ""
}

export type RabDraft = Omit<Purchase, "id" | "created_at">

export interface RabParseResult {
  title: string
  rows: RabDraft[]
  skipped: number
  unmatched: string[]
  error?: string
}

const HEADERS: Record<string, RegExp> = {
  proposer: /pengusul|pemohon|nama pengaju/i,
  item: /nama barang|kebutuhan|^barang$|^item$/i,
  category: /kategori/i,
  spec: /spesifikasi|spek/i,
  quantity: /^jumlah$|^qty$|kuantitas/i,
  unit: /satuan/i,
  price: /harga satuan/i,
  total: /^total/i,
  priority: /prioritas/i,
  reason: /alasan/i,
  ref: /link|referensi|tautan/i,
  status: /^status$/i,
  note: /catatan/i,
}

/** Membaca file RAB (format spreadsheet tim) menjadi daftar pengajuan. */
export function parseRAB(text: string, profiles: Profile[], budgetSource: string): RabParseResult {
  const grid = parseCSV(text)
  const title = clean(grid[0]?.[0])
  const headerIdx = grid.findIndex(
    (r) => r.some((c) => HEADERS.item.test(clean(c))) && r.some((c) => HEADERS.quantity.test(clean(c)) || HEADERS.price.test(clean(c))),
  )
  if (headerIdx < 0) {
    return {
      title,
      rows: [],
      skipped: 0,
      unmatched: [],
      error: "Baris judul kolom tidak ditemukan. Pastikan ada kolom Nama Barang, Jumlah, dan Harga Satuan.",
    }
  }
  const header = grid[headerIdx].map((c) => clean(c))
  const col = (key: keyof typeof HEADERS) => header.findIndex((h) => HEADERS[key].test(h))
  const idx = Object.fromEntries(Object.keys(HEADERS).map((k) => [k, col(k as keyof typeof HEADERS)])) as Record<
    keyof typeof HEADERS,
    number
  >
  const get = (r: string[], k: keyof typeof HEADERS) => (idx[k] >= 0 ? (r[idx[k]] ?? "") : "")

  const rows: RabDraft[] = []
  const unmatched = new Set<string>()
  let skipped = 0
  grid.slice(headerIdx + 1).forEach((r) => {
    const item = clean(get(r, "item"))
    const first = clean(r[0]).toLowerCase()
    if (!item || first === "contoh") {
      if (item) skipped++
      return
    }
    const quantity = Math.max(1, Number(clean(get(r, "quantity")).replace(",", ".")) || 1)
    let unitPrice = parseRupiah(get(r, "price"))
    const total = parseRupiah(get(r, "total"))
    if (!unitPrice && total) unitPrice = Math.round(total / quantity)
    const proposerName = clean(get(r, "proposer"))
    const hit = proposerName ? matchMember(proposerName, profiles) : null
    const member = hit && "profile" in hit ? hit.profile : null
    if (proposerName && !member) unmatched.add(proposerName)
    rows.push({
      budget_source: budgetSource,
      proposer_id: member?.id ?? null,
      proposer_name: member?.full_name ?? proposerName,
      item_name: item.replace(/\s*&\s*/g, " dan "),
      category: pickCategory(get(r, "category")),
      spec: clean(get(r, "spec")),
      quantity,
      unit: clean(get(r, "unit")).toLowerCase() || "unit",
      unit_price: unitPrice,
      priority: pickPriority(get(r, "priority")),
      reason: clean(get(r, "reason")),
      ref_url: pickUrl(get(r, "ref")),
      status: pickStatus(get(r, "status")),
      approver_note: clean(get(r, "note")),
      decided_by: null,
      decided_at: null,
      vendor: "",
      actual_total: null,
      purchased_at: null,
      received_at: null,
      receipt_ref: null,
      inventory_item_id: null,
    })
  })
  return { title, rows, skipped, unmatched: [...unmatched] }
}

const esc = (v: string | number) => {
  const s = String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

const rp = (n: number) => `Rp${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(n)}`

/** Menulis kembali ke format RAB agar bisa ditempel ke spreadsheet tim. */
export function toRabCSV(list: Purchase[], title: string): string {
  const header = [
    "No",
    "Nama Pengusul",
    "Nama Barang / Kebutuhan",
    "Kategori",
    "Spesifikasi (merk, ukuran, tipe)",
    "Jumlah",
    "Satuan",
    "Harga Satuan (Rp)",
    "Total (Rp)",
    "Prioritas",
    "Alasan Dibutuhkan",
    "Link Referensi Harga",
    "Status",
    "Catatan Ketua / Bendahara",
    "Realisasi (Rp)",
    "Toko / Vendor",
    "Tanggal Beli",
  ]
  const total = list.reduce((s, p) => s + p.quantity * p.unit_price, 0)
  const lines = [
    esc(title),
    ["", "", "", "", "", "", "", "Total pengajuan", rp(total)].map(esc).join(","),
    header.map(esc).join(","),
    ...list.map((p, i) =>
      [
        i + 1,
        p.proposer_name,
        p.item_name,
        p.category,
        p.spec,
        p.quantity,
        p.unit,
        rp(p.unit_price),
        rp(p.quantity * p.unit_price),
        PURCHASE_PRIORITY_META[p.priority].label,
        p.reason,
        p.ref_url || "-",
        PURCHASE_STATUS_META[p.status].label,
        p.approver_note,
        p.actual_total !== null ? rp(p.actual_total) : "",
        p.vendor,
        p.purchased_at ?? "",
      ]
        .map(esc)
        .join(","),
    ),
  ]
  return `\uFEFF${lines.join("\n")}`
}
