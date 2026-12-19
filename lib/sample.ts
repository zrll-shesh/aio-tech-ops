import { buildSeed, DEMO_USER_ID } from "./seed"
import { deleteRowsByIds, getRows, insertRows, loadTable, logActivity } from "./store"
import { normName } from "./names"
import { FIXED_IDS } from "./fixed"
import type { Profile, TableMap, TableName } from "./types"

/** Urutan isi data agar relasi antar tabel selalu terpenuhi. Hapus memakai urutan terbalik. */
const ORDER: TableName[] = [
  "profiles",
  "partners",
  "trap_units",
  "inventory_items",
  "inventory_loans",
  "meetings",
  "tasks",
  "events",
  "field_reports",
  "documents",
  "purchases",
  "activity_log",
]

/** Id data contoh selalu sama, jadi bisa dikenali dan dihapus kapan saja tanpa menyentuh data asli. */
let cachedIds: Record<TableName, string[]> | null = null
export function sampleIds(): Record<TableName, string[]> {
  if (cachedIds) return cachedIds
  const seed = buildSeed() as unknown as Record<TableName, { id: string }[]>
  cachedIds = Object.fromEntries(ORDER.map((t) => [t, seed[t].map((r) => r.id).filter((id) => !FIXED_IDS.has(id))])) as Record<
    TableName,
    string[]
  >
  return cachedIds
}

export const MARKER_TABLES = ["meetings", "tasks", "purchases", "trap_units"] as const

export function countSampleRows(): number {
  const ids = sampleIds()
  return MARKER_TABLES.reduce((n, t) => {
    const set = new Set(ids[t])
    return n + (getRows(t) as { id: string }[]).filter((r) => set.has(r.id)).length
  }, 0)
}

export interface SampleSummary {
  inserted: number
  members: number
}

/**
 * Mengisi database dengan data contoh yang tanggalnya mengikuti hari ini.
 * Data milik "Nazril" di contoh diberikan ke akun yang sedang login. Anggota contoh yang nama lengkapnya
 * persis sama dengan anggota asli memakai profil asli tersebut, sisanya ditambahkan dengan jabatan bertanda
 * contoh. Baris yang sudah ada tidak diisi ulang.
 */
export async function loadSampleData(currentUser: Profile): Promise<SampleSummary> {
  await Promise.all(ORDER.map((t) => loadTable(t)))
  const seed = buildSeed()
  const real = getRows("profiles").filter((p) => p.id !== DEMO_USER_ID)
  const sampleProfileIds = new Set(seed.profiles.map((p) => p.id))
  const realOnly = real.filter((p) => !sampleProfileIds.has(p.id))

  const map = new Map<string, string>([[DEMO_USER_ID, currentUser.id]])
  seed.profiles.forEach((p) => {
    if (p.id === DEMO_USER_ID) return
    const same = realOnly.find((r) => normName(r.full_name) === normName(p.full_name))
    if (same) map.set(p.id, same.id)
  })

  let json = JSON.stringify(seed)
  map.forEach((to, from) => {
    json = json.split(from).join(to)
  })
  const data = JSON.parse(json) as { [K in TableName]: TableMap[K][] }
  const mappedTargets = new Set(map.values())

  let inserted = 0
  let members = 0
  for (const t of ORDER) {
    const existing = new Set((getRows(t) as { id: string }[]).map((r) => r.id))
    let rows = (data[t] as { id: string }[]).filter((r) => !existing.has(r.id) && !FIXED_IDS.has(r.id))
    if (t === "profiles") {
      rows = rows
        .filter((r) => !mappedTargets.has(r.id))
        .map((r) => {
          const p = r as unknown as Profile
          return { ...p, position: `${p.position} (contoh)` }
        })
    }
    if (!rows.length) continue
    await insertRows(t, rows as never, { silent: true })
    inserted += rows.length
    if (t === "profiles") members = rows.length
  }
  if (inserted)
    await logActivity("create", "activity_log", "Data contoh", `mengisi data contoh (${inserted} baris) untuk melihat insight dan grafik`)
  return { inserted, members }
}

/** Menghapus hanya baris data contoh. Data yang dibuat tim sendiri tidak tersentuh. */
export async function removeSampleData(): Promise<number> {
  await Promise.all(ORDER.map((t) => loadTable(t)))
  const ids = sampleIds()
  let removed = 0
  for (const t of [...ORDER].reverse()) {
    const list = t === "profiles" ? ids[t].filter((id) => id !== DEMO_USER_ID) : ids[t]
    removed += await deleteRowsByIds(t, list)
  }
  if (removed) await logActivity("delete", "activity_log", "Data contoh", `menghapus data contoh (${removed} baris)`)
  return removed
}
