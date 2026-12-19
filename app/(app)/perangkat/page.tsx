"use client"

import { Suspense, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import {
  BatteryMedium,
  CalendarClock,
  Camera,
  ClipboardPlus,
  Cpu,
  Handshake,
  MapPin,
  Pencil,
  Plus,
  ScanLine,
  Sprout,
  Trash,
  Wrench,
} from "lucide-react"
import { useAuth } from "@/lib/auth"
import { deleteRow, updateRow, useTable } from "@/lib/store"
import { serviceDue, unitSignal } from "@/lib/insights"
import { DOT_CLASS, PEST_ALERT_THRESHOLD, REPORT_CONDITION_META, TONE_CLASS, UNIT_STATUSES, UNIT_STATUS_META } from "@/lib/constants"
import type { Tone } from "@/lib/constants"
import type { TrapUnit, UnitStatus } from "@/lib/types"
import { cn, dueLabel, fmtDate, shiftDate, todayISO } from "@/lib/utils"
import { UnitMap } from "@/components/features/UnitMap"
import { UnitForm } from "@/components/features/UnitForm"
import { ChartStats, TrendChart } from "@/components/charts/Charts"
import { useConfirm } from "@/components/ui/overlay"
import { Lightbox, StoredImage } from "@/components/ui/files"

const SIGNAL_TEXT: Record<Tone, string> = {
  green: "text-emerald-700 dark:text-emerald-300",
  amber: "text-amber-700 dark:text-amber-300",
  red: "text-rose-600 dark:text-rose-300",
  slate: "text-ink-3",
  blue: "text-sky-700 dark:text-sky-300",
  purple: "text-violet-700 dark:text-violet-300",
  brown: "text-amber-800 dark:text-amber-200",
}
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  LinkButton,
  PageHeader,
  Progress,
  SearchInput,
  Skeleton,
} from "@/components/ui/primitives"

export default function PerangkatPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[600px] rounded-3xl" />}>
      <Perangkat />
    </Suspense>
  )
}

function Perangkat() {
  const { canEdit } = useAuth()
  const confirm = useConfirm()
  const params = useSearchParams()
  const router = useRouter()
  const units = useTable("trap_units")
  const partners = useTable("partners")
  const reports = useTable("field_reports")
  const [statusFilter, setStatusFilter] = useState<"semua" | UnitStatus>("semua")
  const [q, setQ] = useState("")
  const [form, setForm] = useState<{ open: boolean, unit: TrapUnit | null }>({ open: false, unit: null })
  const [viewer, setViewer] = useState<number | null>(null)
  const selectedId = params.get("unit")

  const select = (id: string | null) => router.replace(id ? `/perangkat?unit=${id}` : "/perangkat", { scroll: false })

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return units.rows
      .filter((u) => statusFilter === "semua" || u.status === statusFilter)
      .filter((u) => !term || [u.code, u.name, u.location_name, u.commodity].some((s) => s.toLowerCase().includes(term)))
      .sort((a, b) => a.code.localeCompare(b.code))
  }, [units.rows, statusFilter, q])

  const counts = useMemo(() => {
    const c = Object.fromEntries(UNIT_STATUSES.map((s) => [s, units.rows.filter((u) => u.status === s).length])) as Record<
      UnitStatus,
      number
    >
    const deployed = units.rows.filter((u) => u.status !== "gudang")
    const avgBattery = deployed.length ? Math.round(deployed.reduce((s, u) => s + u.battery, 0) / deployed.length) : 0
    const due = units.rows.filter((u) => serviceDue(u, 7)).length
    return { ...c, avgBattery, due, total: units.rows.length }
  }, [units.rows])

  const selected = units.rows.find((u) => u.id === selectedId) ?? null
  const partner = partners.rows.find((p) => p.id === selected?.partner_id)
  const unitReports = useMemo(
    () => reports.rows.filter((r) => r.unit_id === selectedId).sort((a, b) => a.visit_date.localeCompare(b.visit_date)),
    [reports.rows, selectedId],
  )

  const unitPhotos = useMemo(
    () => [...unitReports].reverse().flatMap((r) => (r.photos ?? []).map((ref) => ({ ref, date: r.visit_date }))),
    [unitReports],
  )

  const quickStatus = async (u: TrapUnit, status: UnitStatus) => {
    try {
      const patch: Partial<TrapUnit> = { status }
      if (status === "aktif" && u.status === "maintenance") {
        patch.last_service_at = todayISO()
        patch.next_service_at = shiftDate(30)
      }
      await updateRow("trap_units", u.id, patch, {
        label: u.code,
        message: `mengubah status unit "${u.code}" menjadi ${UNIT_STATUS_META[status].label}`,
      })
      toast.success(`${u.code} sekarang ${UNIT_STATUS_META[status].label}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memperbarui status")
    }
  }

  const remove = async (u: TrapUnit) => {
    const ok = await confirm({
      title: `Hapus ${u.code}?`,
      description: "Unit dan seluruh laporan lapangannya akan dihapus.",
      confirmLabel: "Hapus",
      danger: true,
    })
    if (!ok) return
    try {
      await deleteRow("trap_units", u.id, { label: u.code })
      select(null)
      toast.success("Unit dihapus")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus")
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Lapangan"
        title="Unit Perangkap AIO PestGuard"
        description="Peta sebaran unit di lahan mitra lengkap dengan status, daya baterai, dan jadwal perawatan. Klik titik di peta untuk melihat detail dan riwayat tangkapan hama."
        actions={
          canEdit ? (
            <Button icon={Plus} onClick={() => setForm({ open: true, unit: null })}>
              Tambah unit
            </Button>
          ) : null
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {UNIT_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter((f) => (f === s ? "semua" : s))}
            className={cn("card card-hover p-4 text-left", statusFilter === s && "ring-2 ring-brand-400")}
          >
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: UNIT_STATUS_META[s].color }} />
              <span className="text-xs font-semibold text-ink-2">{UNIT_STATUS_META[s].label}</span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-ink tabular-nums">{counts[s]}</p>
            <p className="text-[11px] text-ink-3">{UNIT_STATUS_META[s].desc}</p>
          </button>
        ))}
        <div className="card p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink-2">
            <BatteryMedium className="h-4 w-4 text-brand-600" /> Rata-rata baterai
          </div>
          <p className="mt-2 text-2xl font-extrabold text-ink tabular-nums">{counts.avgBattery}%</p>
          <Progress value={counts.avgBattery} className="mt-2" tone={counts.avgBattery < 40 ? "amber" : "green"} />
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink-2">
            <Wrench className="h-4 w-4 text-earth-500" /> Servis 7 hari
          </div>
          <p className="mt-2 text-2xl font-extrabold text-ink tabular-nums">{counts.due}</p>
          <p className="text-[11px] text-ink-3">Termasuk yang sudah lewat jadwal</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card className="p-3">
            {units.loading ? (
              <Skeleton className="h-[440px]" />
            ) : (
              <UnitMap units={filtered} selectedId={selectedId} onSelect={(id) => select(id)} height={440} />
            )}
            <div className="flex flex-wrap items-center gap-4 px-2 pt-3 pb-1">
              {UNIT_STATUSES.map((s) => (
                <span key={s} className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-[var(--surface)]"
                    style={{ background: UNIT_STATUS_META[s].color }}
                  />
                  {UNIT_STATUS_META[s].label}
                </span>
              ))}
            </div>
          </Card>

          {selected ? (
            <Card className="overflow-hidden">
              <div className="flex flex-col gap-4 border-b border-line bg-gradient-to-br from-brand-50/80 to-surface p-5 sm:flex-row sm:items-start sm:justify-between dark:from-brand-950/60">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-ink-3">{selected.code}</span>
                    <Badge tone={UNIT_STATUS_META[selected.status].tone} dot>
                      {UNIT_STATUS_META[selected.status].label}
                    </Badge>
                  </div>
                  <h2 className="mt-1 text-xl font-extrabold tracking-tight text-ink">{selected.name}</h2>
                  <p className="mt-1 flex items-center gap-1 text-sm text-ink-2">
                    <MapPin className="h-3.5 w-3.5" /> {selected.location_name}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <LinkButton href={`/lapangan?unit=${selected.id}&baru=1`} size="sm" variant="secondary" icon={ClipboardPlus}>
                    Laporan
                  </LinkButton>
                  {canEdit ? (
                    <>
                      {selected.status === "aktif" ? (
                        <Button size="sm" variant="secondary" icon={Wrench} onClick={() => void quickStatus(selected, "maintenance")}>
                          Maintenance
                        </Button>
                      ) : selected.status !== "gudang" ? (
                        <Button size="sm" variant="soft" icon={ScanLine} onClick={() => void quickStatus(selected, "aktif")}>
                          Aktifkan
                        </Button>
                      ) : null}
                      <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setForm({ open: true, unit: selected })}>
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={Trash}
                        onClick={() => void remove(selected)}
                        className="text-rose-600"
                        aria-label="Hapus unit"
                      />
                    </>
                  ) : null}
                </div>
              </div>
              {selected.status !== "gudang" ? (
                <div
                  className={cn(
                    "mx-5 mt-5 flex items-center gap-3 rounded-2xl px-4 py-3 ring-1 ring-inset",
                    TONE_CLASS[unitSignal(selected).tone],
                  )}
                >
                  <span className="relative flex h-2.5 w-2.5">
                    {unitSignal(selected).online ? (
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-60" />
                    ) : null}
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-current" />
                  </span>
                  <p className="text-[13px] font-semibold">{unitSignal(selected).label}</p>
                  <p className="ml-auto hidden text-[11px] opacity-80 sm:block">Diperbarui otomatis saat alat mengirim data</p>
                </div>
              ) : null}
              <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { icon: BatteryMedium, label: "Baterai", value: `${selected.battery}%` },
                  { icon: Sprout, label: "Komoditas", value: selected.commodity },
                  { icon: Cpu, label: "Firmware", value: selected.firmware || "Tidak dicatat" },
                  { icon: Handshake, label: "Mitra", value: partner?.name ?? "Belum ada" },
                  { icon: CalendarClock, label: "Terpasang", value: fmtDate(selected.installed_at) },
                  { icon: Wrench, label: "Servis terakhir", value: fmtDate(selected.last_service_at) },
                  {
                    icon: CalendarClock,
                    label: "Servis berikutnya",
                    value: selected.next_service_at
                      ? `${fmtDate(selected.next_service_at, "d MMM")} (${dueLabel(selected.next_service_at).toLowerCase()})`
                      : "Belum dijadwalkan",
                  },
                  { icon: MapPin, label: "Koordinat", value: `${selected.latitude.toFixed(4)}, ${selected.longitude.toFixed(4)}` },
                ].map((m) => (
                  <div key={m.label}>
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-3">
                      <m.icon className="h-3.5 w-3.5" /> {m.label}
                    </p>
                    <p className="mt-1 text-sm font-bold text-ink">{m.value}</p>
                  </div>
                ))}
              </div>
              {selected.notes ? (
                <p className="mx-5 mb-5 rounded-2xl bg-amber-50 p-3.5 text-[13px] leading-relaxed text-amber-900 ring-1 ring-amber-200/70 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-900">
                  {selected.notes}
                </p>
              ) : null}
              {unitPhotos.length ? (
                <div className="border-t border-line p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-sm font-bold text-ink">
                      <Camera className="h-4 w-4 text-ink-3" /> Foto terbaru dari lapangan
                    </p>
                    <span className="text-xs text-ink-3">{unitPhotos.length} foto</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                    {unitPhotos.slice(0, 12).map((p, i) => (
                      <button
                        key={p.ref}
                        type="button"
                        onClick={() => setViewer(i)}
                        className="group relative aspect-square overflow-hidden rounded-xl ring-1 ring-[var(--line)]"
                        aria-label={`Foto ${fmtDate(p.date)}`}
                      >
                        <StoredImage
                          refId={p.ref}
                          alt={`Foto lapangan ${fmtDate(p.date)}`}
                          className="h-full w-full transition group-hover:scale-105"
                        />
                        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-1.5 pt-4 pb-1 text-left text-[10px] font-semibold text-white">
                          {fmtDate(p.date, "d MMM")}
                        </span>
                      </button>
                    ))}
                  </div>
                  <Lightbox
                    refs={unitPhotos.slice(0, 12).map((p) => p.ref)}
                    index={viewer}
                    onClose={() => setViewer(null)}
                    onIndex={setViewer}
                  />
                </div>
              ) : null}
              <div className="border-t border-line p-5">
                <p className="text-sm font-bold text-ink">Riwayat tangkapan hama</p>
                <p className="text-xs text-ink-3">Jumlah serangga terhitung pada setiap kunjungan lapangan</p>
                {unitReports.length < 2 ? (
                  <p className="mt-4 text-sm text-ink-3">Belum cukup laporan untuk membentuk tren.</p>
                ) : (
                  <div className="mt-4">
                    {(() => {
                      const vals = unitReports.map((r) => r.pest_count)
                      const avg = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
                      const last = vals[vals.length - 1]
                      const prev = vals[vals.length - 2]
                      const change = prev ? Math.round(((last - prev) / prev) * 100) : 0
                      const over = vals.filter((v) => v >= PEST_ALERT_THRESHOLD).length
                      return (
                        <ChartStats
                          items={[
                            { label: "Rata-rata", value: `${avg} ekor`, hint: `${vals.length} kunjungan` },
                            {
                              label: "Tertinggi",
                              value: `${Math.max(...vals)} ekor`,
                              hint: fmtDate(unitReports[vals.indexOf(Math.max(...vals))].visit_date, "d MMM yyyy"),
                            },
                            {
                              label: "Kunjungan terakhir",
                              value: `${last} ekor`,
                              hint: `${change > 0 ? "naik" : change < 0 ? "turun" : "sama"} ${Math.abs(change)}% dari sebelumnya`,
                              tone: change > 15 ? "bad" : "default",
                            },
                            {
                              label: "Di atas ambang",
                              value: `${over} kali`,
                              hint: `ambang ${PEST_ALERT_THRESHOLD} ekor`,
                              tone: over ? "warn" : "good",
                            },
                          ]}
                        />
                      )
                    })()}
                    <TrendChart
                      area
                      height={220}
                      unit="ekor"
                      showAverage
                      markPeak
                      refLines={[{ y: PEST_ALERT_THRESHOLD, label: `Ambang waspada ${PEST_ALERT_THRESHOLD}`, tone: "warn" }]}
                      data={unitReports.map((r) => ({
                        label: fmtDate(r.visit_date, "d MMM"),
                        _range: `${fmtDate(r.visit_date, "EEEE, d MMMM yyyy")}`,
                        _meta: `${r.dominant_pest || "Hama tidak dicatat"}. Kondisi ${REPORT_CONDITION_META[r.condition].label.toLowerCase()}.`,
                        hama: r.pest_count,
                      }))}
                      series={[{ key: "hama", name: "Serangga" }]}
                    />
                  </div>
                )}
              </div>
            </Card>
          ) : null}
        </div>

        <Card className="flex max-h-[calc(100vh-140px)] flex-col overflow-hidden xl:sticky xl:top-24">
          <div className="border-b border-line p-4">
            <CardHeader
              icon={ScanLine}
              title={`Daftar unit (${filtered.length})`}
              subtitle={statusFilter === "semua" ? "Semua status" : `Status ${UNIT_STATUS_META[statusFilter].label}`}
            />
            <SearchInput value={q} onChange={setQ} placeholder="Cari kode, nama, lokasi" className="mt-3" />
          </div>
          <div className="scroll-thin flex-1 space-y-1 overflow-y-auto p-2">
            {filtered.length === 0 ? (
              <EmptyState icon={ScanLine} title="Tidak ada unit" description="Ubah filter atau tambahkan unit baru." />
            ) : (
              filtered.map((u) => {
                const meta = UNIT_STATUS_META[u.status]
                const due = serviceDue(u, 3)
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => select(u.id === selectedId ? null : u.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-2xl p-3 text-left transition",
                      u.id === selectedId
                        ? "bg-brand-50 ring-1 ring-brand-300 dark:bg-brand-900/40 dark:ring-brand-700"
                        : "hover:bg-surface-2",
                    )}
                  >
                    <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 ring-1 ring-[var(--line)]">
                      <ScanLine className="h-5 w-5 text-ink-2" />
                      <span
                        className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-[var(--surface)]"
                        style={{ background: meta.color }}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-ink">
                        {u.code} <span className="font-semibold text-ink-2">{u.name}</span>
                      </p>
                      <p className="truncate text-xs text-ink-3">{u.location_name}</p>
                      {u.status !== "gudang" ? (
                        <p
                          className={cn("mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold", SIGNAL_TEXT[unitSignal(u).tone])}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              DOT_CLASS[unitSignal(u).tone],
                              unitSignal(u).online && "animate-pulse",
                            )}
                          />
                          {unitSignal(u).short}
                        </p>
                      ) : null}
                      {due ? (
                        <p className="mt-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                          Servis {dueLabel(u.next_service_at).toLowerCase()}
                        </p>
                      ) : null}
                    </div>
                    <div className="w-14 text-right">
                      <p className={cn("text-xs font-bold tabular-nums", u.battery < 25 ? "text-rose-600" : "text-ink")}>{u.battery}%</p>
                      <Progress value={u.battery} tone={u.battery < 25 ? "red" : u.battery < 50 ? "amber" : "green"} className="mt-1" />
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </Card>
      </div>

      {form.open ? <UnitForm open onClose={() => setForm({ open: false, unit: null })} unit={form.unit} /> : null}
    </div>
  )
}
