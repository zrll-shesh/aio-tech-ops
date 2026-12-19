import { createHash, timingSafeEqual } from "node:crypto"
import { createClient, type SupabaseClient } from "@supabase/supabase-js"

/**
 * Endpoint data otomatis dari alat PestGuard.
 *
 * POST /api/pestguard
 * Header: Authorization: Bearer <PESTGUARD_INGEST_TOKEN>  (atau x-api-key)
 * Body: satu objek atau array objek
 *   { unit_code, battery?, pest_count?, dominant_pest?, status?, recorded_at?, notes? }
 *
 * pest_count adalah jumlah hama kumulatif hari itu. Mengirim ulang data yang sama aman,
 * karena laporan otomatis harian memakai nilai terbesar yang pernah diterima.
 */

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const THRESHOLD = 100
const MAX_BATCH = 100
const DEVICE_STATUSES = ["aktif", "maintenance", "offline"] as const

interface Reading {
  unit_code: string
  battery?: number
  pest_count?: number
  dominant_pest?: string
  status?: (typeof DEVICE_STATUSES)[number]
  recorded_at?: string
  notes?: string
}

interface Result {
  unit_code: string
  ok: boolean
  error?: string
  report_id?: string
  condition?: string
}

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } })
}

function sameSecret(a: string, b: string) {
  const ha = createHash("sha256").update(a).digest()
  const hb = createHash("sha256").update(b).digest()
  return timingSafeEqual(ha, hb)
}

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const token = process.env.PESTGUARD_INGEST_TOKEN
  return { url, key, token, ready: Boolean(url && key && token) }
}

function jakartaDate(d: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(d)
}

function conditionFor(count: number) {
  if (count >= THRESHOLD * 1.25) return "kritis"
  if (count >= THRESHOLD) return "tindak_lanjut"
  return "baik"
}

function parseReading(raw: unknown): Reading | string {
  if (!raw || typeof raw !== "object") return "Data harus berupa objek JSON"
  const r = raw as Record<string, unknown>
  const code = typeof r.unit_code === "string" ? r.unit_code.trim().toUpperCase() : ""
  if (!code) return "unit_code wajib diisi"
  const out: Reading = { unit_code: code }
  if (r.battery !== undefined) {
    const b = Number(r.battery)
    if (!Number.isFinite(b)) return "battery harus angka 0 sampai 100"
    out.battery = Math.min(100, Math.max(0, Math.round(b)))
  }
  if (r.pest_count !== undefined) {
    const p = Number(r.pest_count)
    if (!Number.isFinite(p) || p < 0) return "pest_count harus angka 0 atau lebih"
    out.pest_count = Math.round(p)
  }
  if (typeof r.dominant_pest === "string") out.dominant_pest = r.dominant_pest.trim().slice(0, 80)
  if (typeof r.notes === "string") out.notes = r.notes.trim().slice(0, 500)
  if (r.status !== undefined) {
    if (!(DEVICE_STATUSES as readonly string[]).includes(String(r.status))) return "status harus aktif, maintenance, atau offline"
    out.status = r.status as Reading["status"]
  }
  if (r.recorded_at !== undefined) {
    const d = new Date(String(r.recorded_at))
    if (Number.isNaN(d.getTime())) return "recorded_at harus format waktu ISO, contoh 2026-01-31T08:00:00+07:00"
    out.recorded_at = d.toISOString()
  }
  return out
}

async function ingest(db: SupabaseClient, reading: Reading): Promise<Result> {
  const { data: unit, error: unitErr } = await db
    .from("trap_units")
    .select("id, code, status, battery")
    .eq("code", reading.unit_code)
    .maybeSingle()
  if (unitErr) return { unit_code: reading.unit_code, ok: false, error: "Gagal membaca data unit" }
  if (!unit) return { unit_code: reading.unit_code, ok: false, error: "Kode unit tidak terdaftar" }

  const now = new Date()
  const at = reading.recorded_at ? new Date(reading.recorded_at) : now
  const seen = at.getTime() > now.getTime() ? now : at

  const unitPatch: Record<string, unknown> = { last_seen_at: seen.toISOString() }
  if (reading.battery !== undefined) unitPatch.battery = reading.battery
  if (reading.status) unitPatch.status = reading.status
  else if (unit.status === "offline") unitPatch.status = "aktif"
  const { error: updErr } = await db.from("trap_units").update(unitPatch).eq("id", unit.id)
  if (updErr) return { unit_code: reading.unit_code, ok: false, error: "Gagal memperbarui unit" }

  if (reading.pest_count === undefined) return { unit_code: reading.unit_code, ok: true }

  const day = jakartaDate(seen)
  const battery = reading.battery ?? unit.battery
  const { data: existing } = await db
    .from("field_reports")
    .select("id, pest_count, dominant_pest")
    .eq("unit_id", unit.id)
    .eq("type", "otomatis")
    .eq("visit_date", day)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle()

  const count = Math.max(existing?.pest_count ?? 0, reading.pest_count)
  const condition = conditionFor(count)
  const notes = reading.notes || `Data otomatis dari alat. Baterai ${battery}%. Pembaruan terakhir ${seen.toISOString()}.`
  const checklist = { kamera: true, panel_surya: battery >= 25, baterai: battery >= 25, lampu_uv: true, koneksi: true, kebersihan: false }

  if (existing) {
    const { error } = await db
      .from("field_reports")
      .update({ pest_count: count, condition, dominant_pest: reading.dominant_pest || existing.dominant_pest, notes, checklist })
      .eq("id", existing.id)
    if (error) return { unit_code: reading.unit_code, ok: false, error: "Gagal memperbarui laporan otomatis" }
    return { unit_code: reading.unit_code, ok: true, report_id: existing.id, condition }
  }

  const { data: created, error: insErr } = await db
    .from("field_reports")
    .insert({
      unit_id: unit.id,
      officer_id: null,
      visit_date: day,
      type: "otomatis",
      condition,
      checklist,
      pest_count: count,
      dominant_pest: reading.dominant_pest ?? "",
      notes,
      photos: [],
    })
    .select("id")
    .single()
  if (insErr || !created) return { unit_code: reading.unit_code, ok: false, error: "Gagal membuat laporan otomatis" }

  await db.from("activity_log").insert({
    actor_id: null,
    action: "create",
    entity: "field_reports",
    entity_label: `${unit.code} data otomatis`,
    message: `Alat ${unit.code} mengirim data harian pertama, ${count} hama terhitung`,
  })

  return { unit_code: reading.unit_code, ok: true, report_id: created.id, condition }
}

export async function GET() {
  const c = config()
  return json({
    ok: true,
    service: "AIO PestGuard ingest",
    ready: c.ready,
    hint: c.ready
      ? "Kirim POST berisi data alat dengan header Authorization Bearer token."
      : "Endpoint belum aktif. Isi SUPABASE_SERVICE_ROLE_KEY dan PESTGUARD_INGEST_TOKEN di Vercel.",
  })
}

export async function POST(request: Request) {
  const c = config()
  if (!c.ready || !c.url || !c.key || !c.token) {
    return json(
      { ok: false, error: "Endpoint belum dikonfigurasi. Isi SUPABASE_SERVICE_ROLE_KEY dan PESTGUARD_INGEST_TOKEN di Vercel." },
      503,
    )
  }

  const auth = request.headers.get("authorization") ?? ""
  const provided = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : (request.headers.get("x-api-key") ?? "").trim()
  if (!provided || !sameSecret(provided, c.token)) return json({ ok: false, error: "Token tidak valid" }, 401)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return json({ ok: false, error: "Body harus JSON yang valid" }, 400)
  }

  const list = Array.isArray(body) ? body : [body]
  if (list.length === 0) return json({ ok: false, error: "Tidak ada data yang dikirim" }, 400)
  if (list.length > MAX_BATCH) return json({ ok: false, error: `Maksimal ${MAX_BATCH} data per permintaan` }, 413)

  const db = createClient(c.url, c.key, { auth: { persistSession: false, autoRefreshToken: false } })
  const results: Result[] = []
  for (const raw of list) {
    const parsed = parseReading(raw)
    if (typeof parsed === "string") {
      const code =
        raw && typeof raw === "object" && typeof (raw as Record<string, unknown>).unit_code === "string"
          ? String((raw as Record<string, unknown>).unit_code)
          : ""
      results.push({ unit_code: code, ok: false, error: parsed })
      continue
    }
    results.push(await ingest(db, parsed))
  }

  const okCount = results.filter((r) => r.ok).length
  const status = okCount === results.length ? 200 : okCount === 0 ? 422 : 207
  return json({ ok: okCount > 0, accepted: okCount, rejected: results.length - okCount, results }, status)
}
