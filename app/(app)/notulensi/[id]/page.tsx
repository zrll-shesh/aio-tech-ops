"use client"

import { useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  ArrowLeft,
  CalendarDays,
  CircleCheck,
  Clock,
  FileText,
  MapPin,
  MessageCircle,
  Pencil,
  Printer,
  Trash,
  UserRound,
} from "lucide-react"
import { useAuth } from "@/lib/auth"
import { deleteRow, updateRow, useTable } from "@/lib/store"
import { MEETING_TYPE_TONE, PRIORITY_META, TASK_STATUS_META } from "@/lib/constants"
import { cn, fmtDate } from "@/lib/utils"
import { waLink } from "@/lib/wa"
import { LogoMark } from "@/components/brand/Logo"
import { MeetingForm } from "@/components/features/MeetingForm"
import { useConfirm } from "@/components/ui/overlay"
import { Avatar, Badge, Button, Card, EmptyState, LinkButton, Skeleton } from "@/components/ui/primitives"

export default function NotulensiDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const confirm = useConfirm()
  const { canEdit } = useAuth()
  const meetings = useTable("meetings")
  const tasks = useTable("tasks")
  const profiles = useTable("profiles")
  const [editOpen, setEditOpen] = useState(false)

  const meeting = meetings.rows.find((m) => m.id === params.id)
  const nameOf = (id: string | null) => profiles.rows.find((p) => p.id === id)?.full_name ?? "Belum ditentukan"
  const linked = tasks.rows.filter((t) => t.meeting_id === params.id)

  if (meetings.loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-[600px] rounded-3xl" />
      </div>
    )
  }

  if (!meeting) {
    return (
      <Card>
        <EmptyState
          icon={FileText}
          title="Notulensi tidak ditemukan"
          description="Mungkin sudah dihapus atau tautannya salah."
          action={
            <LinkButton href="/notulensi" variant="secondary" icon={ArrowLeft}>
              Kembali ke daftar
            </LinkButton>
          }
        />
      </Card>
    )
  }

  const remove = async () => {
    const ok = await confirm({
      title: "Hapus notulensi?",
      description: `Notulensi "${meeting.title}" akan dihapus permanen. Tugas tindak lanjut tetap ada di papan Tugas.`,
      confirmLabel: "Hapus",
      danger: true,
    })
    if (!ok) return
    try {
      await deleteRow("meetings", meeting.id, { label: meeting.title })
      toast.success("Notulensi dihapus")
      router.replace("/notulensi")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus")
    }
  }

  const toggleTask = async (id: string, done: boolean, title: string) => {
    try {
      await updateRow(
        "tasks",
        id,
        { status: done ? "done" : "todo", completed_at: done ? new Date().toISOString() : null },
        { label: title, message: done ? `menyelesaikan tugas "${title}"` : `membuka kembali tugas "${title}"` },
      )
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memperbarui tugas")
    }
  }

  const agendaLines = meeting.agenda
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)

  const shareText = [
    `*Notulensi: ${meeting.title}*`,
    `${fmtDate(meeting.date, "EEEE, d MMMM yyyy")}, ${meeting.start_time} sampai ${meeting.end_time}, ${meeting.location}`,
    "",
    meeting.decisions.length ? "*Keputusan*" : "",
    ...meeting.decisions.map((d, i) => `${i + 1}. ${d}`),
    linked.length ? "" : "",
    linked.length ? "*Tindak lanjut*" : "",
    ...linked.map((t) => `- ${t.title} (${nameOf(t.assignee_id)}${t.due_date ? `, ${fmtDate(t.due_date, "d MMM")}` : ""})`),
    "",
    typeof window !== "undefined" ? `Detail lengkap: ${window.location.href}` : "",
  ]
    .filter((l, i, arr) => l !== "" || (arr[i - 1] !== "" && i > 0))
    .join("\n")
    .trim()

  return (
    <div>
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href="/notulensi" className="inline-flex items-center gap-2 text-sm font-semibold text-ink-2 hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> Semua notulensi
        </Link>
        <div className="flex flex-wrap gap-2">
          <LinkButton href={waLink(null, shareText)} external variant="secondary" icon={MessageCircle}>
            Bagikan ke WhatsApp
          </LinkButton>
          <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
            Cetak atau simpan PDF
          </Button>
          {canEdit ? (
            <>
              <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>
                Edit
              </Button>
              <Button variant="ghost" icon={Trash} onClick={() => void remove()} className="text-rose-600 hover:text-rose-700">
                Hapus
              </Button>
            </>
          ) : null}
        </div>
      </div>

      <article className="card print-area mx-auto max-w-4xl overflow-hidden">
        <header className="relative overflow-hidden border-b border-line bg-gradient-to-br from-brand-50 via-surface to-earth-50 px-6 py-7 sm:px-10 dark:from-brand-950 dark:via-surface dark:to-earth-800/20">
          <div className="flex items-start justify-between gap-6">
            <div>
              <div className="flex items-center gap-2">
                <Badge tone={MEETING_TYPE_TONE[meeting.type]}>{meeting.type}</Badge>
                <Badge tone={meeting.status === "final" ? "green" : "amber"} dot>
                  {meeting.status === "final" ? "Final" : "Draf"}
                </Badge>
              </div>
              <p className="mt-4 text-[11px] font-bold tracking-[0.18em] text-brand-600 uppercase dark:text-brand-300">Notulensi Rapat</p>
              <h1 className="mt-1 text-2xl leading-tight font-extrabold tracking-tight text-ink sm:text-3xl">{meeting.title}</h1>
            </div>
            <div className="hidden text-right sm:block">
              <LogoMark className="ml-auto h-10" />
              <p className="mt-2 text-xs font-bold text-ink">AIO Tech</p>
              <p className="text-[10px] text-ink-3">Tim Operasional</p>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: CalendarDays, label: "Tanggal", value: fmtDate(meeting.date, "EEEE, d MMMM yyyy") },
              { icon: Clock, label: "Waktu", value: `${meeting.start_time} sampai ${meeting.end_time} WIB` },
              { icon: MapPin, label: "Lokasi", value: meeting.location || "Tidak dicatat" },
              { icon: UserRound, label: "Notulis", value: nameOf(meeting.note_taker_id) },
            ].map((m) => (
              <div key={m.label} className="rounded-2xl bg-surface/70 p-3 ring-1 ring-[var(--line)]">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-3">
                  <m.icon className="h-3.5 w-3.5" /> {m.label}
                </p>
                <p className="mt-1 text-[13px] font-semibold text-ink">{m.value}</p>
              </div>
            ))}
          </div>
        </header>

        <div className="space-y-8 px-6 py-8 sm:px-10">
          <section>
            <h2 className="mb-3 text-xs font-bold tracking-[0.16em] text-ink-3 uppercase">Peserta ({meeting.attendees.length})</h2>
            <div className="flex flex-wrap gap-2">
              {meeting.attendees.map((id) => (
                <span
                  key={id}
                  className="inline-flex items-center gap-2 rounded-full border border-line py-1 pr-3 pl-1 text-xs font-semibold text-ink-2"
                >
                  <Avatar name={nameOf(id)} size="xs" />
                  {nameOf(id)}
                  {id === meeting.facilitator_id ? <span className="text-brand-600 dark:text-brand-300">(Pemimpin)</span> : null}
                </span>
              ))}
            </div>
          </section>

          {agendaLines.length ? (
            <section>
              <h2 className="mb-3 text-xs font-bold tracking-[0.16em] text-ink-3 uppercase">Agenda</h2>
              <ol className="space-y-2">
                {agendaLines.map((l, i) => (
                  <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-ink">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-xs font-bold text-ink-2">
                      {i + 1}
                    </span>
                    {l.replace(/^\d+[.)]\s*/, "")}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <section>
            <h2 className="mb-3 text-xs font-bold tracking-[0.16em] text-ink-3 uppercase">Pembahasan</h2>
            <div className="space-y-3 text-[15px] leading-[1.75] text-ink">
              {meeting.discussion ? (
                meeting.discussion.split(/\n{2,}/).map((p, i) => (
                  <p key={i} className="whitespace-pre-line">
                    {p}
                  </p>
                ))
              ) : (
                <p className="text-ink-3">Belum ada ringkasan pembahasan.</p>
              )}
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-xs font-bold tracking-[0.16em] text-ink-3 uppercase">Keputusan ({meeting.decisions.length})</h2>
            {meeting.decisions.length ? (
              <ul className="space-y-2">
                {meeting.decisions.map((d, i) => (
                  <li
                    key={i}
                    className="flex gap-3 rounded-2xl bg-brand-50/60 p-3.5 text-[15px] leading-relaxed text-ink ring-1 ring-brand-100 dark:bg-brand-950/40 dark:ring-brand-900"
                  >
                    <CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600 dark:text-brand-300" />
                    {d}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-3">Tidak ada keputusan tercatat.</p>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-xs font-bold tracking-[0.16em] text-ink-3 uppercase">Tindak lanjut ({linked.length})</h2>
            {linked.length ? (
              <div className="overflow-hidden rounded-2xl border border-line">
                <table className="w-full text-left text-sm">
                  <thead className="bg-surface-2 text-xs text-ink-3">
                    <tr>
                      <th className="w-10 px-3 py-2.5" />
                      <th className="px-3 py-2.5 font-semibold">Tugas</th>
                      <th className="px-3 py-2.5 font-semibold">PIC</th>
                      <th className="px-3 py-2.5 font-semibold">Tenggat</th>
                      <th className="px-3 py-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {linked.map((t) => (
                      <tr key={t.id} className="border-t border-line">
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={t.status === "done"}
                            disabled={!canEdit}
                            onChange={(e) => void toggleTask(t.id, e.target.checked, t.title)}
                            className="h-4 w-4 accent-brand-600"
                            aria-label={`Selesai ${t.title}`}
                          />
                        </td>
                        <td className={cn("px-3 py-2.5 font-semibold text-ink", t.status === "done" && "text-ink-3 line-through")}>
                          {t.title}
                          <span className="ml-2 align-middle">
                            <Badge tone={PRIORITY_META[t.priority].tone}>{PRIORITY_META[t.priority].label}</Badge>
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-ink-2">{nameOf(t.assignee_id)}</td>
                        <td className="px-3 py-2.5 text-ink-2">{fmtDate(t.due_date, "d MMM yyyy")}</td>
                        <td className="px-3 py-2.5">
                          <Badge tone={TASK_STATUS_META[t.status].tone}>{TASK_STATUS_META[t.status].label}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-ink-3">Belum ada tindak lanjut. Tambahkan lewat tombol Edit.</p>
            )}
          </section>

          <footer className="grid grid-cols-1 gap-8 border-t border-line pt-8 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-ink-3">Pemimpin rapat</p>
              <div className="mt-14 border-b border-dashed border-line" />
              <p className="mt-2 font-semibold text-ink">{nameOf(meeting.facilitator_id)}</p>
            </div>
            <div>
              <p className="text-xs text-ink-3">Notulis</p>
              <div className="mt-14 border-b border-dashed border-line" />
              <p className="mt-2 font-semibold text-ink">{nameOf(meeting.note_taker_id)}</p>
            </div>
          </footer>
        </div>
      </article>

      {editOpen ? <MeetingForm open={editOpen} onClose={() => setEditOpen(false)} meeting={meeting} /> : null}
    </div>
  )
}
