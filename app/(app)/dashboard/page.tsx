"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { motion } from "motion/react"
import { toast } from "sonner"
import {
  ArrowRight,
  BatteryMedium,
  Boxes,
  CalendarDays,
  ChartLine,
  CircleCheck,
  Clock,
  FileText,
  MapPin,
  PackageCheck,
  ScanLine,
  Sparkles,
  SquareKanban,
  Users,
  Wifi,
  Zap,
} from "lucide-react"
import { useAuth } from "@/lib/auth"
import { updateRow, useTable } from "@/lib/store"
import { buildBuckets, countInBuckets, inventoryStatus, trendDelta, unitSignal } from "@/lib/insights"
import { buildInsights } from "@/lib/narrative"
import { EVENT_META, PRIORITY_META, TONE_CLASS, UNIT_STATUS_META, DOT_CLASS } from "@/lib/constants"
import { cn, daysUntil, dueLabel, fmtDate, fmtRelative, greeting, pct, todayISO } from "@/lib/utils"
import Image from "next/image"
import terasering from "@/assets/sawah-terasering.jpg"
import { LogoMark } from "@/components/brand/Logo"
import { StatCard } from "@/components/features/StatCard"
import { ChartCard, Donut, DonutLegend, TrendChart, useChartTheme } from "@/components/charts/Charts"
import { Avatar, AvatarStack, Badge, Card, CardHeader, EmptyState, Progress, Segmented, Skeleton } from "@/components/ui/primitives"
import { SampleDataBanner } from "@/components/features/SampleData"

type Range = "7" | "30" | "90"

export default function DashboardPage() {
  const { user, canEdit } = useAuth()
  const profiles = useTable("profiles")
  const events = useTable("events")
  const meetings = useTable("meetings")
  const tasks = useTable("tasks")
  const items = useTable("inventory_items")
  const loans = useTable("inventory_loans")
  const units = useTable("trap_units")
  const reports = useTable("field_reports")
  const activity = useTable("activity_log")
  const [range, setRange] = useState<Range>("30")
  const chart = useChartTheme()

  const loading = events.loading || tasks.loading || items.loading || units.loading
  const nameOf = (id: string | null) => profiles.rows.find((p) => p.id === id)?.full_name ?? (id ? "Anggota tim" : "Sistem")

  const today = todayISO()
  const todayEvents = useMemo(
    () => events.rows.filter((e) => e.date === today).sort((a, b) => a.start_time.localeCompare(b.start_time)),
    [events.rows, today],
  )

  const stats = useMemo(() => {
    const weekBuckets = buildBuckets(7)
    const upcoming = events.rows.filter((e) => {
      const n = daysUntil(e.date)
      return n !== null && n >= 0 && n <= 7
    })
    const lastWeek = events.rows.filter((e) => {
      const n = daysUntil(e.date)
      return n !== null && n < 0 && n >= -7
    })
    const monthBuckets = buildBuckets(90)
    const meetingSeries = countInBuckets(meetings.rows, (m) => m.date, monthBuckets)
    const inv = inventoryStatus(items.rows, loans.rows)
    const active = units.rows.filter((u) => u.status === "aktif").length
    const deployed = units.rows.filter((u) => u.status !== "gudang").length
    const online = units.rows.filter((u) => unitSignal(u).online).length
    return {
      online,
      upcoming: upcoming.length,
      upcomingDelta: upcoming.length - lastWeek.length,
      eventSpark: countInBuckets(events.rows, (e) => e.date, weekBuckets),
      meetingCount: meetings.rows.length,
      meetingSpark: meetingSeries,
      meetingDelta: trendDelta(meetingSeries),
      invTotal: inv.total,
      skus: items.rows.length,
      invSpark: countInBuckets(loans.rows, (l) => l.loan_date, buildBuckets(30)),
      active,
      deployed,
      activePct: pct(active, deployed),
      battery: units.rows.filter((u) => u.status !== "gudang").map((u) => u.battery),
    }
  }, [events.rows, meetings.rows, items.rows, loans.rows, units.rows])

  const activityData = useMemo(() => {
    const buckets = buildBuckets(Number(range))
    const done = countInBuckets(
      tasks.rows.filter((t) => t.status === "done"),
      (t) => t.completed_at,
      buckets,
    )
    const notes = countInBuckets(meetings.rows, (m) => m.date, buckets)
    const field = countInBuckets(reports.rows, (r) => r.visit_date, buckets)
    return {
      rows: buckets.map((b, i) => ({ label: b.label, _range: b.range, tugas: done[i], notulensi: notes[i], lapangan: field[i] })),
      busiest: buckets.map((b, i) => ({ range: b.range, total: done[i] + notes[i] + field[i] })).sort((a, b) => b.total - a.total)[0],
      perBucket: buckets.length ? done.reduce((s, v) => s + v, 0) / buckets.length : 0,
      bucketWord: buckets.length && Number(range) <= 7 ? "hari" : Number(range) <= 30 ? "3 hari" : "minggu",
      totals: {
        tugas: done.reduce((s, v) => s + v, 0),
        notulensi: notes.reduce((s, v) => s + v, 0),
        lapangan: field.reduce((s, v) => s + v, 0),
      },
      delta: trendDelta(done),
    }
  }, [range, tasks.rows, meetings.rows, reports.rows])

  const inv = useMemo(() => inventoryStatus(items.rows, loans.rows), [items.rows, loans.rows])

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

  const upcomingTasks = useMemo(
    () =>
      tasks.rows
        .filter((t) => t.status !== "done")
        .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"))
        .slice(0, 5),
    [tasks.rows],
  )

  const recentMeetings = useMemo(() => [...meetings.rows].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4), [meetings.rows])

  const recentActivity = useMemo(
    () => [...activity.rows].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6),
    [activity.rows],
  )

  const completeTask = async (id: string, title: string) => {
    try {
      await updateRow(
        "tasks",
        id,
        { status: "done", completed_at: new Date().toISOString() },
        { label: title, message: `menyelesaikan tugas "${title}"` },
      )
      toast.success("Tugas ditandai selesai")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memperbarui tugas")
    }
  }

  const firstName = user?.full_name.split(" ").slice(0, 3).join(" ") ?? ""

  return (
    <div className="space-y-6">
      <SampleDataBanner />
      {/* Hero */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1.15fr]">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col justify-center py-2"
        >
          <p className="text-[11px] font-bold tracking-[0.2em] text-brand-600 uppercase dark:text-brand-300">
            {fmtDate(today, "EEEE, d MMMM yyyy")}
          </p>
          <h1 className="mt-3 text-3xl leading-tight font-extrabold tracking-tight text-ink sm:text-4xl">
            {greeting()},
            <br />
            <span className="bg-gradient-to-r from-brand-700 via-brand-600 to-leaf-500 bg-clip-text text-transparent dark:from-brand-300 dark:via-leaf-300 dark:to-earth-200">
              {firstName}
            </span>
          </h1>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-ink-2">
            Ini ringkasan operasional AIO Tech hari ini. Ada <b className="text-ink">{todayEvents.length} agenda</b>,{" "}
            <b className="text-ink">{upcomingTasks.length} tugas terdekat</b>, dan <b className="text-ink">{stats.active} unit perangkap</b>{" "}
            yang aktif di lapangan.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="relative min-h-[200px] overflow-hidden rounded-[28px] shadow-[0_24px_60px_-30px_rgb(21_69_45/0.6)]"
        >
          <Image
            src={terasering}
            alt="Hamparan sawah terasering"
            fill
            priority
            placeholder="blur"
            sizes="(min-width: 1280px) 55vw, 100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-brand-950/90 via-brand-900/55 to-brand-900/5" />
          <div className="absolute inset-0 bg-gradient-to-t from-brand-950/50 via-transparent to-transparent" />
          <div className="relative flex h-full flex-col justify-between p-6 text-white sm:p-7">
            <div className="flex items-center gap-2.5">
              <LogoMark variant="light" className="h-8" />
              <span className="text-lg font-extrabold tracking-tight">AIO Tech</span>
            </div>
            <div>
              <p className="max-w-[14rem] text-lg leading-snug font-bold">Innovating for a Smarter Agriculture</p>
              <div className="mt-3 h-0.5 w-10 rounded-full bg-leaf-300" />
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-xs font-semibold ring-1 ring-white/15 backdrop-blur">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-leaf-300 opacity-70" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-leaf-300" />
                  </span>
                  {stats.active} dari {stats.deployed} unit aktif
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-xs font-semibold ring-1 ring-white/15 backdrop-blur">
                  <MapPin className="h-3 w-3" />
                  {new Set(units.rows.filter((u) => u.status !== "gudang").map((u) => u.location_name)).size} lokasi mitra
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-xs font-semibold ring-1 ring-white/15 backdrop-blur">
                  <Wifi className="h-3 w-3" />
                  {stats.online} online saat ini
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {loading ? (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[118px] rounded-3xl" />)
        ) : (
          <>
            <StatCard
              index={0}
              icon={CalendarDays}
              label="Agenda 7 hari"
              value={stats.upcoming}
              delta={stats.upcomingDelta}
              deltaLabel={`${stats.upcomingDelta >= 0 ? "+" : ""}${stats.upcomingDelta} dari minggu lalu`}
              spark={stats.eventSpark}
            />
            <StatCard
              index={1}
              icon={FileText}
              label="Notulensi"
              value={stats.meetingCount}
              delta={stats.meetingDelta}
              deltaLabel={`${stats.meetingDelta >= 0 ? "+" : ""}${stats.meetingDelta}% dalam 90 hari`}
              spark={stats.meetingSpark}
            />
            <StatCard
              index={2}
              icon={Boxes}
              label="Total inventaris"
              value={stats.invTotal}
              delta={0}
              deltaLabel={`${stats.skus} jenis barang`}
              spark={stats.invSpark}
              tone="brown"
            />
            <StatCard
              index={3}
              icon={ScanLine}
              label="Unit aktif"
              value={`${stats.active}/${stats.deployed}`}
              delta={stats.activePct >= 75 ? 1 : -1}
              deltaLabel={`${stats.activePct}% unit terpasang jalan`}
              spark={stats.battery}
            />
          </>
        )}
      </section>

      {/* Insight */}
      <Card className="relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-leaf-300/20 blur-3xl" />
        <CardHeader
          icon={Sparkles}
          title="Ringkasan Cerdas"
          subtitle="Dibuat otomatis dari data tugas, inventaris, unit, dan laporan lapangan"
          action={
            <Link
              href="/analitik"
              className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline dark:text-brand-300"
            >
              Lihat analitik <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        <div className="relative mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {insights.length === 0 ? (
            <p className="text-sm text-ink-3">Belum ada cukup data untuk dianalisis.</p>
          ) : (
            insights.map((ins, i) => (
              <motion.div key={ins.title} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 * i }}>
                <Link
                  href={ins.href}
                  className="group flex h-full gap-3 rounded-2xl border border-line bg-surface-2/60 p-4 transition hover:border-brand-300/60 hover:bg-surface"
                >
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", DOT_CLASS[ins.tone])} />
                  <span>
                    <span className="flex items-center gap-1 text-[13px] font-bold text-ink">
                      {ins.title}
                      <ArrowRight className="h-3 w-3 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                    </span>
                    <span className="mt-1 block text-[13px] leading-relaxed text-ink-2">{ins.text}</span>
                  </span>
                </Link>
              </motion.div>
            ))
          )}
        </div>
      </Card>

      {/* Row: jadwal, chart, inventaris */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2 2xl:grid-cols-[1fr_1.45fr_1fr]">
        <Card className="p-5 sm:p-6">
          <CardHeader
            icon={CalendarDays}
            title="Jadwal Hari Ini"
            action={
              <Link
                href="/jadwal"
                className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline dark:text-brand-300"
              >
                Lihat semua <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {todayEvents.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="Tidak ada agenda hari ini"
              description="Waktu yang pas untuk menyelesaikan tugas tertunda."
            />
          ) : (
            <ol className="relative mt-5 space-y-5 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-[var(--line)]">
              {todayEvents.map((e) => (
                <li key={e.id} className="relative pl-6">
                  <span
                    className="absolute top-1.5 left-0 h-[11px] w-[11px] rounded-full border-2 border-[var(--surface)]"
                    style={{ background: EVENT_META[e.type].color }}
                  />
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink-3 tabular-nums">
                        {e.start_time} sampai {e.end_time}
                      </p>
                      <p className="mt-0.5 text-sm leading-snug font-bold text-ink">{e.title}</p>
                    </div>
                    <Badge tone={EVENT_META[e.type].tone}>{EVENT_META[e.type].label}</Badge>
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs text-ink-3">
                    <AvatarStack names={e.attendees.map(nameOf)} max={3} />
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3" /> {e.attendees.length} orang
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <ChartCard
          className="lg:order-first lg:col-span-2 2xl:order-none 2xl:col-span-1"
          icon={ChartLine}
          title="Aktivitas dan Produktivitas"
          subtitle="Jumlah tugas selesai, rapat tercatat, dan kunjungan lapangan"
          action={
            <Segmented
              value={range}
              onChange={setRange}
              options={[
                { value: "7", label: "7H" },
                { value: "30", label: "30H" },
                { value: "90", label: "90H" },
              ]}
            />
          }
          stats={[
            {
              label: "Tugas selesai",
              value: activityData.totals.tugas,
              hint: `rata ${String(Math.round(activityData.perBucket * 10) / 10).replace(".", ",")} per ${activityData.bucketWord}`,
            },
            { label: "Rapat tercatat", value: activityData.totals.notulensi, hint: `${range} hari terakhir` },
            { label: "Kunjungan lapangan", value: activityData.totals.lapangan, hint: `${range} hari terakhir` },
            {
              label: "Perubahan",
              value: `${activityData.delta > 0 ? "+" : ""}${activityData.delta}%`,
              hint: "paruh kedua vs pertama",
              tone: activityData.delta >= 0 ? "good" : "bad",
            },
          ]}
          table={{
            columns: ["Periode", "Tugas selesai", "Notulensi", "Kunjungan", "Total"],
            rows: activityData.rows.map((r) => [r._range, r.tugas, r.notulensi, r.lapangan, r.tugas + r.notulensi + r.lapangan]),
          }}
          insight={
            <>
              Dalam {range} hari terakhir tim menuntaskan <b className="text-ink">{activityData.totals.tugas} tugas</b>. Paruh kedua periode{" "}
              {activityData.delta >= 0 ? "lebih produktif" : "lebih lambat"} sebesar{" "}
              <b className="text-ink">{Math.abs(activityData.delta)} persen</b> dibanding paruh pertama.
              {activityData.busiest && activityData.busiest.total > 0 ? (
                <>
                  {" "}
                  Periode tersibuk jatuh pada <b className="text-ink">{activityData.busiest.range}</b> dengan {activityData.busiest.total}{" "}
                  aktivitas.
                </>
              ) : null}
            </>
          }
        >
          <TrendChart
            data={activityData.rows}
            series={[
              { key: "tugas", name: "Tugas selesai" },
              { key: "notulensi", name: "Notulensi" },
              { key: "lapangan", name: "Kunjungan" },
            ]}
            height={230}
          />
        </ChartCard>

        <Card className="p-5 sm:p-6">
          <CardHeader
            icon={PackageCheck}
            title="Status Inventaris"
            action={
              <Link
                href="/inventaris"
                className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline dark:text-brand-300"
              >
                Detail <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="mt-4 grid grid-cols-1 items-center gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] 2xl:grid-cols-1">
            <Donut
              unit="unit"
              height={170}
              centerValue={inv.total}
              centerLabel="Total item"
              data={[
                { name: "Tersedia", value: inv.tersedia, color: chart.series[0] },
                { name: "Dipinjam", value: inv.dipinjam, color: chart.series[1] },
                { name: "Perawatan", value: inv.perawatan, color: chart.series[2] },
              ]}
            />
            <DonutLegend
              unit="unit"
              data={[
                { name: "Tersedia", value: inv.tersedia, color: chart.series[0] },
                { name: "Dipinjam", value: inv.dipinjam, color: chart.series[1] },
                { name: "Perawatan", value: inv.perawatan, color: chart.series[2] },
              ]}
            />
          </div>
          <div
            className={cn(
              "mt-5 flex items-start gap-3 rounded-2xl p-3.5 ring-1 ring-inset",
              inv.perawatan > 0 ? TONE_CLASS.amber : TONE_CLASS.green,
            )}
          >
            <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="text-xs leading-relaxed font-medium">
              {inv.perawatan > 0
                ? `${inv.perawatan} item butuh pengecekan atau perbaikan. ${pct(inv.tersedia, inv.total)} persen stok siap dipakai.`
                : "Semua inventaris dalam kondisi baik dan siap dipakai."}
            </p>
          </div>
        </Card>
      </section>

      {/* Row: notulensi, tugas, aktivitas */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2 2xl:grid-cols-3">
        <Card className="p-5 sm:p-6">
          <CardHeader
            icon={FileText}
            title="Notulensi Terbaru"
            action={
              <Link
                href="/notulensi"
                className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline dark:text-brand-300"
              >
                Lihat semua <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <ul className="mt-4 space-y-1">
            {recentMeetings.map((m) => (
              <li key={m.id}>
                <Link href={`/notulensi/${m.id}`} className="group flex items-center gap-3 rounded-2xl p-2.5 transition hover:bg-surface-2">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/60 dark:text-brand-200">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink group-hover:text-brand-700 dark:group-hover:text-brand-300">
                      {m.title}
                    </p>
                    <p className="text-xs text-ink-3">
                      {fmtDate(m.date)} <span className="mx-1 text-ink-3/50">|</span> {m.decisions.length} keputusan
                    </p>
                  </div>
                  <Badge tone={m.status === "final" ? "green" : "amber"}>{m.status === "final" ? "Final" : "Draf"}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHeader
            icon={SquareKanban}
            title="Tugas Mendatang"
            action={
              <Link
                href="/tugas"
                className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline dark:text-brand-300"
              >
                Lihat semua <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {upcomingTasks.length === 0 ? (
            <EmptyState icon={CircleCheck} title="Semua tugas beres" description="Tidak ada tugas terbuka saat ini." />
          ) : (
            <ul className="mt-4 space-y-1">
              {upcomingTasks.map((t) => {
                const n = daysUntil(t.due_date)
                const tone = n === null ? "slate" : n < 0 ? "red" : n <= 1 ? "amber" : "green"
                return (
                  <li key={t.id} className="flex items-center gap-3 rounded-2xl p-2.5 transition hover:bg-surface-2">
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => void completeTask(t.id, t.title)}
                      aria-label={`Tandai selesai ${t.title}`}
                      className="group flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-line transition hover:border-brand-500 disabled:cursor-not-allowed"
                    >
                      <CircleCheck className="h-3.5 w-3.5 text-brand-600 opacity-0 transition group-hover:opacity-100" />
                    </button>
                    <Link href={`/tugas?open=${t.id}`} className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{t.title}</p>
                      <p className="flex items-center gap-1.5 text-xs text-ink-3">
                        <Clock className="h-3 w-3" /> {fmtDate(t.due_date, "d MMM")}
                        <span className="mx-0.5 text-ink-3/50">|</span>
                        <span className={cn(PRIORITY_META[t.priority].tone === "red" && "font-semibold text-rose-600 dark:text-rose-300")}>
                          {PRIORITY_META[t.priority].label}
                        </span>
                      </p>
                    </Link>
                    <Badge tone={tone}>{dueLabel(t.due_date)}</Badge>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card className="p-5 sm:p-6 lg:col-span-2 2xl:col-span-1">
          <CardHeader
            icon={Zap}
            title="Aktivitas Terbaru"
            action={
              <Link
                href="/aktivitas"
                className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline dark:text-brand-300"
              >
                Lihat semua <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <ul className="mt-4 space-y-1">
            {recentActivity.map((a) => (
              <li key={a.id} className="flex items-start gap-3 rounded-2xl p-2.5">
                <Avatar name={nameOf(a.actor_id)} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] leading-snug text-ink-2">
                    <b className="font-bold text-ink">{nameOf(a.actor_id)}</b> {a.message}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-ink-3">{fmtRelative(a.created_at)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      {/* Kesehatan unit */}
      <Card className="p-5 sm:p-6">
        <CardHeader
          icon={ScanLine}
          title="Kesehatan Unit Lapangan"
          subtitle="Status, daya baterai, dan jadwal perawatan setiap unit AIO PestGuard"
          action={
            <Link
              href="/perangkat"
              className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline dark:text-brand-300"
            >
              Buka peta <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        <div className="scroll-thin -mx-5 mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 xl:grid-cols-4">
          {units.rows
            .filter((u) => u.status !== "gudang")
            .map((u) => {
              const meta = UNIT_STATUS_META[u.status]
              const battTone = u.battery < 25 ? "red" : u.battery < 50 ? "amber" : "green"
              return (
                <Link
                  key={u.id}
                  href={`/perangkat?unit=${u.id}`}
                  className="card-hover w-[70vw] max-w-[260px] shrink-0 snap-start rounded-2xl border border-line bg-surface-2/50 p-4 sm:w-auto sm:max-w-none"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-ink-3 tabular-nums">{u.code}</span>
                    <Badge tone={meta.tone} dot>
                      {meta.label}
                    </Badge>
                  </div>
                  <p className="mt-2 truncate text-sm font-bold text-ink">{u.name}</p>
                  <p className="truncate text-xs text-ink-3">{u.location_name}</p>
                  <div className="mt-3 flex items-center gap-2">
                    <BatteryMedium className="h-4 w-4 text-ink-3" />
                    <Progress value={u.battery} tone={battTone} />
                    <span className="text-xs font-bold text-ink tabular-nums">{u.battery}%</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate text-ink-3">Servis {dueLabel(u.next_service_at).toLowerCase()}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-ink-2">
                      <span className={cn("h-1.5 w-1.5 rounded-full", DOT_CLASS[unitSignal(u).tone])} />
                      {unitSignal(u).short}
                    </span>
                  </div>
                </Link>
              )
            })}
        </div>
      </Card>
    </div>
  )
}
