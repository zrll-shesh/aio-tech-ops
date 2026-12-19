"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { motion } from "motion/react"
import { CalendarDays, CircleCheck, Clock, FileText, ListChecks, MapPin, Plus } from "lucide-react"
import { useAuth } from "@/lib/auth"
import { useTable } from "@/lib/store"
import { MEETING_TYPES, MEETING_TYPE_TONE } from "@/lib/constants"
import { fmtDate, parseDate, pct } from "@/lib/utils"
import type { MeetingType } from "@/lib/types"
import { MeetingForm } from "@/components/features/MeetingForm"
import {
  AvatarStack,
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Progress,
  SearchInput,
  Select,
  Skeleton,
  StatPill,
} from "@/components/ui/primitives"
import { useQuickAdd } from "@/lib/quickAdd"

export default function NotulensiPage() {
  const { canEdit } = useAuth()
  const meetings = useTable("meetings")
  const tasks = useTable("tasks")
  const profiles = useTable("profiles")
  const [q, setQ] = useState("")
  const [type, setType] = useState<"semua" | MeetingType>("semua")
  const [status, setStatus] = useState<"semua" | "final" | "draft">("semua")
  const [formOpen, setFormOpen] = useState(false)
  useQuickAdd("notulensi", () => canEdit && setFormOpen(true))

  const nameOf = (id: string) => profiles.rows.find((p) => p.id === id)?.full_name ?? "Anggota"

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return [...meetings.rows]
      .filter((m) => (type === "semua" ? true : m.type === type))
      .filter((m) => (status === "semua" ? true : m.status === status))
      .filter(
        (m) =>
          !term ||
          m.title.toLowerCase().includes(term) ||
          m.discussion.toLowerCase().includes(term) ||
          m.location.toLowerCase().includes(term),
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.start_time.localeCompare(a.start_time))
  }, [meetings.rows, q, type, status])

  const summary = useMemo(() => {
    const now = new Date()
    const thisMonth = meetings.rows.filter((m) => {
      const d = parseDate(m.date)
      return d && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    }).length
    const decisions = meetings.rows.reduce((s, m) => s + m.decisions.length, 0)
    const linked = tasks.rows.filter((t) => t.meeting_id)
    const linkedDone = linked.filter((t) => t.status === "done").length
    return {
      total: meetings.rows.length,
      thisMonth,
      drafts: meetings.rows.filter((m) => m.status === "draft").length,
      decisions,
      followRate: pct(linkedDone, linked.length),
      linked: linked.length,
    }
  }, [meetings.rows, tasks.rows])

  return (
    <div>
      <PageHeader
        eyebrow="Operasional"
        title="Notulensi Rapat"
        description="Semua catatan rapat tim di satu tempat. Setiap keputusan bisa langsung diubah menjadi tugas sehingga tidak ada tindak lanjut yang terlewat."
        actions={
          canEdit ? (
            <Button icon={Plus} onClick={() => setFormOpen(true)}>
              Notulensi baru
            </Button>
          ) : null
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        <StatPill label="Total" value={summary.total} />
        <StatPill label="Bulan ini" value={summary.thisMonth} tone="blue" />
        <StatPill label="Keputusan tercatat" value={summary.decisions} tone="brown" />
        <StatPill label="Draf" value={summary.drafts} tone="amber" />
        <StatPill label="Tindak lanjut selesai" value={`${summary.followRate}%`} tone="green" />
      </div>

      <Card className="mb-6 grid grid-cols-2 gap-2 p-3 sm:flex sm:items-center sm:gap-3">
        <SearchInput value={q} onChange={setQ} placeholder="Cari judul, isi pembahasan, atau lokasi" className="col-span-2 flex-1" />
        <Select value={type} onChange={(e) => setType(e.target.value as typeof type)} className="sm:w-44">
          <option value="semua">Semua jenis</option>
          {MEETING_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="sm:w-40">
          <option value="semua">Semua status</option>
          <option value="final">Final</option>
          <option value="draft">Draf</option>
        </Select>
      </Card>

      {meetings.loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-56 rounded-3xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={FileText}
            title={meetings.rows.length ? "Tidak ada yang cocok" : "Belum ada notulensi"}
            description={meetings.rows.length ? "Coba ubah kata kunci atau filter." : "Mulai catat rapat pertama tim kamu."}
            action={
              canEdit && !meetings.rows.length ? (
                <Button icon={Plus} onClick={() => setFormOpen(true)}>
                  Notulensi baru
                </Button>
              ) : null
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((m, i) => {
            const linked = tasks.rows.filter((t) => t.meeting_id === m.id)
            const done = linked.filter((t) => t.status === "done").length
            return (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i, 10) * 0.03 }}
              >
                <Link href={`/notulensi/${m.id}`} className="card card-hover flex h-full flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={MEETING_TYPE_TONE[m.type]}>{m.type}</Badge>
                    <Badge tone={m.status === "final" ? "green" : "amber"} dot>
                      {m.status === "final" ? "Final" : "Draf"}
                    </Badge>
                  </div>
                  <h3 className="mt-3 line-clamp-2 text-base leading-snug font-bold text-ink">{m.title}</h3>
                  <div className="mt-2 space-y-1 text-xs text-ink-3">
                    <p className="flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5" /> {fmtDate(m.date, "EEEE, d MMM yyyy")}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" /> {m.start_time} sampai {m.end_time}
                    </p>
                    {m.location ? (
                      <p className="flex items-center gap-1.5 truncate">
                        <MapPin className="h-3.5 w-3.5" /> {m.location}
                      </p>
                    ) : null}
                  </div>
                  <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-ink-2">
                    {m.discussion || "Belum ada ringkasan pembahasan."}
                  </p>
                  <div className="mt-auto pt-4">
                    {linked.length ? (
                      <div className="mb-3">
                        <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-ink-3">
                          <span className="inline-flex items-center gap-1">
                            <ListChecks className="h-3.5 w-3.5" /> Tindak lanjut
                          </span>
                          <span>
                            {done}/{linked.length}
                          </span>
                        </div>
                        <Progress value={pct(done, linked.length)} />
                      </div>
                    ) : null}
                    <div className="flex items-center justify-between border-t border-line pt-3">
                      <AvatarStack names={m.attendees.map(nameOf)} />
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-3">
                        <CircleCheck className="h-3.5 w-3.5 text-brand-600" /> {m.decisions.length} keputusan
                      </span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            )
          })}
        </div>
      )}

      {formOpen ? <MeetingForm open={formOpen} onClose={() => setFormOpen(false)} /> : null}
    </div>
  )
}
