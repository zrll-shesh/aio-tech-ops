"use client"

import { useEffect, useState } from "react"
import { addDays, format } from "date-fns"
import { toast } from "sonner"
import { Camera, Check, Trash, X } from "lucide-react"
import type { Checklist, FieldReport, ReportCondition, ReportType } from "@/lib/types"
import { deleteRow, insertRow, updateRow, useTable } from "@/lib/store"
import { useAuth } from "@/lib/auth"
import { CHECKLIST_LABELS, EMPTY_CHECKLIST, REPORT_CONDITION_META, REPORT_TYPE_META } from "@/lib/constants"
import { cn, parseDate, todayISO } from "@/lib/utils"
import { Modal, useConfirm } from "@/components/ui/overlay"
import { Button, Field, Input, Select, Textarea } from "@/components/ui/primitives"
import { FileDrop, Lightbox, StoredImage } from "@/components/ui/files"
import { compressImage, deleteFile, uploadFile } from "@/lib/files"

const MAX_PHOTOS = 4

export const PEST_SUGGESTIONS = [
  "Wereng Coklat",
  "Penggerek Batang",
  "Walang Sangit",
  "Ulat Bawang",
  "Ulat Grayak",
  "Kutu Daun",
  "Thrips",
  "Lalat Buah",
]

export function ReportForm({
  open,
  onClose,
  report,
  defaultUnitId,
}: {
  open: boolean
  onClose: () => void
  report?: FieldReport | null
  defaultUnitId?: string | null
}) {
  const { user, canEdit } = useAuth()
  const confirm = useConfirm()
  const { rows: units } = useTable("trap_units")
  const { rows: profiles } = useTable("profiles")
  const editing = !!report

  const [unitId, setUnitId] = useState(report?.unit_id ?? defaultUnitId ?? units[0]?.id ?? "")
  const [officer, setOfficer] = useState(report?.officer_id ?? user?.id ?? "")
  const [date, setDate] = useState(report?.visit_date ?? todayISO())
  const [type, setType] = useState<ReportType>(report?.type ?? "inspeksi")
  const [condition, setCondition] = useState<ReportCondition>(report?.condition ?? "baik")
  const [checklist, setChecklist] = useState<Checklist>(report?.checklist ?? EMPTY_CHECKLIST)
  const [pestCount, setPestCount] = useState(String(report?.pest_count ?? 0))
  const [pest, setPest] = useState(report?.dominant_pest ?? "")
  const [notes, setNotes] = useState(report?.notes ?? "")
  const [saving, setSaving] = useState(false)
  const [kept, setKept] = useState<string[]>(report?.photos ?? [])
  const [fresh, setFresh] = useState<{ file: File, preview: string }[]>([])
  const [viewer, setViewer] = useState<number | null>(null)

  useEffect(() => {
    return () => fresh.forEach((f) => URL.revokeObjectURL(f.preview))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const addPhotos = (files: File[]) => {
    const room = MAX_PHOTOS - kept.length - fresh.length
    const images = files.filter((f) => f.type.startsWith("image/"))
    if (images.length < files.length) toast.error("Hanya file gambar yang bisa ditambahkan")
    if (images.length > room) toast.error(`Maksimal ${MAX_PHOTOS} foto per laporan`)
    setFresh((cur) => [...cur, ...images.slice(0, Math.max(0, room)).map((file) => ({ file, preview: URL.createObjectURL(file) }))])
  }

  const done = Object.values(checklist).filter(Boolean).length
  const total = Object.keys(checklist).length

  const save = async () => {
    if (!unitId) return toast.error("Pilih unit perangkap")
    setSaving(true)
    const unit = units.find((u) => u.id === unitId)
    let photos: string[] = kept
    try {
      const uploaded: string[] = []
      for (const f of fresh) {
        const blob = await compressImage(f.file)
        uploaded.push(await uploadFile(blob, "lapangan", f.file.name.replace(/\.[^.]+$/, ".jpg")))
      }
      photos = [...kept, ...uploaded]
    } catch (e) {
      setSaving(false)
      toast.error(e instanceof Error ? e.message : "Gagal mengunggah foto")
      return
    }
    const removed = (report?.photos ?? []).filter((r) => !kept.includes(r))
    const payload = {
      unit_id: unitId,
      officer_id: officer || null,
      visit_date: date,
      type,
      condition,
      checklist,
      pest_count: Math.max(0, Math.round(Number(pestCount) || 0)),
      dominant_pest: pest.trim(),
      notes: notes.trim(),
      photos,
    }
    const label = `${unit?.code ?? "Unit"} ${REPORT_TYPE_META[type].label}`
    try {
      if (editing && report) {
        await updateRow("field_reports", report.id, payload, { label })
        toast.success("Laporan diperbarui")
      } else {
        await insertRow("field_reports", payload, {
          label,
          message: `mengirim laporan ${REPORT_TYPE_META[type].label.toLowerCase()} untuk unit "${unit?.code ?? ""}"`,
        })
        if (unit && (type === "maintenance" || type === "instalasi")) {
          const visit = parseDate(date) ?? new Date()
          await updateRow(
            "trap_units",
            unit.id,
            {
              last_service_at: date,
              next_service_at: format(addDays(visit, 30), "yyyy-MM-dd"),
              status: condition === "kritis" ? "maintenance" : "aktif",
              installed_at: type === "instalasi" ? date : unit.installed_at,
            },
            { silent: true },
          )
        } else if (unit && type === "pencabutan") {
          await updateRow("trap_units", unit.id, { status: "gudang", next_service_at: null }, { silent: true })
        }
        toast.success("Laporan tersimpan")
      }
      await Promise.all(removed.map((r) => deleteFile(r)))
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan laporan")
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!report) return
    const ok = await confirm({
      title: "Hapus laporan?",
      description: "Laporan kunjungan ini akan dihapus permanen.",
      confirmLabel: "Hapus",
      danger: true,
    })
    if (!ok) return
    try {
      await deleteRow("field_reports", report.id, { label: "laporan lapangan" })
      await Promise.all(report.photos.map((r) => deleteFile(r)))
      toast.success("Laporan dihapus")
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus")
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={editing ? (canEdit ? "Edit Laporan Lapangan" : "Detail Laporan") : "Laporan Lapangan Baru"}
      description="Isi setelah kunjungan. Laporan maintenance dan instalasi otomatis memperbarui jadwal servis unit."
      footer={
        canEdit ? (
          <>
            {editing ? (
              <Button variant="ghost" icon={Trash} onClick={() => void remove()} className="mr-auto text-rose-600">
                Hapus
              </Button>
            ) : null}
            <Button variant="secondary" onClick={onClose}>
              Batal
            </Button>
            <Button onClick={() => void save()} loading={saving}>
              Simpan laporan
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={onClose}>
            Tutup
          </Button>
        )
      }
    >
      <fieldset disabled={!canEdit} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Unit perangkap" required>
            <Select value={unitId} onChange={(e) => setUnitId(e.target.value)}>
              <option value="">Pilih unit</option>
              {[...units]
                .sort((a, b) => a.code.localeCompare(b.code))
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.code} {u.name}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Petugas">
            <Select value={officer} onChange={(e) => setOfficer(e.target.value)}>
              <option value="">Pilih petugas</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tanggal kunjungan">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Jenis kunjungan">
            <Select value={type} onChange={(e) => setType(e.target.value as ReportType)}>
              {(Object.keys(REPORT_TYPE_META) as ReportType[])
                .filter((t) => t !== "otomatis" || type === "otomatis")
                .map((t) => (
                  <option key={t} value={t}>
                    {REPORT_TYPE_META[t].label}
                  </option>
                ))}
            </Select>
          </Field>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-semibold text-ink-2">Checklist pengecekan</p>
            <span className="text-xs font-bold text-ink-3">
              {done}/{total} beres
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(Object.keys(CHECKLIST_LABELS) as (keyof Checklist)[]).map((k) => {
              const on = checklist[k]
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setChecklist((c) => ({ ...c, [k]: !c[k] }))}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition",
                    on
                      ? "border-brand-300 bg-brand-50 text-brand-900 dark:border-brand-700 dark:bg-brand-900/40 dark:text-brand-100"
                      : "border-line text-ink-2 hover:bg-surface-2",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
                      on ? "border-brand-600 bg-brand-600 text-white" : "border-line",
                    )}
                  >
                    {on ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}
                  </span>
                  {CHECKLIST_LABELS[k]}
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Jumlah serangga terhitung" hint="Dari kamera AI atau hitung manual">
            <Input type="number" min={0} value={pestCount} onChange={(e) => setPestCount(e.target.value)} />
          </Field>
          <Field label="Hama dominan">
            <Input value={pest} onChange={(e) => setPest(e.target.value)} list="pest-suggestions" placeholder="Contoh: Wereng Coklat" />
            <datalist id="pest-suggestions">
              {PEST_SUGGESTIONS.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </Field>
          <Field label="Kesimpulan kondisi">
            <Select value={condition} onChange={(e) => setCondition(e.target.value as ReportCondition)}>
              {(Object.keys(REPORT_CONDITION_META) as ReportCondition[]).map((c) => (
                <option key={c} value={c}>
                  {REPORT_CONDITION_META[c].label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Catatan lapangan">
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
            placeholder="Temuan, keluhan mitra, kondisi cuaca, atau rekomendasi"
          />
        </Field>
      </fieldset>

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-2">
            <Camera className="h-3.5 w-3.5" /> Foto lapangan
          </p>
          <span className="text-[11px] text-ink-3">
            {kept.length + fresh.length}/{MAX_PHOTOS} foto, otomatis dikompres
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {kept.map((ref, i) => (
            <div key={ref} className="group relative aspect-square overflow-hidden rounded-xl ring-1 ring-[var(--line)]">
              <button type="button" onClick={() => setViewer(i)} className="h-full w-full" aria-label={`Lihat foto ${i + 1}`}>
                <StoredImage refId={ref} alt={`Foto ${i + 1}`} className="h-full w-full transition group-hover:scale-105" />
              </button>
              {canEdit ? (
                <button
                  type="button"
                  aria-label="Hapus foto"
                  onClick={() => setKept((k) => k.filter((x) => x !== ref))}
                  className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white opacity-90 hover:bg-black/80"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          ))}
          {fresh.map((f, i) => (
            <div key={f.preview} className="relative aspect-square overflow-hidden rounded-xl ring-2 ring-brand-300">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.preview} alt={`Foto baru ${i + 1}`} className="h-full w-full object-cover" />
              <span className="absolute bottom-1.5 left-1.5 rounded-md bg-brand-700 px-1.5 py-0.5 text-[10px] font-bold text-white">
                Baru
              </span>
              <button
                type="button"
                aria-label="Batalkan foto"
                onClick={() => {
                  URL.revokeObjectURL(f.preview)
                  setFresh((cur) => cur.filter((x) => x.preview !== f.preview))
                }}
                className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {canEdit && kept.length + fresh.length < MAX_PHOTOS ? (
            <div className="aspect-square">
              <FileDrop compact multiple accept="image/*" onFiles={addPhotos} />
            </div>
          ) : null}
        </div>
        {!canEdit && kept.length === 0 ? <p className="text-xs text-ink-3">Tidak ada foto.</p> : null}
      </div>
      <Lightbox refs={kept} index={viewer} onClose={() => setViewer(null)} onIndex={setViewer} />
    </Modal>
  )
}
