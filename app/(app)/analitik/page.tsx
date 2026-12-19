"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { differenceInCalendarDays } from "date-fns"
import {
  ArrowRight,
  Bug,
  CalendarDays,
  ChartColumn,
  CircleCheck,
  Clock,
  FileText,
  Package,
  ScanLine,
  Sparkles,
  SquareKanban,
  Timer,
} from "lucide-react"
import { useTable } from "@/lib/store"
import { buildBuckets, countInBuckets, isOverdueTask, trendDelta } from "@/lib/insights"
import { buildInsights } from "@/lib/narrative"
import {
  DOT_CLASS,
  EVENT_META,
  MEETING_TYPES,
  PRIORITIES,
  PRIORITY_META,
  TASK_STATUSES,
  TASK_STATUS_META,
  UNIT_STATUS_META,
  PEST_ALERT_THRESHOLD,
} from "@/lib/constants"
import type { EventType } from "@/lib/types"
import { cn, daysUntil, fmtDate, parseDate, pct, toISODate, todayISO } from "@/lib/utils"
import { StatCard } from "@/components/features/StatCard"
import { Bars, CalendarHeatmap, ChartCard, Donut, DonutLegend, TrendChart, useChartTheme } from "@/components/charts/Charts"
import { Card, CardHeader, PageHeader, Segmented, Skeleton } from "@/components/ui/primitives"

type Range = "30" | "60" | "90"

export default function AnalitikPage() {
  const tasks = useTable("tasks")
  const meetings = useTable("meetings")
  const events = useTable("events")
  const items = useTable("inventory_items")
  const loans = useTable("inventory_loans")
  const units = useTable("trap_units")
  const reports = useTable("field_reports")
  const profiles = useTable("profiles")
  const chart = useChartTheme()
  const [range, setRange] = useState<Range>("90")
  const days = Number(range)

  const loading = tasks.loading || meetings.loading || reports.loading || units.loading

  const inWindow = (value: string | null | undefined) => {
    const n = daysUntil(value)
    return n !== null && n <= 0 && n > -days
  }

  const kpi = useMemo(() => {
    const created = tasks.rows.filter((t) => inWindow(t.created_at))
    const done = tasks.rows.filter((t) => t.status === "done" && inWindow(t.completed_at))
    const onTime = done.filter((t) => !t.due_date || !t.completed_at || t.completed_at.slice(0, 10) <= t.due_date)
    const durations = done
      .map((t) => {
        const a = parseDate(t.created_at)
        const b = parseDate(t.completed_at)
        return a && b ? Math.max(0, differenceInCalendarDays(b, a)) : null
      })
      .filter((v): v is number => v !== null)
    const avgDur = durations.length ? durations.reduce((s, v) => s + v, 0) / durations.length : 0
    const deployed = units.rows.filter((u) => u.status !== "gudang")
    const active = deployed.filter((u) => u.status === "aktif")
    const visits = reports.rows.filter((r) => inWindow(r.visit_date))
    return {
      created: created.length,
      done: done.length,
      completion: pct(done.length, Math.max(created.length, done.length)),
      onTime: pct(onTime.length, done.length),
      avgDur: Math.round(avgDur * 10) / 10,
      uptime: pct(active.length, deployed.length),
      visits: visits.length,
      meetings: meetings.rows.filter((m) => inWindow(m.date)).length,
      avgPest: visits.length ? Math.round(visits.reduce((s, r) => s + r.pest_count, 0) / visits.length) : 0,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks.rows, units.rows, reports.rows, meetings.rows, days])

  const productivity = useMemo(() => {
    const buckets = buildBuckets(days)
    const created = countInBuckets(tasks.rows, (t) => t.created_at, buckets)
    const done = countInBuckets(
      tasks.rows.filter((t) => t.status === "done"),
      (t) => t.completed_at,
      buckets,
    )
    return {
      rows: buckets.map((b, i) => ({ label: b.label, _range: b.range, dibuat: created[i], selesai: done[i] })),
      createdTotal: created.reduce((s, v) => s + v, 0),
      doneTotal: done.reduce((s, v) => s + v, 0),
      perBucket: buckets.length ? done.reduce((s, v) => s + v, 0) / buckets.length : 0,
      delta: trendDelta(done),
      backlogGrowth: created.reduce((s, v) => s + v, 0) - done.reduce((s, v) => s + v, 0),
    }
  }, [tasks.rows, days])

  const statusDist = useMemo(
    () => TASK_STATUSES.map((s) => ({ label: TASK_STATUS_META[s].label, jumlah: tasks.rows.filter((t) => t.status === s).length })),
    [tasks.rows],
  )

  const priorityOpen = useMemo(
    () =>
      PRIORITIES.map((p) => ({
        label: PRIORITY_META[p].label,
        terbuka: tasks.rows.filter((t) => t.status !== "done" && t.priority === p).length,
        terlambat: tasks.rows.filter((t) => isOverdueTask(t) && t.priority === p).length,
      })),
    [tasks.rows],
  )

  const pestByUnit = useMemo(() => {
    return units.rows
      .filter((u) => u.status !== "gudang")
      .map((u) => {
        const rs = reports.rows.filter((r) => r.unit_id === u.id && inWindow(r.visit_date))
        const rata = rs.length ? Math.round(rs.reduce((s, r) => s + r.pest_count, 0) / rs.length) : 0
        const max = rs.length ? Math.max(...rs.map((r) => r.pest_count)) : 0
        return {
          label: u.code,
          rata,
          n: rs.length,
          max,
          loc: u.location_name,
          _range: `${u.code} ${u.name}`,
          _meta: `${u.location_name}. ${rs.length} kunjungan, tertinggi ${max} ekor.${rata >= PEST_ALERT_THRESHOLD ? " Di atas ambang waspada." : ""}`,
        }
      })
      .filter((r) => r.n > 0)
      .sort((a, b) => b.rata - a.rata)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [units.rows, reports.rows, days])

  const eventMix = useMemo(
    () =>
      (Object.keys(EVENT_META) as EventType[])
        .map((t) => ({ label: EVENT_META[t].label, jumlah: events.rows.filter((e) => e.type === t && inWindowAny(e.date, days)).length }))
        .filter((r) => r.jumlah > 0),
    [events.rows, days],
  )

  const meetingMix = useMemo(
    () => MEETING_TYPES.map((t) => ({ label: t, jumlah: meetings.rows.filter((m) => m.type === t && inWindowAny(m.date, days)).length })),
    [meetings.rows, days],
  )

  const loanTrend = useMemo(() => {
    const buckets = buildBuckets(days)
    const c = countInBuckets(loans.rows, (l) => l.loan_date, buckets)
    return buckets.map((b, i) => ({ label: b.label, _range: b.range, pinjam: c[i] }))
  }, [loans.rows, days])

  const heat = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const start = new Date(today)
    start.setDate(start.getDate() - 90)
    const key = (v: string | null | undefined) => {
      const d = parseDate(v)
      return d ? toISODate(d) : ""
    }
    const tally = new Map<string, { tugas: number, rapat: number, laporan: number, pinjam: number }>()
    const add = (k: string, f: "tugas" | "rapat" | "laporan" | "pinjam") => {
      if (!k) return
      const cur = tally.get(k) ?? { tugas: 0, rapat: 0, laporan: 0, pinjam: 0 }
      cur[f] += 1
      tally.set(k, cur)
    }
    tasks.rows.forEach((t) => {
      if (t.status === "done") add(key(t.completed_at), "tugas")
    })
    meetings.rows.forEach((m) => add(m.date, "rapat"))
    reports.rows.forEach((r) => add(r.visit_date, "laporan"))
    loans.rows.forEach((l) => add(l.loan_date, "pinjam"))
    const days = Array.from({ length: 91 }, (_, i) => {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      const c = tally.get(toISODate(d)) ?? { tugas: 0, rapat: 0, laporan: 0, pinjam: 0 }
      const parts = [
        c.tugas ? `${c.tugas} tugas selesai` : "",
        c.rapat ? `${c.rapat} rapat` : "",
        c.laporan ? `${c.laporan} kunjungan` : "",
        c.pinjam ? `${c.pinjam} peminjaman` : "",
      ].filter(Boolean)
      return { date: d, value: c.tugas + c.rapat + c.laporan + c.pinjam, detail: parts.join(", ") }
    })
    const names = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
    const byDow = names.map((name, i) => {
      const list = days.filter((d) => (d.date.getDay() + 6) % 7 === i)
      const total = list.reduce((s, d) => s + d.value, 0)
      return { label: name.slice(0, 3), _range: name, rata: list.length ? Math.round((total / list.length) * 10) / 10 : 0, total }
    })
    const total = days.reduce((s, d) => s + d.value, 0)
    const active = days.filter((d) => d.value > 0).length
    const busiestDay = [...days].sort((a, b) => b.value - a.value)[0]
    const busiestDow = [...byDow].sort((a, b) => b.rata - a.rata)[0]
    let streak = 0
    let best = 0
    days.forEach((d) => {
      streak = d.value > 0 ? streak + 1 : 0
      best = Math.max(best, streak)
    })
    return { days, byDow, total, active, busiestDay, busiestDow, best }
  }, [tasks.rows, meetings.rows, reports.rows, loans.rows])

  const unitStatus = useMemo(() => {
    const deployed = units.rows.filter((u) => u.status !== "gudang")
    return [
      {
        name: UNIT_STATUS_META.aktif.label,
        value: deployed.filter((u) => u.status === "aktif").length,
        color: UNIT_STATUS_META.aktif.color,
      },
      {
        name: UNIT_STATUS_META.maintenance.label,
        value: deployed.filter((u) => u.status === "maintenance").length,
        color: UNIT_STATUS_META.maintenance.color,
      },
      {
        name: UNIT_STATUS_META.offline.label,
        value: deployed.filter((u) => u.status === "offline").length,
        color: UNIT_STATUS_META.offline.color,
      },
    ]
  }, [units.rows])

  const insights = useMemo(
    () =>
      buildInsights({
        tasks: tasks.rows,
        items: items.rows,
        loans: loans.rows,
        units: units.rows,
        reports: reports.rows,
        profiles: profiles.rows,
      }),
    [tasks.rows, items.rows, loans.rows, units.rows, reports.rows, profiles.rows],
  )

  const topMeeting = [...meetingMix].sort((a, b) => b.jumlah - a.jumlah)[0]
  const topEvent = [...eventMix].sort((a, b) => b.jumlah - a.jumlah)[0]
  const peakLoan = [...loanTrend].sort((a, b) => b.pinjam - a.pinjam)[0]

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28 rounded-3xl" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-3xl" />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        eyebrow="Ringkasan"
        title="Analitik Operasional"
        description="Membaca tren dari seluruh data tim agar keputusan diambil berdasarkan angka, bukan perkiraan. Setiap grafik dilengkapi penjelasan singkat dan tampilan tabel."
        actions={
          <Segmented
            value={range}
            onChange={setRange}
            options={[
              { value: "30", label: "30 hari" },
              { value: "60", label: "60 hari" },
              { value: "90", label: "90 hari" },
            ]}
          />
        }
      />

      <Card className="relative mb-6 overflow-hidden p-6 sm:p-7">
        <div className="pointer-events-none absolute -top-24 -right-20 h-64 w-64 rounded-full bg-leaf-300/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-earth-200/30 blur-3xl dark:bg-earth-700/20" />
        <div className="relative">
          <p className="flex items-center gap-2 text-[11px] font-bold tracking-[0.18em] text-brand-600 uppercase dark:text-brand-300">
            <Sparkles className="h-3.5 w-3.5" /> Laporan {days} hari terakhir
          </p>
          <p className="mt-3 max-w-4xl text-lg leading-relaxed font-medium text-ink sm:text-xl">
            Sejak {fmtDate(dateMinus(days), "d MMMM")}, tim menyelesaikan <b>{kpi.done} tugas</b> dari {kpi.created} tugas baru, mengadakan{" "}
            <b>{kpi.meetings} rapat</b>, dan melakukan <b>{kpi.visits} kunjungan lapangan</b>.{" "}
            {kpi.onTime >= 75 ? "Sebagian besar" : "Hanya sebagian"} tugas selesai tepat waktu ({kpi.onTime} persen) dan {kpi.uptime} persen
            unit yang terpasang sedang beroperasi.
          </p>
        </div>
      </Card>

      <section className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          index={0}
          icon={CircleCheck}
          label="Tingkat penyelesaian"
          value={`${kpi.completion}%`}
          delta={kpi.completion >= 80 ? 1 : -1}
          deltaLabel={`${kpi.done} selesai dari ${kpi.created} dibuat`}
        />
        <StatCard
          index={1}
          icon={Clock}
          label="Tepat waktu"
          value={`${kpi.onTime}%`}
          delta={kpi.onTime >= 75 ? 1 : -1}
          deltaLabel="Selesai sebelum atau tepat di tenggat"
        />
        <StatCard
          index={2}
          icon={Timer}
          label="Rata-rata penyelesaian"
          value={`${String(kpi.avgDur).replace(".", ",")} hari`}
          delta={kpi.avgDur <= 5 ? 1 : -1}
          deltaLabel="Dari tugas dibuat sampai selesai"
          tone="brown"
        />
        <StatCard
          index={3}
          icon={ScanLine}
          label="Uptime unit"
          value={`${kpi.uptime}%`}
          delta={kpi.uptime >= 75 ? 1 : -1}
          deltaLabel="Unit aktif dari unit terpasang"
        />
      </section>

      <ChartCard
        className="mb-6"
        icon={CalendarDays}
        title="Kalender aktivitas tim"
        subtitle="Gabungan tugas selesai, rapat, kunjungan lapangan, dan peminjaman setiap hari selama 13 minggu terakhir"
        stats={[
          { label: "Total aktivitas", value: heat.total, hint: "13 minggu terakhir" },
          { label: "Hari aktif", value: `${heat.active} dari 91`, hint: `${pct(heat.active, 91)}% hari ada kegiatan` },
          {
            label: "Hari tersibuk",
            value: heat.busiestDay ? `${heat.busiestDay.value} aktivitas` : "0",
            hint: heat.busiestDay ? fmtDate(toISODate(heat.busiestDay.date), "EEEE, d MMM") : "",
          },
          { label: "Rekor beruntun", value: `${heat.best} hari`, hint: "hari aktif tanpa jeda" },
        ]}
        table={{
          columns: ["Hari", "Total aktivitas", "Rata-rata per hari"],
          rows: heat.byDow.map((d) => [d._range, d.total, d.rata]),
        }}
        insight={
          <>
            Tim paling aktif setiap hari <b className="text-ink">{heat.busiestDow._range}</b> dengan rata-rata{" "}
            {String(heat.busiestDow.rata).replace(".", ",")} aktivitas. Hari yang kosong beberapa kali berturut-turut biasanya berarti
            laporan lapangan atau penyelesaian tugas belum dicatat.
          </>
        }
      >
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[auto_minmax(0,1fr)]">
          <CalendarHeatmap days={heat.days} unit="aktivitas" />
          <div className="min-w-0">
            <p className="mb-2 text-xs font-semibold text-ink-2">Rata-rata aktivitas per hari dalam seminggu</p>
            <Bars data={heat.byDow} series={[{ key: "rata", name: "Rata-rata" }]} height={190} valueLabels showAverage />
          </div>
        </div>
      </ChartCard>

      <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <ChartCard
          icon={ChartColumn}
          title="Tugas dibuat dan diselesaikan"
          subtitle="Jika garis tugas dibuat terus di atas garis selesai, antrean pekerjaan sedang menumpuk"
          stats={[
            { label: "Tugas dibuat", value: productivity.createdTotal, hint: `${days} hari terakhir` },
            {
              label: "Tugas selesai",
              value: productivity.doneTotal,
              hint: `rata ${String(Math.round(productivity.perBucket * 10) / 10).replace(".", ",")} per periode`,
            },
            {
              label: "Selisih antrean",
              value: `${productivity.backlogGrowth > 0 ? "+" : ""}${productivity.backlogGrowth}`,
              hint: productivity.backlogGrowth > 0 ? "antrean bertambah" : "antrean berkurang",
              tone: productivity.backlogGrowth > 0 ? "warn" : "good",
            },
            {
              label: "Laju selesai",
              value: `${productivity.delta > 0 ? "+" : ""}${productivity.delta}%`,
              hint: "paruh kedua vs pertama",
              tone: productivity.delta >= 0 ? "good" : "bad",
            },
          ]}
          table={{
            columns: ["Periode", "Dibuat", "Selesai", "Selisih"],
            rows: productivity.rows.map((r) => [r._range, r.dibuat, r.selesai, r.dibuat - r.selesai]),
          }}
          insight={
            <>
              {productivity.backlogGrowth > 0 ? (
                <>
                  Antrean bertambah <b className="text-ink">{productivity.backlogGrowth} tugas</b> pada periode ini karena tugas baru lebih
                  banyak dari yang selesai.
                </>
              ) : (
                <>
                  Tim berhasil mengurangi antrean sebanyak <b className="text-ink">{Math.abs(productivity.backlogGrowth)} tugas</b>.
                </>
              )}{" "}
              Laju penyelesaian {productivity.delta >= 0 ? "meningkat" : "menurun"} {Math.abs(productivity.delta)} persen di paruh kedua
              periode.
            </>
          }
        >
          <TrendChart
            area
            data={productivity.rows}
            series={[
              { key: "dibuat", name: "Dibuat", color: chart.series[1] },
              { key: "selesai", name: "Selesai", color: chart.series[0] },
            ]}
            height={280}
          />
        </ChartCard>

        <ChartCard
          icon={SquareKanban}
          title="Tugas terbuka per prioritas"
          subtitle="Bagian yang terlambat dihitung terpisah"
          table={{ columns: ["Prioritas", "Terbuka", "Terlambat"], rows: priorityOpen.map((r) => [r.label, r.terbuka, r.terlambat]) }}
          insight={(() => {
            const urgent = priorityOpen.find((p) => p.label === "Urgent")
            const lateTotal = priorityOpen.reduce((s, p) => s + p.terlambat, 0)
            return (
              <>
                Ada <b className="text-ink">{urgent?.terbuka ?? 0} tugas urgent</b> yang masih terbuka dan total {lateTotal} tugas
                terlambat. Selesaikan yang urgent dan terlambat lebih dulu sebelum mengambil tugas baru.
              </>
            )
          })()}
        >
          <Bars
            data={priorityOpen}
            series={[
              { key: "terbuka", name: "Terbuka", color: chart.series[0] },
              { key: "terlambat", name: "Terlambat", color: chart.series[2] },
            ]}
            height={280}
            valueLabels
          />
        </ChartCard>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <ChartCard
          icon={Bug}
          title="Rata-rata tangkapan hama per unit"
          subtitle={`Serangga per kunjungan dalam ${days} hari terakhir`}
          table={{
            columns: ["Unit", "Lokasi", "Rata-rata", "Tertinggi", "Kunjungan"],
            rows: pestByUnit.map((r) => [r.label, r.loc, r.rata, r.max, r.n]),
          }}
          stats={[
            { label: "Unit dipantau", value: pestByUnit.length, hint: `${pestByUnit.reduce((s, r) => s + r.n, 0)} kunjungan` },
            {
              label: "Rata-rata semua",
              value: `${
                pestByUnit.length
                  ? Math.round(
                      pestByUnit.reduce((s, r) => s + r.rata * r.n, 0) /
                        Math.max(
                          1,
                          pestByUnit.reduce((s, r) => s + r.n, 0),
                        ),
                    )
                  : 0
              } ekor`,
              hint: "per kunjungan",
            },
            {
              label: "Tertinggi",
              value: `${Math.max(0, ...pestByUnit.map((r) => r.max))} ekor`,
              hint: pestByUnit.length ? [...pestByUnit].sort((a, b) => b.max - a.max)[0].label : "",
            },
            {
              label: "Di atas ambang",
              value: `${pestByUnit.filter((r) => r.rata >= PEST_ALERT_THRESHOLD).length} unit`,
              hint: `ambang ${PEST_ALERT_THRESHOLD} ekor`,
              tone: pestByUnit.some((r) => r.rata >= PEST_ALERT_THRESHOLD) ? "warn" : "good",
            },
          ]}
          insight={
            pestByUnit.length ? (
              <>
                Unit <b className="text-ink">{pestByUnit[0].label}</b> di {pestByUnit[0].loc} mencatat tangkapan tertinggi dengan rata-rata{" "}
                {pestByUnit[0].rata} serangga per kunjungan, sekitar{" "}
                {pestByUnit[pestByUnit.length - 1].rata
                  ? String(Math.round((pestByUnit[0].rata / pestByUnit[pestByUnit.length - 1].rata) * 10) / 10).replace(".", ",")
                  : 0}{" "}
                kali lipat unit terendah. Lokasi ini layak menjadi prioritas rekomendasi pengendalian dan bahan studi kasus untuk mitra.
              </>
            ) : (
              "Belum ada laporan lapangan dalam periode ini."
            )
          }
        >
          <Bars
            data={pestByUnit}
            series={[{ key: "rata", name: "Rata-rata" }]}
            height={Math.max(240, pestByUnit.length * 38)}
            horizontal
            unit="ekor"
            valueLabels
            showAverage
            categoryWidth={60}
            refLines={[{ y: PEST_ALERT_THRESHOLD, label: "Ambang waspada", tone: "warn" }]}
            cellColor={(row) => ((row.rata as number) >= PEST_ALERT_THRESHOLD ? chart.warn : undefined)}
          />
        </ChartCard>

        <ChartCard
          icon={ScanLine}
          title="Kondisi unit terpasang"
          subtitle="Unit di gudang tidak dihitung"
          table={{ columns: ["Status", "Unit"], rows: unitStatus.map((s) => [s.name, s.value]) }}
          insight={
            <>
              {unitStatus[0].value} unit beroperasi normal.{" "}
              {unitStatus[1].value + unitStatus[2].value > 0
                ? `${unitStatus[1].value + unitStatus[2].value} unit lainnya perlu dikunjungi agar data hama tetap mengalir.`
                : "Tidak ada unit yang bermasalah."}
            </>
          }
        >
          <Donut height={200} data={unitStatus} centerValue={`${kpi.uptime}%`} centerLabel="Uptime" unit="unit" />
          <div className="mt-5">
            <DonutLegend data={unitStatus} unit="unit" />
          </div>
        </ChartCard>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <ChartCard
          icon={FileText}
          title="Rapat per jenis"
          table={{ columns: ["Jenis", "Jumlah"], rows: meetingMix.map((r) => [r.label, r.jumlah]) }}
          insight={
            topMeeting && topMeeting.jumlah ? (
              <>
                Rapat {topMeeting.label.toLowerCase()} paling sering diadakan ({topMeeting.jumlah} kali).
              </>
            ) : (
              "Belum ada rapat di periode ini."
            )
          }
        >
          <Bars
            data={meetingMix}
            series={[{ key: "jumlah", name: "Rapat" }]}
            height={220}
            valueLabels
            horizontal
            categoryWidth={78}
            unit="rapat"
          />
        </ChartCard>
        <ChartCard
          icon={CalendarDays}
          title="Kegiatan terjadwal"
          table={{ columns: ["Jenis", "Jumlah"], rows: eventMix.map((r) => [r.label, r.jumlah]) }}
          insight={
            topEvent ? (
              <>
                Kegiatan terbanyak adalah {topEvent.label.toLowerCase()} dengan {topEvent.jumlah} agenda.
              </>
            ) : (
              "Belum ada kegiatan terjadwal."
            )
          }
        >
          <Bars
            data={eventMix}
            series={[{ key: "jumlah", name: "Kegiatan", color: chart.series[1] }]}
            height={Math.max(220, eventMix.length * 38)}
            valueLabels
            horizontal
            categoryWidth={110}
            unit="agenda"
          />
        </ChartCard>
        <ChartCard
          icon={Package}
          title="Frekuensi peminjaman"
          table={{ columns: ["Periode", "Peminjaman"], rows: loanTrend.map((r) => [r._range, r.pinjam]) }}
          insight={
            peakLoan && peakLoan.pinjam ? (
              <>
                Puncak peminjaman terjadi pada periode {peakLoan.label} dengan {peakLoan.pinjam} transaksi.
              </>
            ) : (
              "Belum ada peminjaman."
            )
          }
        >
          <Bars data={loanTrend} series={[{ key: "pinjam", name: "Peminjaman", color: chart.series[2] }]} height={220} showAverage />
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[1fr_1.4fr]">
        <ChartCard
          icon={SquareKanban}
          title="Seluruh tugas per status"
          table={{ columns: ["Status", "Jumlah"], rows: statusDist.map((r) => [r.label, r.jumlah]) }}
          insight={
            <>
              Dari {tasks.rows.length} tugas yang pernah dicatat, {pct(statusDist[3].jumlah, tasks.rows.length)} persen sudah selesai.
            </>
          }
        >
          <Bars data={statusDist} series={[{ key: "jumlah", name: "Tugas" }]} height={240} valueLabels />
        </ChartCard>

        <Card className="p-5 sm:p-6">
          <CardHeader
            icon={Sparkles}
            title="Rekomendasi tindakan"
            subtitle={`Dihasilkan otomatis per ${fmtDate(todayISO(), "d MMMM yyyy")}`}
          />
          <ul className="mt-5 space-y-3">
            {insights.map((ins) => (
              <li key={ins.title}>
                <Link
                  href={ins.href}
                  className="group flex gap-3 rounded-2xl border border-line p-4 transition hover:border-brand-300/60 hover:bg-surface-2"
                >
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", DOT_CLASS[ins.tone])} />
                  <span className="flex-1">
                    <span className="block text-sm font-bold text-ink">{ins.title}</span>
                    <span className="mt-1 block text-[13px] leading-relaxed text-ink-2">{ins.text}</span>
                  </span>
                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-ink-3 transition group-hover:translate-x-0.5 group-hover:text-ink" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}

function inWindowAny(value: string, days: number) {
  const n = daysUntil(value)
  return n !== null && n > -days && n <= days
}

function dateMinus(days: number) {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toISOString()
}
