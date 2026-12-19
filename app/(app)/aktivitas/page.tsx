"use client"

import { useMemo, useState } from "react"
import { CirclePlus, Pencil, RotateCcwClock, Trash, Zap } from "lucide-react"
import { useTable } from "@/lib/store"
import { buildBuckets, countInBuckets } from "@/lib/insights"
import { ENTITY_LABEL } from "@/lib/constants"
import type { ActivityAction, TableName } from "@/lib/types"
import { cn, daysUntil, fmtDate, toISODate } from "@/lib/utils"
import { Bars, ChartCard } from "@/components/charts/Charts"
import { Avatar, Card, EmptyState, PageHeader, Select, Skeleton } from "@/components/ui/primitives"

const ACTION_META: Record<ActivityAction, { icon: typeof CirclePlus, cls: string, label: string }> = {
  create: { icon: CirclePlus, cls: "bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-200", label: "Tambah" },
  update: { icon: Pencil, cls: "bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-200", label: "Ubah" },
  delete: { icon: Trash, cls: "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-200", label: "Hapus" },
}

export default function AktivitasPage() {
  const activity = useTable("activity_log")
  const profiles = useTable("profiles")
  const [entity, setEntity] = useState<"semua" | TableName>("semua")
  const [actor, setActor] = useState("semua")
  const [limit, setLimit] = useState(60)

  const nameOf = (id: string | null) => profiles.rows.find((p) => p.id === id)?.full_name ?? "Sistem"

  const filtered = useMemo(
    () =>
      [...activity.rows]
        .filter((a) => entity === "semua" || a.entity === entity)
        .filter((a) => actor === "semua" || a.actor_id === actor)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [activity.rows, entity, actor],
  )

  const groups = useMemo(() => {
    const map = new Map<string, typeof filtered>()
    filtered.slice(0, limit).forEach((a) => {
      const key = toISODate(new Date(a.created_at))
      const arr = map.get(key) ?? []
      arr.push(a)
      map.set(key, arr)
    })
    return [...map.entries()]
  }, [filtered, limit])

  const daily = useMemo(() => {
    const buckets = buildBuckets(14, 1)
    const counts = countInBuckets(activity.rows, (a) => a.created_at, buckets)
    const byType = (type: string) =>
      countInBuckets(
        activity.rows.filter((a) => a.action === type),
        (a) => a.created_at,
        buckets,
      )
    const c = byType("create")
    const u = byType("update")
    const d = byType("delete")
    return buckets.map((b, i) => ({
      label: b.label,
      _range: b.range,
      _meta: counts[i] ? `${c[i]} tambah, ${u[i]} ubah, ${d[i]} hapus` : "Tidak ada perubahan data",
      aksi: counts[i],
    }))
  }, [activity.rows])

  const activityStats = useMemo(() => {
    const recent = activity.rows.filter((a) => {
      const n = daysUntil(a.created_at)
      return n !== null && n >= -13
    })
    const per = new Map<string, number>()
    recent.forEach((a) => per.set(a.actor_id ?? "", (per.get(a.actor_id ?? "") ?? 0) + 1))
    const top = [...per.entries()].sort((a, b) => b[1] - a[1])[0]
    const busiest = [...daily].sort((a, b) => b.aksi - a.aksi)[0]
    const byEntity = new Map<string, number>()
    recent.forEach((a) => byEntity.set(a.entity, (byEntity.get(a.entity) ?? 0) + 1))
    const topEntity = [...byEntity.entries()].sort((a, b) => b[1] - a[1])[0]
    return { top, busiest, topEntity, recent: recent.length }
  }, [activity.rows, daily])

  const entities = useMemo(() => [...new Set(activity.rows.map((a) => a.entity))], [activity.rows])
  const total14 = daily.reduce((s, d) => s + d.aksi, 0)

  return (
    <div>
      <PageHeader
        eyebrow="Tim"
        title="Log Aktivitas"
        description="Jejak setiap perubahan data. Berguna untuk mengetahui siapa yang menambah, mengubah, atau menghapus sesuatu dan kapan itu terjadi."
      />

      <ChartCard
        icon={Zap}
        title="Aktivitas harian"
        subtitle="Jumlah perubahan data dalam 14 hari terakhir"
        className="mb-6"
        table={{ columns: ["Hari", "Aksi", "Rincian"], rows: daily.map((d) => [d._range, d.aksi, d._meta]) }}
        stats={[
          { label: "Total perubahan", value: activityStats.recent, hint: "14 hari terakhir" },
          { label: "Rata-rata", value: `${String(Math.round((activityStats.recent / 14) * 10) / 10).replace(".", ",")} per hari` },
          {
            label: "Paling aktif",
            value: activityStats.top ? nameOf(activityStats.top[0] || null).split(" ")[0] : "Belum ada",
            hint: activityStats.top ? `${activityStats.top[1]} perubahan` : "",
          },
          {
            label: "Modul tersibuk",
            value: activityStats.topEntity ? (ENTITY_LABEL[activityStats.topEntity[0]] ?? activityStats.topEntity[0]) : "Belum ada",
            hint: activityStats.topEntity ? `${activityStats.topEntity[1]} perubahan` : "",
          },
        ]}
        insight={
          total14 ? (
            <>
              Tim mencatat <b className="text-ink">{total14} perubahan data</b> dalam dua minggu terakhir. Aktivitas yang rendah beberapa
              hari berturut-turut bisa menandakan data lapangan belum diperbarui.
            </>
          ) : (
            "Belum ada aktivitas dalam 14 hari terakhir."
          )
        }
      >
        <Bars data={daily} series={[{ key: "aksi", name: "Aksi" }]} height={220} valueLabels showAverage />
      </ChartCard>

      <Card className="overflow-hidden">
        <div className="grid grid-cols-2 gap-2 border-b border-line p-4 sm:flex sm:items-center sm:gap-3">
          <p className="col-span-2 flex-1 text-sm font-bold text-ink">{filtered.length} catatan</p>
          <Select value={entity} onChange={(e) => setEntity(e.target.value as typeof entity)} className="sm:w-48">
            <option value="semua">Semua modul</option>
            {entities.map((e) => (
              <option key={e} value={e}>
                {ENTITY_LABEL[e]}
              </option>
            ))}
          </Select>
          <Select value={actor} onChange={(e) => setActor(e.target.value)} className="sm:w-52">
            <option value="semua">Semua anggota</option>
            {profiles.rows.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </Select>
        </div>

        {activity.loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <EmptyState icon={RotateCcwClock} title="Belum ada aktivitas" description="Setiap perubahan data akan tercatat di sini." />
        ) : (
          <div className="p-4 sm:p-6">
            {groups.map(([day, list]) => (
              <section key={day} className="mb-6 last:mb-0">
                <p className="mb-3 text-xs font-bold tracking-[0.14em] text-ink-3 uppercase">{fmtDate(day, "EEEE, d MMMM yyyy")}</p>
                <ol className="relative space-y-1 before:absolute before:top-3 before:bottom-3 before:left-[17px] before:w-px before:bg-[var(--line)]">
                  {list.map((a) => {
                    const meta = ACTION_META[a.action]
                    const Icon = meta.icon
                    return (
                      <li key={a.id} className="relative flex items-start gap-3 rounded-2xl p-1.5 transition hover:bg-surface-2/60">
                        <span
                          className={cn(
                            "relative z-10 flex h-[22px] w-[22px] shrink-0 translate-x-[6px] items-center justify-center rounded-full ring-4 ring-[var(--surface)]",
                            meta.cls,
                          )}
                        >
                          <Icon className="h-3 w-3" />
                        </span>
                        <Avatar name={nameOf(a.actor_id)} size="xs" className="ml-2" />
                        <p className="min-w-0 flex-1 text-[13px] leading-relaxed text-ink-2">
                          <b className="font-bold text-ink">{nameOf(a.actor_id)}</b> {a.message}
                          <span className="ml-2 rounded-md bg-surface-2 px-1.5 py-0.5 text-[10.5px] font-semibold text-ink-3">
                            {ENTITY_LABEL[a.entity] ?? a.entity}
                          </span>
                        </p>
                        <span className="shrink-0 pt-0.5 text-[11px] text-ink-3 tabular-nums">{fmtDate(a.created_at, "HH:mm")}</span>
                      </li>
                    )
                  })}
                </ol>
              </section>
            ))}
            {filtered.length > limit ? (
              <div className="mt-4 text-center">
                <button
                  type="button"
                  onClick={() => setLimit((l) => l + 60)}
                  className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300"
                >
                  Muat lebih banyak
                </button>
              </div>
            ) : null}
          </div>
        )}
      </Card>
    </div>
  )
}
