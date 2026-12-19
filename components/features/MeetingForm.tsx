"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Plus, Trash, X } from "lucide-react"
import type { Meeting, MeetingStatus, MeetingType, TaskPriority } from "@/lib/types"
import { insertRow, updateRow, useTable } from "@/lib/store"
import { useAuth } from "@/lib/auth"
import { MEETING_TYPES, PRIORITY_META, PRIORITIES } from "@/lib/constants"
import { cn, shiftDate, todayISO } from "@/lib/utils"
import { Modal } from "@/components/ui/overlay"
import { Avatar, Button, Field, Input, Select, Textarea } from "@/components/ui/primitives"

interface ActionDraft {
  title: string
  assignee_id: string
  due_date: string
  priority: TaskPriority
}

export function MeetingForm({
  open,
  onClose,
  meeting,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  meeting?: Meeting | null
  onSaved?: (id: string) => void
}) {
  const { user } = useAuth()
  const { rows: profiles } = useTable("profiles")
  const editing = !!meeting
  const members = profiles

  const [title, setTitle] = useState(meeting?.title ?? "")
  const [type, setType] = useState<MeetingType>(meeting?.type ?? "Internal")
  const [status, setStatus] = useState<MeetingStatus>(meeting?.status ?? "final")
  const [date, setDate] = useState(meeting?.date ?? todayISO())
  const [start, setStart] = useState(meeting?.start_time ?? "09:00")
  const [end, setEnd] = useState(meeting?.end_time ?? "10:00")
  const [location, setLocation] = useState(meeting?.location ?? "")
  const [facilitator, setFacilitator] = useState(meeting?.facilitator_id ?? user?.id ?? "")
  const [noteTaker, setNoteTaker] = useState(meeting?.note_taker_id ?? user?.id ?? "")
  const [attendees, setAttendees] = useState<string[]>(meeting?.attendees ?? (user ? [user.id] : []))
  const [agenda, setAgenda] = useState(meeting?.agenda ?? "")
  const [discussion, setDiscussion] = useState(meeting?.discussion ?? "")
  const [decisions, setDecisions] = useState<string[]>(meeting?.decisions.length ? meeting.decisions : [""])
  const [actions, setActions] = useState<ActionDraft[]>([])
  const [saving, setSaving] = useState(false)

  const toggleAttendee = (id: string) => setAttendees((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]))

  const save = async () => {
    if (!title.trim()) {
      toast.error("Judul rapat wajib diisi")
      return
    }
    setSaving(true)
    const payload = {
      title: title.trim(),
      type,
      status,
      date,
      start_time: start,
      end_time: end,
      location: location.trim(),
      facilitator_id: facilitator || null,
      note_taker_id: noteTaker || null,
      attendees,
      agenda,
      discussion,
      decisions: decisions.map((d) => d.trim()).filter(Boolean),
    }
    try {
      let id = meeting?.id ?? ""
      if (editing && meeting) {
        await updateRow("meetings", meeting.id, payload, { label: payload.title })
      } else {
        const row = await insertRow("meetings", { ...payload, created_by: user?.id ?? null }, { label: payload.title })
        id = row.id
      }
      const validActions = actions.filter((a) => a.title.trim())
      for (const a of validActions) {
        await insertRow(
          "tasks",
          {
            title: a.title.trim(),
            description: `Tindak lanjut dari rapat ${payload.title}`,
            status: "todo",
            priority: a.priority,
            assignee_id: a.assignee_id || null,
            due_date: a.due_date || null,
            meeting_id: id,
            completed_at: null,
            created_by: user?.id ?? null,
          },
          { label: a.title.trim() },
        )
      }
      toast.success(
        editing
          ? "Notulensi diperbarui"
          : `Notulensi tersimpan${validActions.length ? ` dengan ${validActions.length} tugas tindak lanjut` : ""}`,
      )
      onSaved?.(id)
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan notulensi")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={editing ? "Edit Notulensi" : "Notulensi Baru"}
      description="Catat jalannya rapat, keputusan, dan tindak lanjut. Tindak lanjut otomatis masuk ke papan Tugas."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={() => void save()} loading={saving}>
            {editing ? "Simpan perubahan" : "Simpan notulensi"}
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Judul rapat" required className="sm:col-span-2">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contoh: Weekly Sync Tim Operasional" />
          </Field>
          <Field label="Jenis rapat">
            <Select value={type} onChange={(e) => setType(e.target.value as MeetingType)}>
              {MEETING_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as MeetingStatus)}>
              <option value="final">Final</option>
              <option value="draft">Draf</option>
            </Select>
          </Field>
          <Field label="Tanggal">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Mulai">
              <Input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
            </Field>
            <Field label="Selesai">
              <Input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
            </Field>
          </div>
          <Field label="Lokasi atau tautan" className="sm:col-span-2">
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ruang rapat, Google Meet, atau lokasi mitra"
            />
          </Field>
          <Field label="Pemimpin rapat">
            <Select value={facilitator} onChange={(e) => setFacilitator(e.target.value)}>
              <option value="">Pilih anggota</option>
              {members.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Notulis">
            <Select value={noteTaker} onChange={(e) => setNoteTaker(e.target.value)}>
              <option value="">Pilih anggota</option>
              {members.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold text-ink-2">Peserta ({attendees.length})</p>
          <div className="flex flex-wrap gap-2">
            {members.map((p) => {
              const on = attendees.includes(p.id)
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleAttendee(p.id)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-xs font-semibold transition",
                    on
                      ? "border-brand-300 bg-brand-50 text-brand-800 dark:border-brand-700 dark:bg-brand-900/50 dark:text-brand-100"
                      : "border-line text-ink-3 hover:text-ink",
                  )}
                >
                  <Avatar name={p.full_name} size="xs" />
                  {p.full_name.split(" ")[0]}
                </button>
              )
            })}
          </div>
        </div>

        <Field label="Agenda">
          <Textarea
            value={agenda}
            onChange={(e) => setAgenda(e.target.value)}
            placeholder={"1. Update progres\n2. Kendala\n3. Rencana"}
            rows={3}
          />
        </Field>
        <Field label="Pembahasan">
          <Textarea
            value={discussion}
            onChange={(e) => setDiscussion(e.target.value)}
            placeholder="Ringkasan diskusi dan poin penting"
            rows={6}
          />
        </Field>

        <div>
          <p className="mb-2 text-xs font-semibold text-ink-2">Keputusan rapat</p>
          <div className="space-y-2">
            {decisions.map((d, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700 dark:bg-brand-900/60 dark:text-brand-200">
                  {i + 1}
                </span>
                <Input
                  value={d}
                  onChange={(e) => setDecisions((arr) => arr.map((x, j) => (j === i ? e.target.value : x)))}
                  placeholder="Tulis keputusan"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Hapus keputusan"
                  onClick={() => setDecisions((arr) => (arr.length > 1 ? arr.filter((_, j) => j !== i) : [""]))}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button variant="soft" size="sm" icon={Plus} onClick={() => setDecisions((a) => [...a, ""])}>
              Tambah keputusan
            </Button>
          </div>
        </div>

        <div className="rounded-2xl border border-dashed border-brand-300/70 bg-brand-50/40 p-4 dark:border-brand-800 dark:bg-brand-950/30">
          <p className="text-sm font-bold text-ink">Tindak lanjut baru</p>
          <p className="mt-0.5 text-xs text-ink-3">Setiap baris akan dibuat sebagai tugas dan ditautkan ke notulensi ini.</p>
          <div className="mt-3 space-y-2">
            {actions.map((a, i) => (
              <div
                key={i}
                className="grid grid-cols-1 gap-2 rounded-xl bg-surface p-2 ring-1 ring-[var(--line)] sm:grid-cols-[1fr_150px_140px_110px_auto]"
              >
                <Input
                  value={a.title}
                  onChange={(e) => setActions((arr) => arr.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
                  placeholder="Apa yang harus dikerjakan"
                />
                <Select
                  value={a.assignee_id}
                  onChange={(e) => setActions((arr) => arr.map((x, j) => (j === i ? { ...x, assignee_id: e.target.value } : x)))}
                >
                  <option value="">PIC</option>
                  {members.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name.split(" ")[0]}
                    </option>
                  ))}
                </Select>
                <Input
                  type="date"
                  value={a.due_date}
                  onChange={(e) => setActions((arr) => arr.map((x, j) => (j === i ? { ...x, due_date: e.target.value } : x)))}
                />
                <Select
                  value={a.priority}
                  onChange={(e) =>
                    setActions((arr) => arr.map((x, j) => (j === i ? { ...x, priority: e.target.value as TaskPriority } : x)))
                  }
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {PRIORITY_META[p].label}
                    </option>
                  ))}
                </Select>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Hapus tindak lanjut"
                  onClick={() => setActions((arr) => arr.filter((_, j) => j !== i))}
                >
                  <Trash className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button
              variant="secondary"
              size="sm"
              icon={Plus}
              onClick={() => setActions((a) => [...a, { title: "", assignee_id: "", due_date: shiftDate(7), priority: "sedang" }])}
            >
              Tambah tindak lanjut
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
