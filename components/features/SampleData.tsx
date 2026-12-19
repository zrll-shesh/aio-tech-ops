"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import { DatabaseZap, FlaskConical, Sparkles, Trash } from "lucide-react"
import { useAuth } from "@/lib/auth"
import { useTable } from "@/lib/store"
import { loadSampleData, removeSampleData, sampleIds } from "@/lib/sample"
import { FIXED_IDS } from "@/lib/fixed"
import { useConfirm } from "@/components/ui/overlay"
import { Badge, Button, Card, CardHeader } from "@/components/ui/primitives"

function useSampleState() {
  const meetings = useTable("meetings")
  const tasks = useTable("tasks")
  const purchases = useTable("purchases")
  const units = useTable("trap_units")
  return useMemo(() => {
    const ids = sampleIds()
    const count = (rows: { id: string }[], list: string[]) => {
      const set = new Set(list)
      return rows.filter((r) => set.has(r.id)).length
    }
    const present =
      count(meetings.rows, ids.meetings) +
      count(tasks.rows, ids.tasks) +
      count(purchases.rows, ids.purchases) +
      count(units.rows, ids.trap_units)
    const ownRows = (rows: { id: string }[], list: string[]) => {
      const set = new Set(list)
      return rows.filter((r) => !set.has(r.id) && !FIXED_IDS.has(r.id)).length
    }
    const own =
      ownRows(meetings.rows, ids.meetings) +
      ownRows(tasks.rows, ids.tasks) +
      ownRows(purchases.rows, ids.purchases) +
      ownRows(units.rows, ids.trap_units)
    return {
      present,
      empty: own === 0,
      loading: meetings.loading || tasks.loading || purchases.loading || units.loading,
    }
  }, [meetings, tasks, purchases, units])
}

function useSampleActions() {
  const { user } = useAuth()
  const confirm = useConfirm()
  const [busy, setBusy] = useState<"load" | "remove" | null>(null)

  const load = async () => {
    if (!user) return
    const ok = await confirm({
      title: "Isi data contoh?",
      description:
        "Semua modul akan diisi sekaligus: notulensi, jadwal, tugas, inventaris dan peminjaman, pengadaan kas operasional, unit perangkap, laporan lapangan, mitra, dokumen, dan 6 anggota contoh. Tanggalnya mengikuti hari ini sehingga semua grafik dan insight langsung terisi. Data contoh bisa dihapus kapan saja tanpa menyentuh data asli tim maupun RAB Operation.",
      confirmLabel: "Isi data contoh",
    })
    if (!ok) return
    setBusy("load")
    try {
      const res = await loadSampleData(user)
      toast.success(res.inserted ? `${res.inserted} data contoh ditambahkan` : "Data contoh sudah lengkap", {
        description: res.inserted ? "Buka Dashboard dan Analitik untuk melihat hasilnya." : undefined,
      })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengisi data contoh", {
        description: "Data yang sempat masuk bisa dihapus dengan tombol Hapus data contoh.",
      })
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    const ok = await confirm({
      title: "Hapus data contoh?",
      description: "Data contoh di semua modul beserta anggota contoh akan dihapus. RAB Operation dan data yang dibuat tim tetap aman.",
      confirmLabel: "Hapus data contoh",
      danger: true,
    })
    if (!ok) return
    setBusy("remove")
    try {
      const n = await removeSampleData()
      toast.success(`${n} data contoh dihapus`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus data contoh")
    } finally {
      setBusy(null)
    }
  }

  return { load, remove, busy }
}

/** Kartu di halaman Pengaturan. */
export function SampleDataCard() {
  const { mode, isAdmin } = useAuth()
  const state = useSampleState()
  const { load, remove, busy } = useSampleActions()
  const active = state.present > 0

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={FlaskConical}
        title="Data contoh"
        subtitle="Lihat bentuk insight dan grafik sebelum data asli terkumpul"
        action={
          active ? (
            <Badge tone="amber" dot>
              Sedang dipakai
            </Badge>
          ) : null
        }
      />
      <p className="mt-4 text-sm leading-relaxed text-ink-2">
        {active
          ? "Semua modul sedang berisi data contoh. Hapus kapan saja dengan satu klik, data asli tim tidak ikut terhapus."
          : "Satu klik mengisi semua modul sekaligus dengan data contoh bertanggal hari ini: notulensi, jadwal, tugas, inventaris, pengadaan, unit perangkap, laporan lapangan, mitra, dokumen, dan anggota."}
      </p>
      <p className="mt-2 text-xs leading-relaxed text-ink-3">
        RAB Divisi Operation Pertamuda 2026 adalah data tetap, jadi selalu tampil dan tidak ikut terhapus.
        {mode === "demo" ? " Di Mode Demo semua data tersimpan di browser ini saja." : ""}
      </p>
      {isAdmin ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {active ? (
            <Button variant="secondary" icon={Trash} className="text-rose-600" loading={busy === "remove"} onClick={() => void remove()}>
              Hapus data contoh
            </Button>
          ) : (
            <Button icon={Sparkles} loading={busy === "load"} onClick={() => void load()}>
              Pakai data contoh di semua modul
            </Button>
          )}
        </div>
      ) : (
        <p className="mt-3 text-xs text-ink-3">Hanya admin yang dapat mengisi atau menghapus data contoh.</p>
      )}
    </Card>
  )
}

/** Banner di Dashboard: ajakan saat database kosong, atau pengingat saat data contoh sedang dipakai. */
export function SampleDataBanner() {
  const { isAdmin } = useAuth()
  const state = useSampleState()
  const { load, remove, busy } = useSampleActions()

  if (state.loading) return null

  if (state.present > 0) return <ActiveBanner canRemove={isAdmin} busy={busy === "remove"} onRemove={() => void remove()} />
  if (!state.empty || !isAdmin) return null
  return <EmptyBanner busy={busy === "load"} onLoad={() => void load()} />
}

export function ActiveBanner({ canRemove, busy, onRemove }: { canRemove: boolean, busy: boolean, onRemove: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200 sm:flex-row sm:items-center dark:bg-amber-950/30 dark:ring-amber-900">
      <FlaskConical className="hidden h-5 w-5 shrink-0 text-amber-700 sm:block dark:text-amber-300" />
      <p className="flex-1 text-[13px] leading-relaxed text-amber-900 dark:text-amber-100">
        <b>Sedang menampilkan data contoh di semua modul.</b> Angka dan grafik belum mencerminkan kondisi asli tim, kecuali RAB Operation.
      </p>
      {canRemove ? (
        <Button size="sm" variant="secondary" icon={Trash} loading={busy} onClick={onRemove}>
          Hapus data contoh
        </Button>
      ) : null}
    </div>
  )
}

export function EmptyBanner({ busy, onLoad }: { busy: boolean, onLoad: () => void }) {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 via-brand-800 to-brand-950 p-5 text-white shadow-lg sm:p-6">
      <div className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-leaf-300/20 blur-3xl" />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
          <DatabaseZap className="h-6 w-6 text-leaf-300" />
        </span>
        <div className="flex-1">
          <p className="text-base font-extrabold">Belum ada data operasional</p>
          <p className="mt-1 text-sm leading-relaxed text-white/75">
            Satu klik mengisi semua modul dengan data contoh, supaya insight, grafik, dan alur kerja terlihat utuh. Bisa dihapus kapan saja
            tanpa menyentuh data asli dan RAB Operation.
          </p>
        </div>
        <Button variant="secondary" icon={Sparkles} loading={busy} onClick={onLoad} className="shrink-0">
          Pakai data contoh di semua modul
        </Button>
      </div>
    </div>
  )
}
