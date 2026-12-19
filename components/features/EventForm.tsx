"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Trash } from "lucide-react"
import type { CalendarEvent, EventType } from "@/lib/types"
import { deleteRow, insertRow, updateRow, useTable } from "@/lib/store"
import { useAuth } from "@/lib/auth"
import { EVENT_META } from "@/lib/constants"
import { cn, todayISO } from "@/lib/utils"
import { Modal, useConfirm } from "@/components/ui/overlay"
import { Avatar, Button, Field, Input, Textarea } from "@/components/ui/primitives"

export function EventForm({
  open,
  onClose,
  event,
  defaultDate,
}: {
  open: boolean
  onClose: () => void
  event?: CalendarEvent | null
  defaultDate?: string
}) {
  const { user, canEdit } = useAuth()
  const confirm = useConfirm()
  const { rows: profiles } = useTable("profiles")
  const members = profiles
  const editing = !!event

  const [title, setTitle] = useState(event?.title ?? "")
  const [type, setType] = useState<EventType>(event?.type ?? "meeting")
  const [date, setDate] = useState(event?.date ?? defaultDate ?? todayISO())
  const [start, setStart] = useState(event?.start_time ?? "09:00")
  const [end, setEnd] = useState(event?.end_time ?? "10:00")
  const [location, setLocation] = useState(event?.location ?? "")
  const [description, setDescription] = useState(event?.description ?? "")
  const [attendees, setAttendees] = useState<string[]>(event?.attendees ?? (user ? [user.id] : []))
  const [saving, setSaving] = useState(false)

  const save = async () => {
    if (!title.trim()) {
      toast.error("Judul kegiatan wajib diisi")
      return
    }
    if (end < start && type !== "deadline") {
      toast.error("Jam selesai harus setelah jam mulai")
      return
    }
    setSaving(true)
    const payload = {
      title: title.trim(),
      type,
      date,
      start_time: start,
      end_time: type === "deadline" ? start : end,
      location: location.trim(),
      description: description.trim(),
      attendees,
    }
    try {
      if (editing && event) {
        await updateRow("events", event.id, payload, { label: payload.title })
        toast.success("Jadwal diperbarui")
      } else {
        await insertRow(
          "events",
          { ...payload, created_by: user?.id ?? null },
          { label: payload.title, message: `menjadwalkan "${payload.title}"` },
        )
        toast.success("Jadwal ditambahkan")
      }
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan jadwal")
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!event) return
    const ok = await confirm({
      title: "Hapus jadwal?",
      description: `"${event.title}" akan dihapus dari kalender.`,
      confirmLabel: "Hapus",
      danger: true,
    })
    if (!ok) return
    try {
      await deleteRow("events", event.id, { label: event.title })
      toast.success("Jadwal dihapus")
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus")
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? (canEdit ? "Edit Jadwal" : "Detail Jadwal") : "Jadwal Baru"}
      description="Kegiatan tim seperti rapat, kunjungan lahan, instalasi, maintenance, atau deadline."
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
              Simpan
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
        <Field label="Judul kegiatan" required>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contoh: Maintenance unit Lamongan" />
        </Field>
        <div>
          <p className="mb-2 text-xs font-semibold text-ink-2">Jenis kegiatan</p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(EVENT_META) as EventType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                  type === t ? "border-transparent text-white" : "border-line text-ink-2 hover:text-ink",
                )}
                style={type === t ? { background: EVENT_META[t].color } : undefined}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: type === t ? "#fff" : EVENT_META[t].color }} />
                {EVENT_META[t].label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Tanggal">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label={type === "deadline" ? "Jam batas" : "Mulai"}>
            <Input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          {type !== "deadline" ? (
            <Field label="Selesai">
              <Input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
            </Field>
          ) : null}
        </div>
        <Field label="Lokasi">
          <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Tempat atau tautan rapat" />
        </Field>
        <Field label="Keterangan">
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Tujuan, persiapan, atau catatan"
          />
        </Field>
        <div>
          <p className="mb-2 text-xs font-semibold text-ink-2">Peserta ({attendees.length})</p>
          <div className="flex flex-wrap gap-2">
            {members.map((p) => {
              const on = attendees.includes(p.id)
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setAttendees((a) => (on ? a.filter((x) => x !== p.id) : [...a, p.id]))}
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
      </fieldset>
    </Modal>
  )
}
