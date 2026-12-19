"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Bug, Camera, ClipboardCheck, ClipboardList, Gauge, Plus, Siren, TrendingUp } from "lucide-react"
import { useAuth } from "@/lib/auth"
import { useTable } from "@/lib/store"
import { buildBuckets, countInBuckets } from "@/lib/insights"
import { COMMODITIES, PEST_ALERT_THRESHOLD, REPORT_CONDITION_META, REPORT_TYPE_META } from "@/lib/constants"
import type { Commodity, FieldReport, ReportCondition, ReportType } from "@/lib/types"
import { cn, daysUntil, fmtDate, pct } from "@/lib/utils"
import { ReportForm } from "@/components/features/ReportForm"
import { StatCard } from "@/components/features/StatCard"
import { Bars, ChartCard, TrendChart } from "@/components/charts/Charts"
import { Avatar, Badge, Card, EmptyState, PageHeader, Progress, Select, Skeleton, Button } from "@/components/ui/primitives"
import { useQuickAdd } from "@/lib/quickAdd"

export default function LapanganPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[600px] rounded-3xl" />}>
      <Lapangan />
    </Suspense>
  )
}

function Lapangan() {
  const { canEdit } = useAuth()
  const params = useSearchParams()
  const router = useRouter()
  const reports = useTable("field_reports")
  const units = useTable("trap_units")
  const profiles = useTable("profiles")
  const [unitFilter, setUnitFilter] = useState(params.get("unit") ?? "semua")
  const [typeFilter, setTypeFilter] = useState<"semua" | ReportType>("semua")
  const [condFilter, setCondFilter] = useState<"semua" | ReportCondition>("semua")
  const [form, setForm] = useState<{ open: boolean, report: FieldReport | null, unitId?: string | null }>({ open: false, report: null })
  useQuickAdd("laporan", () => canEdit && setForm({ open: true, report: null }), false)

  useEffect(() => {
    if (params.get("baru") === "1" && canEdit) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm({ open: true, report: null, unitId: params.get("unit") })
    }
  }, [params, canEdit])

  const unitOf = (id: string | null) => units.rows.find((u) => u.id === id)
  const nameOf = (id: string | null) => profiles.rows.find((p) => p.id === id)?.full_name ?? (id ? "Petugas" : "Alat PestGuard")

  const stats = useMemo(() => {
    const last30 = reports.rows.filter((r) => {
      const n = daysUntil(r.visit_date)
      return n !== null && n >= -30
    })
    const prev30 = reports.rows.filter((r) => {
      const n = daysUntil(r.visit_date)
      return n !== null && n < -30 && n >= -60
    })
    const avg = (arr: FieldReport[]) => (arr.length ? Math.round(arr.reduce((s, r) => s + r.pest_count, 0) / arr.length) : 0)
    const manual30 = last30.filter((r) => r.type !== "otomatis")
    const manualPrev = prev30.filter((r) => r.type !== "otomatis")
    const checklistScore = manual30.length
      ? Math.round(
          (manual30.reduce((s, r) => s + Object.values(r.checklist).filter(Boolean).length / Object.keys(r.checklist).length, 0) /
            manual30.length) *
            100,
        )
      : 0
    return {
      visits: manual30.length,
      visitsDelta: manual30.length - manualPrev.length,
      avg: avg(last30),
      avgDelta: avg(prev30) ? Math.round(((avg(last30) - avg(prev30)) / avg(prev30)) * 100) : 0,
      critical: last30.filter((r) => r.condition !== "baik").length,
      checklistScore,
    }
  }, [reports.rows])

  const trend = useMemo(() => {
    const buckets = buildBuckets(90)
    const commodities: Commodity[] = COMMODITIES.filter((c) => units.rows.some((u) => u.commodity === c))
    const series = commodities.map((c) => {
      const rs = reports.rows.filter((r) => unitOf(r.unit_id)?.commodity === c)
      const sum = countInBuckets(
        rs,
        (r) => r.visit_date,
        buckets,
        (r) => r.pest_count,
      )
      const cnt = countInBuckets(rs, (r) => r.visit_date, buckets)
      return sum.map((s, i) => (cnt[i] ? Math.round(s / cnt[i]) : null))
    })
    const rows = buckets.map((b, i) => {
      const row: Record<string, string | number | null> = { label: b.label, _range: b.range }
      commodities.forEach((c, j) => {
        row[c] = series[j][i]
      })
      return row
    })
    const peak = commodities.map((c, j) => ({ c, max: Math.max(0, ...series[j].map((v) => v ?? 0)) })).sort((a, b) => b.max - a.max)[0]
    let peakRange = ""
    if (peak) {
      const j = commodities.indexOf(peak.c)
      const i = series[j].findIndex((v) => v === peak.max)
      peakRange = i >= 0 ? buckets[i].range : ""
    }
    const all = series.flat().filter((v): v is number => v !== null)
    const avg = all.length ? Math.round(all.reduce((a, b) => a + b, 0) / all.length) : 0
    const overWeeks = buckets.filter((_, i) => series.some((arr) => (arr[i] ?? 0) >= PEST_ALERT_THRESHOLD)).length
    const lastIdx = buckets.length - 1
    const prevIdx = buckets.length - 2
    const lastVals = series.map((arr) => arr[lastIdx]).filter((v): v is number => v !== null)
    const prevVals = series.map((arr) => arr[prevIdx]).filter((v): v is number => v !== null)
    const lastAvg = lastVals.length ? lastVals.reduce((a, b) => a + b, 0) / lastVals.length : null
    const prevAvg = prevVals.length ? prevVals.reduce((a, b) => a + b, 0) / prevVals.length : null
    const weekChange = lastAvg !== null && prevAvg ? Math.round(((lastAvg - prevAvg) / prevAvg) * 100) : null
    return { rows, commodities, peak, peakRange, avg, overWeeks, weekChange }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reports.rows, units.rows])

  const pestRank = useMemo(() => {
    const m = new Map<string, number>()
    reports.rows.forEach((r) => {
      if (r.dominant_pest) m.set(r.dominant_pest, (m.get(r.dominant_pest) ?? 0) + r.pest_count)
    })
    const grand = [...m.values()].reduce((a, b) => a + b, 0)
    const visits = new Map<string, number>()
    reports.rows.forEach((r) => {
      if (r.dominant_pest) visits.set(r.dominant_pest, (visits.get(r.dominant_pest) ?? 0) + 1)
    })
    return [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, total]) => ({
        label,
        total,
        _meta: `${grand ? Math.round((total / grand) * 100) : 0} persen dari seluruh tangkapan, dominan di ${visits.get(label) ?? 0} kunjungan`,
      }))
  }, [reports.rows])

  const filtered = useMemo(
    () =>
      reports.rows
        .filter((r) => unitFilter === "semua" || r.unit_id === unitFilter)
        .filter((r) => typeFilter === "semua" || r.type === typeFilter)
        .filter((r) => condFilter === "semua" || r.condition === condFilter)
        .sort((a, b) => b.visit_date.localeCompare(a.visit_date) || b.created_at.localeCompare(a.created_at)),
    [reports.rows, unitFilter, typeFilter, condFilter],
  )

  const closeForm = () => {
    setForm({ open: false, report: null })
    if (params.get("baru")) router.replace(unitFilter !== "semua" ? `/lapangan?unit=${unitFilter}` : "/lapangan")
  }

  return (
    <div>
      <PageHeader
        eyebrow="Lapangan"
        title="Laporan Lapangan"
        description="Catatan setiap kunjungan ke lahan mitra, mulai dari instalasi, inspeksi, sampai maintenance. Data jumlah serangga dipakai untuk membaca tren serangan hama per komoditas."
        actions={
          canEdit ? (
            <Button icon={Plus} onClick={() => setForm({ open: true, report: null, unitId: unitFilter !== "semua" ? unitFilter : null })}>
              Laporan baru
            </Button>
          ) : null
        }
      />

      <section className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          index={0}
          icon={ClipboardCheck}
          label="Kunjungan 30 hari"
          value={stats.visits}
          delta={stats.visitsDelta}
          deltaLabel={`${stats.visitsDelta >= 0 ? "+" : ""}${stats.visitsDelta} dari 30 hari sebelumnya`}
        />
        <StatCard
          index={1}
          icon={Bug}
          label="Rata-rata tangkapan"
          value={`${stats.avg} ekor`}
          delta={stats.avgDelta}
          invert
          deltaLabel={`${stats.avgDelta >= 0 ? "Naik" : "Turun"} ${Math.abs(stats.avgDelta)}% per kunjungan`}
          tone="brown"
        />
        <StatCard
          index={2}
          icon={Siren}
          label="Perlu tindak lanjut"
          value={stats.critical}
          delta={stats.critical ? -1 : 0}
          deltaLabel="Kondisi waspada atau kritis"
        />
        <StatCard
          index={3}
          icon={Gauge}
          label="Skor checklist"
          value={`${stats.checklistScore}%`}
          delta={stats.checklistScore >= 80 ? 1 : -1}
          deltaLabel="Rata-rata item pengecekan beres"
        />
      </section>

      <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <ChartCard
          icon={TrendingUp}
          title="Tren tangkapan hama per komoditas"
          subtitle="Rata-rata serangga per kunjungan, dikelompokkan per minggu selama 90 hari"
          stats={[
            { label: "Rata-rata", value: `${trend.avg} ekor`, hint: "per kunjungan" },
            {
              label: "Puncak",
              value: trend.peak ? `${trend.peak.max} ekor` : "0",
              hint: trend.peak ? `${trend.peak.c}, ${trend.peakRange}` : "",
            },
            {
              label: "Minggu waspada",
              value: `${trend.overWeeks} minggu`,
              hint: `di atas ${PEST_ALERT_THRESHOLD} ekor`,
              tone: trend.overWeeks ? "warn" : "good",
            },
            {
              label: "Minggu ini",
              value: trend.weekChange === null ? "Belum ada" : `${trend.weekChange > 0 ? "+" : ""}${trend.weekChange}%`,
              hint: "dibanding minggu lalu",
              tone: trend.weekChange === null ? "default" : trend.weekChange > 15 ? "bad" : "good",
            },
          ]}
          table={{
            columns: ["Minggu", ...trend.commodities],
            rows: trend.rows.map((r) => [
              r._range as string,
              ...trend.commodities.map((c) => (r[c] === null ? "Tidak ada kunjungan" : (r[c] as number))),
            ]),
          }}
          insight={
            trend.peak ? (
              <>
                Puncak serangan tertinggi terjadi di lahan <b className="text-ink">{trend.peak.c.toLowerCase()}</b> dengan rata-rata{" "}
                {trend.peak.max} serangga per kunjungan. Angka yang terus naik selama dua sampai tiga minggu berturut-turut adalah sinyal
                untuk memberi rekomendasi pengendalian lebih awal ke mitra.
              </>
            ) : null
          }
        >
          <TrendChart
            data={trend.rows}
            series={trend.commodities.map((c) => ({ key: c, name: c }))}
            height={280}
            unit="ekor"
            summary="avg"
            refLines={[{ y: PEST_ALERT_THRESHOLD, label: `Ambang waspada ${PEST_ALERT_THRESHOLD}`, tone: "warn" }]}
          />
        </ChartCard>

        <ChartCard
          icon={Bug}
          title="Hama paling banyak tertangkap"
          subtitle="Total serangga per jenis hama dominan"
          table={{ columns: ["Hama", "Total"], rows: pestRank.map((r) => [r.label, r.total]) }}
          insight={
            pestRank[0] ? (
              <>
                <b className="text-ink">{pestRank[0].label}</b> menyumbang{" "}
                {pct(
                  pestRank[0].total,
                  pestRank.reduce((s, r) => s + r.total, 0),
                )}{" "}
                persen dari seluruh tangkapan. Prioritaskan data latih model AI untuk jenis ini.
              </>
            ) : null
          }
        >
          <Bars
            data={pestRank}
            series={[{ key: "total", name: "Serangga" }]}
            horizontal
            height={Math.max(200, pestRank.length * 42)}
            unit="ekor"
            valueLabels
            categoryWidth={96}
          />
        </ChartCard>
      </div>

      <Card className="overflow-hidden">
        <div className="grid grid-cols-2 gap-2 border-b border-line p-4 md:flex md:items-center md:gap-3">
          <p className="col-span-2 flex-1 text-sm font-bold text-ink">Semua laporan ({filtered.length})</p>
          <Select value={unitFilter} onChange={(e) => setUnitFilter(e.target.value)} className="col-span-2 md:w-56">
            <option value="semua">Semua unit</option>
            {[...units.rows]
              .sort((a, b) => a.code.localeCompare(b.code))
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.code} {u.name}
                </option>
              ))}
          </Select>
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)} className="md:w-40">
            <option value="semua">Semua jenis</option>
            {(Object.keys(REPORT_TYPE_META) as ReportType[]).map((t) => (
              <option key={t} value={t}>
                {REPORT_TYPE_META[t].label}
              </option>
            ))}
          </Select>
          <Select value={condFilter} onChange={(e) => setCondFilter(e.target.value as typeof condFilter)} className="md:w-48">
            <option value="semua">Semua kondisi</option>
            {(Object.keys(REPORT_CONDITION_META) as ReportCondition[]).map((c) => (
              <option key={c} value={c}>
                {REPORT_CONDITION_META[c].label}
              </option>
            ))}
          </Select>
        </div>
        {reports.loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={ClipboardList} title="Belum ada laporan" description="Laporan yang sesuai filter akan muncul di sini." />
        ) : (
          <div className="divide-line divide-y">
            {filtered.slice(0, 60).map((r) => {
              const u = unitOf(r.unit_id)
              const checks = Object.values(r.checklist).filter(Boolean).length
              const totalChecks = Object.keys(r.checklist).length
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setForm({ open: true, report: r })}
                  className="grid w-full grid-cols-2 gap-x-4 gap-y-2.5 p-4 text-left transition hover:bg-surface-2/60 md:grid-cols-[110px_minmax(0,1.4fr)_minmax(0,1fr)_140px_150px] md:items-center md:gap-3"
                >
                  <div className="col-span-2 flex items-center justify-between gap-2 md:col-span-1 md:block">
                    <p className="text-sm font-bold text-ink">{fmtDate(r.visit_date, "d MMM yyyy")}</p>
                    <Badge tone={REPORT_TYPE_META[r.type].tone} className="md:mt-1">
                      {REPORT_TYPE_META[r.type].label}
                    </Badge>
                  </div>
                  <div className="col-span-2 min-w-0 md:col-span-1">
                    <p className="truncate text-sm font-bold text-ink">
                      {u?.code ?? "Unit terhapus"} <span className="font-semibold text-ink-2">{u?.name}</span>
                    </p>
                    <p className="truncate text-xs text-ink-3">{r.notes || u?.location_name}</p>
                  </div>
                  <div className="flex min-w-0 items-center gap-2">
                    <Avatar name={nameOf(r.officer_id)} size="xs" />
                    <span className="truncate text-xs font-medium text-ink-2">{nameOf(r.officer_id)}</span>
                  </div>
                  <div className="text-right md:text-left">
                    <p className="text-sm font-extrabold text-ink tabular-nums">
                      {r.pest_count} <span className="text-xs font-semibold text-ink-3">ekor</span>
                    </p>
                    <p className="truncate text-[11px] text-ink-3">{r.dominant_pest || "Tidak dicatat"}</p>
                    {r.photos?.length ? (
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 dark:text-brand-300">
                        <Camera className="h-3 w-3" /> {r.photos.length} foto
                      </p>
                    ) : null}
                  </div>
                  <div className="col-span-2 flex items-center gap-3 md:col-span-1 md:block">
                    <Badge tone={REPORT_CONDITION_META[r.condition].tone} dot>
                      {REPORT_CONDITION_META[r.condition].label}
                    </Badge>
                    <div className="flex flex-1 items-center gap-2 md:mt-1.5">
                      <Progress value={pct(checks, totalChecks)} tone={checks === totalChecks ? "green" : "amber"} />
                      <span className={cn("text-[11px] font-bold text-ink-3 tabular-nums")}>
                        {checks}/{totalChecks}
                      </span>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </Card>

      {form.open ? <ReportForm open onClose={closeForm} report={form.report} defaultUnitId={form.unitId} /> : null}
    </div>
  )
}
