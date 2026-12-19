"use client"

import { useMemo, useState } from "react"
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek, subMonths } from "date-fns"
import { id as localeId } from "date-fns/locale/id"
import { motion } from "motion/react"
import { CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, Clock, Download, MapPin, Plus } from "lucide-react"
import { useAuth } from "@/lib/auth"
import { useTable } from "@/lib/store"
import { EVENT_META } from "@/lib/constants"
import type { CalendarEvent, EventType } from "@/lib/types"
import { cn, daysUntil, downloadFile, dueLabel, fmtDate, toISODate, todayISO } from "@/lib/utils"
import { EventForm } from "@/components/features/EventForm"
import { AvatarStack, Badge, Button, Card, CardHeader, EmptyState, PageHeader } from "@/components/ui/primitives"
import { useQuickAdd } from "@/lib/quickAdd"

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]

function toICS(events: CalendarEvent[]) {
  const stamp = (date: string, time: string) => {
    const d = new Date(`${date}T${time || "00:00"}:00`)
    return d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "")
  }
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/\n/g, "\\n")
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AIO Tech//Operations Hub//ID", "CALSCALE:GREGORIAN"]
  events.forEach((e) => {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.id}@aiotech`,
      `DTSTAMP:${stamp(todayISO(), "00:00")}`,
      `DTSTART:${stamp(e.date, e.start_time)}`,
      `DTEND:${stamp(e.date, e.end_time > e.start_time ? e.end_time : e.start_time)}`,
      `SUMMARY:${esc(e.title)}`,
      `LOCATION:${esc(e.location)}`,
      `DESCRIPTION:${esc(`${EVENT_META[e.type].label}. ${e.description}`)}`,
      "END:VEVENT",
    )
  })
  lines.push("END:VCALENDAR")
  return lines.join("\r\n")
}

export default function JadwalPage() {
  const { canEdit } = useAuth()
  const events = useTable("events")
  const profiles = useTable("profiles")
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [selected, setSelected] = useState(todayISO())
  const [filter, setFilter] = useState<EventType[]>([])
  const [form, setForm] = useState<{ open: boolean, event: CalendarEvent | null, date?: string }>({ open: false, event: null })
  useQuickAdd("jadwal", () => canEdit && setForm({ open: true, event: null }))

  const nameOf = (id: string) => profiles.rows.find((p) => p.id === id)?.full_name ?? "Anggota"

  const visible = useMemo(() => events.rows.filter((e) => filter.length === 0 || filter.includes(e.type)), [events.rows, filter])

  const byDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>()
    visible.forEach((e) => {
      const arr = map.get(e.date) ?? []
      arr.push(e)
      map.set(e.date, arr)
    })
    map.forEach((arr) => arr.sort((a, b) => a.start_time.localeCompare(b.start_time)))
    return map
  }, [visible])

  const days = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
        end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
      }),
    [month],
  )

  const upcoming = useMemo(
    () =>
      visible
        .filter((e) => {
          const n = daysUntil(e.date)
          return n !== null && n >= 0 && n <= 30
        })
        .sort((a, b) => a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time))
        .slice(0, 8),
    [visible],
  )

  const monthStats = useMemo(() => {
    const key = format(month, "yyyy-MM")
    const inMonth = events.rows.filter((e) => e.date.startsWith(key))
    const counts = (Object.keys(EVENT_META) as EventType[]).map((t) => ({ t, n: inMonth.filter((e) => e.type === t).length }))
    return { total: inMonth.length, counts }
  }, [events.rows, month])

  const selectedEvents = byDate.get(selected) ?? []
  const today = todayISO()

  const toggleFilter = (t: EventType) => setFilter((f) => (f.includes(t) ? f.filter((x) => x !== t) : [...f, t]))

  return (
    <div>
      <PageHeader
        eyebrow="Operasional"
        title="Penjadwalan"
        description="Kalender bersama untuk rapat, kunjungan lahan, instalasi, maintenance, dan deadline. Ekspor ke Google Calendar atau kalender HP dengan satu klik."
        actions={
          <>
            <Button
              variant="secondary"
              icon={Download}
              onClick={() => downloadFile("jadwal-aio-tech.ics", toICS(events.rows), "text/calendar")}
            >
              Ekspor kalender
            </Button>
            {canEdit ? (
              <Button icon={Plus} onClick={() => setForm({ open: true, event: null, date: selected })}>
                Jadwal baru
              </Button>
            ) : null}
          </>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {(Object.keys(EVENT_META) as EventType[]).map((t) => {
          const on = filter.length === 0 || filter.includes(t)
          return (
            <button
              key={t}
              type="button"
              onClick={() => toggleFilter(t)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                on ? "border-line bg-surface text-ink" : "border-transparent bg-transparent text-ink-3 line-through",
              )}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: EVENT_META[t].color }} />
              {EVENT_META[t].label}
            </button>
          )
        })}
        {filter.length ? (
          <button
            type="button"
            onClick={() => setFilter([])}
            className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
          >
            Tampilkan semua
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[1fr_360px]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-ink capitalize">
                {format(month, "MMMM yyyy", { locale: localeId })}
              </h2>
              <p className="text-xs text-ink-3">{monthStats.total} kegiatan bulan ini</p>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setMonth(startOfMonth(new Date()))
                  setSelected(todayISO())
                }}
              >
                Hari ini
              </Button>
              <Button variant="secondary" size="icon" aria-label="Bulan sebelumnya" onClick={() => setMonth((m) => subMonths(m, 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="secondary" size="icon" aria-label="Bulan berikutnya" onClick={() => setMonth((m) => addMonths(m, 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-7 border-b border-line bg-surface-2 text-center text-[11px] font-bold tracking-wider text-ink-3 uppercase">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-2.5">
                {d}
              </div>
            ))}
          </div>
          <motion.div key={format(month, "yyyy-MM")} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-7">
            {days.map((d) => {
              const iso = toISODate(d)
              const list = byDate.get(iso) ?? []
              const inMonth = isSameMonth(d, month)
              const isToday = iso === today
              const isSel = iso === selected
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelected(iso)}
                  onDoubleClick={() => canEdit && setForm({ open: true, event: null, date: iso })}
                  className={cn(
                    "group relative min-h-[92px] border-r border-b border-line p-1.5 text-left transition sm:min-h-[112px] sm:p-2 [&:nth-child(7n)]:border-r-0",
                    inMonth ? "bg-surface" : "bg-surface-2/60",
                    isSel && "bg-brand-50/70 dark:bg-brand-950/50",
                    "hover:bg-brand-50/50 dark:hover:bg-brand-950/30",
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold tabular-nums",
                      isToday ? "bg-brand-700 text-white shadow-sm" : inMonth ? "text-ink" : "text-ink-3/60",
                      isSel && !isToday && "ring-2 ring-brand-400",
                    )}
                  >
                    {format(d, "d")}
                  </span>
                  <div className="mt-1 space-y-1">
                    {list.slice(0, 2).map((e) => (
                      <span
                        key={e.id}
                        className="hidden truncate rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold text-white sm:block"
                        style={{ background: EVENT_META[e.type].color }}
                      >
                        {e.start_time} {e.title}
                      </span>
                    ))}
                    <div className="flex gap-1 sm:hidden">
                      {list.slice(0, 3).map((e) => (
                        <span key={e.id} className="h-1.5 w-1.5 rounded-full" style={{ background: EVENT_META[e.type].color }} />
                      ))}
                    </div>
                    {list.length > 2 ? (
                      <span className="hidden text-[10.5px] font-semibold text-ink-3 sm:block">+{list.length - 2} lagi</span>
                    ) : null}
                  </div>
                </button>
              )
            })}
          </motion.div>
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <CardHeader
              icon={CalendarDays}
              title={fmtDate(selected, "EEEE, d MMMM")}
              subtitle={`${selectedEvents.length} kegiatan`}
              action={
                canEdit ? (
                  <Button size="sm" variant="soft" icon={CalendarPlus} onClick={() => setForm({ open: true, event: null, date: selected })}>
                    Tambah
                  </Button>
                ) : null
              }
            />
            {selectedEvents.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="Hari ini kosong"
                description="Klik dua kali tanggal di kalender untuk menambah jadwal."
                className="py-8"
              />
            ) : (
              <ul className="mt-4 space-y-2">
                {selectedEvents.map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={() => setForm({ open: true, event: e })}
                      className="flex w-full gap-3 rounded-2xl border border-line p-3 text-left transition hover:border-brand-300/60 hover:bg-surface-2"
                    >
                      <span className="w-1 shrink-0 rounded-full" style={{ background: EVENT_META[e.type].color }} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-ink">{e.title}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-3">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />{" "}
                            {e.type === "deadline" ? `Batas ${e.start_time}` : `${e.start_time} sampai ${e.end_time}`}
                          </span>
                          {e.location ? (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" /> {e.location}
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-2 flex items-center justify-between">
                          <AvatarStack names={e.attendees.map(nameOf)} max={4} />
                          <Badge tone={EVENT_META[e.type].tone}>{EVENT_META[e.type].label}</Badge>
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <CardHeader icon={Clock} title="Agenda 30 hari ke depan" />
            {upcoming.length === 0 ? (
              <p className="mt-4 text-sm text-ink-3">Belum ada agenda terjadwal.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {upcoming.map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={() => setForm({ open: true, event: e })}
                      className="flex w-full items-center gap-3 text-left"
                    >
                      <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-surface-2 ring-1 ring-[var(--line)]">
                        <span className="text-[9px] font-bold text-ink-3 uppercase">{fmtDate(e.date, "MMM")}</span>
                        <span className="text-sm leading-none font-extrabold text-ink">{fmtDate(e.date, "d")}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">{e.title}</p>
                        <p className="text-xs text-ink-3">
                          {dueLabel(e.date)} <span className="mx-1 text-ink-3/50">|</span> {e.start_time}
                        </p>
                      </div>
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: EVENT_META[e.type].color }} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <p className="text-sm font-bold text-ink">Komposisi bulan ini</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-3">
              {monthStats.total === 0
                ? "Belum ada kegiatan di bulan ini."
                : `Kegiatan terbanyak adalah ${EVENT_META[[...monthStats.counts].sort((a, b) => b.n - a.n)[0].t].label.toLowerCase()}. Pastikan ada jeda untuk maintenance agar unit tetap sehat.`}
            </p>
            <div className="mt-4 flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-surface-2">
              {monthStats.counts
                .filter((c) => c.n > 0)
                .map((c) => (
                  <div
                    key={c.t}
                    title={`${EVENT_META[c.t].label} ${c.n}`}
                    style={{ width: `${(c.n / Math.max(1, monthStats.total)) * 100}%`, background: EVENT_META[c.t].color }}
                  />
                ))}
            </div>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5">
              {monthStats.counts.map((c) => (
                <li key={c.t} className="flex items-center gap-2 text-xs">
                  <span className="h-2 w-2 rounded-full" style={{ background: EVENT_META[c.t].color }} />
                  <span className="text-ink-2">{EVENT_META[c.t].label}</span>
                  <span className="ml-auto font-bold text-ink tabular-nums">{c.n}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      {form.open ? (
        <EventForm open={form.open} onClose={() => setForm({ open: false, event: null })} event={form.event} defaultDate={form.date} />
      ) : null}
    </div>
  )
}
